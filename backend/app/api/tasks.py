from flask import g, request
from flask_jwt_extended import jwt_required, get_jwt
from sqlalchemy import select

from . import api_bp
from .projects import _can_access_project
from .task_changes import (
    apply_task_changes, audit_task, begin_task_write, create_task_record,
    identifier, json_body, locked_row, require_active_project,
    reserve_creation, TaskInputError,
)
from ..extensions import db
from ..models import Project, Task


def project_for_task_write(project_id):
    project = locked_row(Project, Project.id == project_id)
    if not project:
        raise TaskInputError('Proyecto no encontrado.', 404)
    if not _can_access_project(project, get_jwt()):
        raise TaskInputError('No tienes acceso a este proyecto.', 403)
    require_active_project(project)
    return project


def task_for_write(task_id):
    begin_task_write()
    project_id = db.session.scalar(select(Task.project_id).where(Task.id == task_id))
    if not project_id:
        raise TaskInputError('Tarea no encontrada.', 404)
    project = project_for_task_write(project_id)
    task = locked_row(Task, Task.id == task_id, Task.project_id == project_id)
    if not task:
        raise TaskInputError('Tarea no encontrada.', 404)
    return task, project


@api_bp.route('/tasks', methods=['GET'])
@jwt_required()
def list_tasks():
    project_id = request.args.get('project_id', type=int)
    if not project_id:
        return {'error': 'project_id es requerido.'}, 400

    project = Project.query.get_or_404(project_id)
    if not _can_access_project(project, get_jwt()):
        return {'error': 'No tienes acceso a este proyecto.'}, 403

    tasks = Task.query.filter_by(project_id=project_id).order_by(Task.created_at).all()
    return {'tasks': [task.to_dict() for task in tasks]}, 200


@api_bp.route('/tasks', methods=['POST'])
@jwt_required()
def create_task():
    body = json_body()
    project_id = identifier(body.get('project_id'), 'Proyecto')
    begin_task_write()
    project = project_for_task_write(project_id)
    actor = g.api_user
    reservation, existing = reserve_creation(actor, ['project', project_id], body)
    task = existing or create_task_record(actor, project, body, reservation=reservation)
    db.session.commit()
    return {'task': task.to_dict()}, 200 if existing else 201


@api_bp.route('/tasks/<int:tid>', methods=['GET'])
@jwt_required()
def get_task(tid):
    task = Task.query.get_or_404(tid)
    if not _can_access_project(task.project, get_jwt()):
        return {'error': 'No tienes acceso a esta tarea.'}, 403
    return {'task': task.to_dict()}, 200


def save_task(tid, body, action):
    task, project = task_for_write(tid)
    actor = g.api_user
    change = apply_task_changes(task, project, actor, body)
    audit_task(actor, task, action, **({'status': task.status} if 'status' in body else {}))
    if change:
        audit_task(actor, task, 'schedule_task', **change)
    db.session.commit()
    return {'task': task.to_dict()}, 200


@api_bp.route('/tasks/<int:tid>', methods=['PUT'])
@jwt_required()
def update_task(tid):
    return save_task(tid, json_body(), 'update_task')


@api_bp.route('/tasks/<int:tid>/status', methods=['PATCH'])
@jwt_required()
def update_task_status(tid):
    return save_task(tid, {'status': json_body().get('status')}, 'update_task_status')


@api_bp.route('/tasks/<int:tid>', methods=['DELETE'])
@jwt_required()
def delete_task(tid):
    task, _project = task_for_write(tid)
    audit_task(g.api_user, task, 'delete_task', title=task.title)
    db.session.delete(task)
    db.session.commit()
    return {'message': 'Tarea eliminada.'}, 200
