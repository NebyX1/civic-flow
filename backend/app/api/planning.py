from flask import g, request
from flask_jwt_extended import jwt_required
from sqlalchemy import select

from . import api_bp
from .access import can_access_board, can_manage_planning, can_view_all_planning
from .planning_query import PlanningFilters, get_planning, planning_item, planning_metadata
from .task_changes import (
    apply_task_changes, area_assignee, audit_task, begin_task_write, clean_text,
    create_task_record, identifier, insert_once, json_body, locked_row,
    require_active_project, reserve_creation, TaskInputError,
)
from ..extensions import db
from ..models import Project, Task, TaskCollaboration, Unit, Work, WorkTask


@api_bp.route('/planning', methods=['GET'])
@jwt_required()
def read_planning():
    actor = g.api_user
    return get_planning(actor, PlanningFilters.from_request(request.args, actor))


@api_bp.route('/planning/context', methods=['GET'])
@jwt_required()
def planning_context():
    return planning_metadata(g.api_user)


def managed_area(actor, unit_id):
    if not can_manage_planning(actor, unit_id):
        raise TaskInputError('No tenés permiso para gestionar esta área.', 403)


def operational_board(unit_id, actor):
    insert_once(Project, {
        'name': 'Tablero operativo',
        'unit_id': unit_id,
        'operational_unit_id': unit_id,
        'created_by': actor.id,
        'is_active': True,
    }, ('operational_unit_id',))
    return locked_row(Project, Project.operational_unit_id == unit_id)


@api_bp.route('/planning/tasks', methods=['POST'])
@jwt_required()
def add_planned_task():
    actor = g.api_user
    body = json_body()
    kind = body.get('source_type')
    begin_task_write()

    if kind in ('project', 'work'):
        model = Project if kind == 'project' else Work
        origin_id = identifier(body.get('source_id'), 'Origen')
        origin = locked_row(model, model.id == origin_id)
        if not origin or not can_access_board(actor, origin.unit_id):
            raise TaskInputError('Origen no disponible.', 404)
        unit_id = origin.unit_id
        if isinstance(origin, Project):
            require_active_project(origin)
        if 'unit_id' in body and identifier(body['unit_id'], 'Área') != unit_id:
            raise TaskInputError('El origen no pertenece al área indicada.')
    elif kind in (None, 'operational') and 'source_id' not in body:
        origin = None
        unit_id = identifier(body.get('unit_id', actor.unit_id), 'Área')
    else:
        raise TaskInputError('Origen inválido.')
    managed_area(actor, unit_id)
    if not db.session.get(Unit, unit_id):
        raise TaskInputError('Área no disponible.', 404)

    reservation, existing = reserve_creation(actor, ['planning', unit_id, kind], body)
    if existing:
        db.session.commit()
        return {'id': existing.id, 'source_type': 'work' if kind == 'work' else 'project'}, 200
    origin = origin or operational_board(unit_id, actor)
    task = create_task_record(actor, origin, body, reservation=reservation)
    db.session.commit()
    return {'id': task.id, 'source_type': 'work' if kind == 'work' else 'project'}, 201


def find_task(kind, task_id, write=False):
    identifier(task_id, 'Tarea')
    task_model, origin_model = (Task, Project) if kind == 'project' else (WorkTask, Work)
    actor = g.api_user
    origin_ref = Task.project_id if kind == 'project' else WorkTask.work_id
    if write:
        begin_task_write()
        origin_id = db.session.scalar(select(origin_ref).where(task_model.id == task_id))
        origin = locked_row(origin_model, origin_model.id == origin_id) if origin_id else None
        task = locked_row(task_model, task_model.id == task_id, origin_ref == origin_id) if origin else None
    else:
        task = db.session.get(task_model, task_id)
        origin = (task.project if kind == 'project' else task.work) if task else None
    if not task or not origin:
        raise TaskInputError('Tarea no disponible.', 404)

    shared = None
    if not can_access_board(actor, origin.unit_id) and not can_view_all_planning(actor):
        if kind == 'project' and actor.unit_id:
            shared = db.session.get(TaskCollaboration, (task.id, actor.unit_id))
        if not shared:
            raise TaskInputError('Tarea no disponible.', 404)
    return task, origin, shared


@api_bp.route('/planning/tasks/<any(project,work):kind>/<int:task_id>', methods=['GET'])
@jwt_required()
def read_planned_task(kind, task_id):
    task, origin, shared = find_task(kind, task_id)
    return {'task': planning_item(task, origin, g.api_user, shared=shared, detail=True)}


@api_bp.route('/planning/tasks/<any(project,work):kind>/<int:task_id>', methods=['PATCH'])
@jwt_required()
def change_planned_task(kind, task_id):
    task, origin, shared = find_task(kind, task_id, write=True)
    actor = g.api_user
    managed_area(actor, origin.unit_id)
    if kind == 'project':
        require_active_project(origin)
    body = json_body()
    if not body or body.keys() - {'planned_start', 'planned_end', 'assignee_id', 'due_date', 'status'}:
        raise TaskInputError('La edición rápida admite programación, responsable, vencimiento y estado.')
    change = apply_task_changes(task, origin, actor, body)
    if change:
        audit_task(actor, task, 'schedule_task', **change)
    if body.keys() - {'planned_start', 'planned_end'}:
        audit_task(actor, task, 'update_planned_task', fields=sorted(body))
    db.session.commit()
    return {'task': planning_item(task, origin, actor, shared=shared, detail=True)}


@api_bp.route('/planning/tasks/project/<int:task_id>/collaborations/<int:unit_id>', methods=['PUT', 'PATCH', 'DELETE'])
@jwt_required()
def change_collaboration(task_id, unit_id):
    identifier(unit_id, 'Área')
    task, origin, _shared = find_task('project', task_id, write=True)
    actor = g.api_user

    collaboration = locked_row(
        TaskCollaboration, TaskCollaboration.task_id == task.id, TaskCollaboration.unit_id == unit_id,
    )
    if request.method in ('PUT', 'DELETE'):
        managed_area(actor, origin.unit_id)
        require_active_project(origin)
        if origin.operational_unit_id is not None or unit_id == origin.unit_id or not db.session.get(Unit, unit_id):
            raise TaskInputError('Elegí otra área para colaborar en un proyecto.')
        if request.method == 'DELETE':
            if collaboration:
                audit_task(actor, task, 'remove_task_collaboration', unit_id=unit_id)
                db.session.delete(collaboration)
                db.session.commit()
            return '', 204
        body = json_body()
        if body.keys() - {'note'}:
            raise TaskInputError('La invitación admite una descripción del aporte.')
        if not collaboration:
            collaboration = TaskCollaboration(task_id=task.id, unit_id=unit_id)
            db.session.add(collaboration)
        collaboration.note = clean_text(body.get('note'), 'El aporte', 500)
        audit_action = 'share_task'
    else:
        if not collaboration or actor.unit_id != unit_id and not actor.is_admin:
            raise TaskInputError('Colaboración no disponible.', 404)
        can_assign = can_manage_planning(actor, unit_id)
        if not can_assign and collaboration.assignee_id != actor.id:
            raise TaskInputError('No tenés permiso para actualizar este aporte.', 403)
        require_active_project(origin)
        body = json_body()
        if not body or body.keys() - ({'done', 'assignee_id'} if can_assign else {'done'}):
            raise TaskInputError('La edición admite los campos autorizados de este aporte.')
        if 'assignee_id' in body:
            collaboration.assignee = area_assignee(body['assignee_id'], unit_id)
        if 'done' in body:
            if type(body['done']) is not bool:
                raise TaskInputError('Indicá si el aporte está realizado.')
            collaboration.done = body['done']
        audit_action = 'update_task_collaboration'

    audit_task(actor, task, audit_action, unit_id=unit_id)
    db.session.commit()
    return {'collaboration': collaboration.to_dict()}
