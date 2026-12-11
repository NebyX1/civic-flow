import hashlib
import json
from datetime import date, datetime, timezone
from uuid import UUID

from flask import request
from sqlalchemy import select
from sqlalchemy.dialects import mysql, sqlite
from sqlalchemy.orm import lazyload

from . import api_bp
from .access import can_manage_planning
from ..extensions import db
from ..models import ActivityLog, Project, Task, TaskCreation, User, WorkTask
from ..models.planning import iso_date
from ..models.task import TASK_PRIORITIES, TASK_STATUSES
from ..models.work import WORK_TASK_PRIORITIES, WORK_TASK_STATUSES


class TaskInputError(ValueError):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


@api_bp.errorhandler(TaskInputError)
def task_input_error(error):
    return {'error': str(error)}, error.status


def json_body():
    body = request.get_json(silent=True)
    if body is None:
        return {}
    if not isinstance(body, dict):
        raise TaskInputError('Se esperaba un objeto JSON.')
    return body


def identifier(value, label='Identificador'):
    if isinstance(value, str) and value.isascii() and value.isdecimal() and len(value) <= 10:
        value = int(value)
    if type(value) is not int or not 1 <= value <= 2_147_483_647:
        raise TaskInputError(f'{label} inválido.')
    return value


def clean_text(value, label, limit=None, required=False):
    if value is not None and not isinstance(value, str):
        raise TaskInputError(f'{label} debe ser texto.')
    value = (value or '').strip()
    if required and not value:
        raise TaskInputError(f'{label} es obligatorio.')
    if limit and len(value) > limit:
        raise TaskInputError(f'{label} admite hasta {limit} caracteres.')
    return value or None


def date_value(value, label, *, legacy_work_due=False):
    if value is None or value == '':
        return None
    try:
        if legacy_work_due:
            return datetime.fromisoformat(value).date()
        parsed = date.fromisoformat(value)
        if iso_date(parsed) == value:
            return parsed
    except (TypeError, ValueError):
        pass
    raise TaskInputError(f'{label} debe tener formato AAAA-MM-DD.')


def area_assignee(value, unit_id):
    if value in (None, ''):
        return None
    person = db.session.get(User, identifier(value, 'Responsable'))
    if not person or not person.is_active or person.unit_id != unit_id:
        raise TaskInputError('Seleccioná un integrante habilitado de esta área.')
    return person


def require_active_project(project):
    if not project.is_active:
        raise TaskInputError('El proyecto está archivado.', 409)


def begin_task_write():
    # SQLite has no row locks. Acquire its write lock before reading dates,
    # status, or origin flags used by the mutation and audit history.
    connection = db.session.connection()
    if connection.dialect.name == 'sqlite' and not connection.connection.driver_connection.in_transaction:
        connection.exec_driver_sql('BEGIN IMMEDIATE')


def locked_row(model, *criteria):
    return db.session.scalar(
        select(model).options(lazyload('*')).where(*criteria).with_for_update()
    )


def insert_once(model, values, keys):
    table = model.__table__
    if db.session.get_bind().dialect.name == 'sqlite':
        statement = sqlite.insert(table).values(**values).on_conflict_do_nothing(index_elements=keys)
    else:
        statement = mysql.insert(table).values(**values).on_duplicate_key_update(
            **{keys[0]: table.c[keys[0]]},
        )
    db.session.execute(statement)


def schedule_snapshot(task):
    return {'from': iso_date(task.planned_start), 'to': iso_date(task.planned_end)}


def audit_task(actor, task, action, **details):
    work_task = isinstance(task, WorkTask)
    entity = (
        {'entity_type': 'work', 'entity_id': task.work_id, 'task_id': task.id}
        if work_task else {'entity_type': 'task', 'entity_id': task.id}
    )
    db.session.add(ActivityLog(
        user_id=actor.id,
        username=actor.name[:64],
        action=action,
        details=json.dumps({**entity, **details}, ensure_ascii=False),
        ip_address=request.remote_addr,
    ))


def apply_task_changes(task, origin, actor, body):
    work_task = isinstance(task, WorkTask)
    statuses = WORK_TASK_STATUSES if work_task else TASK_STATUSES
    priorities = WORK_TASK_PRIORITIES if work_task else TASK_PRIORITIES
    if 'title' in body:
        task.title = clean_text(body['title'], 'El título', 220 if work_task else 200, required=True)
    if 'description' in body:
        task.description = clean_text(body['description'], 'La descripción')
    if 'responsible' in body:
        task.responsible = clean_text(body['responsible'], 'El responsable', 120 if work_task else 150)
    if 'due_date' in body:
        task.due_date = date_value(body['due_date'], 'El vencimiento', legacy_work_due=work_task)
    if 'priority' in body:
        priority = clean_text(body['priority'], 'La prioridad')
        if priority not in priorities:
            raise TaskInputError('Prioridad inválida.')
        task.priority = priority
    if 'status' in body:
        status = clean_text(body['status'], 'El estado')
        if status not in statuses:
            raise TaskInputError('Estado inválido.')
        if status != task.status:
            task.completed_at = datetime.now(timezone.utc) if status == 'done' else None
        task.status = status
    if work_task and ('status' in body or 'progress' in body):
        try:
            progress = int(body.get('progress', task.progress) or 0)
        except (ValueError, TypeError, OverflowError) as error:
            raise TaskInputError('Progreso inválido.') from error
        task.progress = 100 if task.status == 'done' else max(0, min(100, progress))

    before = schedule_snapshot(task)
    if {'planned_start', 'planned_end', 'assignee_id'} & body.keys():
        if not can_manage_planning(actor, origin.unit_id):
            raise TaskInputError('No tenés permiso para programar esta tarea.', 403)
        if 'planned_start' in body or 'planned_end' in body:
            start = date_value(body.get('planned_start', before['from']), 'El inicio')
            default_end = None if 'planned_start' in body else before['to']
            end = date_value(body.get('planned_end', default_end), 'El fin') or start
            if end and (not start or end < start):
                raise TaskInputError('La fecha final debe ser igual o posterior al inicio.')
            if start and (end - start).days >= 366:
                raise TaskInputError('La programación admite hasta 366 días.')
            task.planned_start, task.planned_end = start, end
        if 'assignee_id' in body:
            task.assignee = area_assignee(body['assignee_id'], origin.unit_id)
    after = schedule_snapshot(task)
    return {'previous': before, 'current': after} if before != after else None


def reserve_creation(actor, scope, body):
    key = request.headers.get('Idempotency-Key')
    if not key:
        return None, None
    try:
        key = str(UUID(key))
    except ValueError as error:
        raise TaskInputError('La clave de la solicitud debe ser un UUID.') from error
    digest = hashlib.sha256(
        json.dumps([scope, body], sort_keys=True, ensure_ascii=False).encode(),
    ).hexdigest()
    insert_once(TaskCreation, {
        'user_id': actor.id, 'request_id': key, 'fingerprint': digest,
    }, ('user_id', 'request_id'))
    entry = locked_row(TaskCreation, TaskCreation.user_id == actor.id, TaskCreation.request_id == key)
    if entry.fingerprint != digest:
        raise TaskInputError('Esta solicitud ya fue usada con otros datos.', 409)
    if not entry.finished:
        return entry, None
    if entry.task_id:
        task = locked_row(Task, Task.id == entry.task_id)
    elif entry.work_task_id:
        task = locked_row(WorkTask, WorkTask.id == entry.work_task_id)
    else:
        task = None
    if not task:
        raise TaskInputError('La tarea de esta solicitud ya no está disponible.', 409)
    return entry, task


def create_task_record(actor, origin, body, *, reservation=None):
    work_task = not isinstance(origin, Project)
    fields = {
        **body,
        'status': body.get('status') or 'todo',
        'priority': body.get('priority') or 'medium',
        'title': body.get('title'),
    }
    task = WorkTask(work=origin, status='todo', progress=0) if work_task else Task(
        project=origin, status='todo',
    )
    change = apply_task_changes(task, origin, actor, fields)
    db.session.add(task)
    db.session.flush()
    if reservation is not None:
        if work_task:
            reservation.work_task_id = task.id
        else:
            reservation.task_id = task.id
        reservation.finished = True
    audit_task(
        actor, task, 'create_work_task' if work_task else 'create_task',
        title=task.title, **({} if work_task else {'project_id': origin.id}),
    )
    if change:
        audit_task(actor, task, 'schedule_task', **change)
    return task
