from calendar import monthrange
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import joinedload, lazyload, selectinload

from .access import can_access_board, can_manage_planning, can_view_all_planning
from .task_changes import TaskInputError, clean_text, date_value, identifier
from ..extensions import db
from ..models import Project, Task, TaskCollaboration, Unit, User, Work, WorkTask
from ..models.planning import iso_date, utc_timestamp
from ..models.work import WORK_TASK_STATUSES


MONTEVIDEO = ZoneInfo('America/Montevideo')
DAY = timedelta(days=1)
PAGE_SIZE = 40
METRICS = ('own', 'collaboration', 'done', 'pending', 'overdue', 'blocked', 'due_today', 'due_soon', 'review')


def planning_today(now=None):
    return (now or datetime.now(MONTEVIDEO)).astimezone(MONTEVIDEO).date()


def option(value, allowed, label):
    if value not in allowed:
        raise TaskInputError(f'{label} inválido.')
    return value


@dataclass(frozen=True)
class PlanningFilters:
    start: date
    end: date
    today: date
    unit_id: int | None
    assignee: int | str | None
    source: tuple[str, int] | None
    status: str | None
    text: str
    bucket: str
    metric: str | None
    calendar: str | None
    offset: int

    @classmethod
    def from_request(cls, args, actor):
        today = planning_today()
        start = date_value(args.get('from'), 'El inicio')
        end = date_value(args.get('to'), 'El fin')
        if not start and not end:
            start = today - today.weekday() * DAY
            end = start + 6 * DAY
        if not start or not end or end < start or (end - start).days >= 366:
            raise TaskInputError('Elegí un intervalo de entre 1 y 366 días.')
        if start.year < 1000 or end.year > 9998:
            raise TaskInputError('El intervalo está fuera de las fechas admitidas.')

        unit_id = actor.unit_id if not can_view_all_planning(actor) else None
        if args.get('unit_id'):
            unit_id = identifier(args['unit_id'], 'Área')
            if not can_view_all_planning(actor) and actor.unit_id != unit_id:
                raise TaskInputError('No tenés acceso a esta área.', 403)
            if not db.session.get(Unit, unit_id):
                raise TaskInputError('Área no disponible.', 404)
        assignee = args.get('assignee')
        if assignee == 'mine':
            assignee = actor.id
        elif assignee and assignee != 'unassigned':
            assignee = identifier(assignee, 'Responsable')

        source = None
        if args.get('source'):
            kind, _, raw_id = args['source'].partition(':')
            kind = option(kind, ('project', 'work'), 'Origen')
            origin_id = identifier(raw_id, 'Origen')
            origin = db.session.get(Project if kind == 'project' else Work, origin_id)
            if not origin or not (can_view_all_planning(actor) or can_access_board(actor, origin.unit_id)):
                raise TaskInputError('Origen no disponible.', 404)
            source = kind, origin_id
        status = option(args.get('status'), (*WORK_TASK_STATUSES, None), 'Estado')
        bucket = option(args.get('bucket', 'period'), ('period', 'unscheduled', 'previous', 'alerts', 'existing'), 'Vista')
        metric = option(args.get('metric'), (*METRICS, None), 'Filtro')
        calendar = option(args.get('calendar'), ('days', 'months', None), 'Calendario')
        if calendar == 'days' and (end - start).days >= 31:
            raise TaskInputError('El calendario diario admite hasta 31 días.')

        offset = identifier(args['offset'], 'Página') if args.get('offset', '0') != '0' else 0
        return cls(
            start, end, today, unit_id, assignee, source, status,
            (clean_text(args.get('q'), 'La búsqueda', 120) or '').casefold(),
            bucket, metric, calendar, offset,
        )


def planning_units(actor):
    query = select(Unit.id, Unit.name)
    if not can_view_all_planning(actor):
        query = query.where(Unit.id == actor.unit_id)
    return db.session.execute(query.order_by(Unit.name, Unit.id)).mappings().all()


def planning_metadata(actor):
    units = [dict(unit) for unit in planning_units(actor)]
    unit_ids = [unit['id'] for unit in units]
    people = db.session.execute(select(
        User.id, User.name, User.unit_id, User.planning_access,
    ).where(User.is_active.is_(True), User.unit_id.in_(unit_ids)).order_by(User.name, User.id)).mappings().all()
    for unit in units:
        unit['can_manage'] = can_manage_planning(actor, unit['id'])
        unit['referents'] = [
            person['name'] for person in people
            if person['unit_id'] == unit['id'] and person['planning_access'] == 'manager'
        ]
    projects = db.session.execute(select(
        Project.id, Project.name, Project.unit_id, Project.is_active, Project.operational_unit_id,
    ).where(Project.unit_id.in_(unit_ids)).order_by(Project.name)).all()
    works = db.session.execute(select(
        Work.id, Work.title, Work.unit_id,
    ).where(Work.unit_id.in_(unit_ids)).order_by(Work.title)).all()
    origins = [
        {'key': f'project:{pid}', 'label': name, 'unit_id': unit, 'active': active, 'operational': op is not None}
        for pid, name, unit, active, op in projects
    ] + [
        {'key': f'work:{wid}', 'label': title, 'unit_id': unit, 'active': True, 'operational': False}
        for wid, title, unit in works
    ]
    shareable_units = []
    if any(unit['can_manage'] for unit in units):
        shareable_units = [dict(row) for row in db.session.execute(
            select(Unit.id, Unit.name).order_by(Unit.name, Unit.id),
        ).mappings()]
    return {
        'global': can_view_all_planning(actor),
        'unit_id': actor.unit_id,
        'units': units,
        'shareable_units': shareable_units,
        'people': [{key: person[key] for key in ('id', 'name', 'unit_id')} for person in people],
        'origins': origins,
    }


def collaboration_info(c, actor, active, detail):
    info = c.to_dict()
    info['unit_name'] = c.unit.name
    info['can_assign'] = active and can_manage_planning(actor, c.unit_id)
    info['can_update'] = active and (
        info['can_assign'] or actor.unit_id == c.unit_id and info['assignee_id'] == actor.id
    )
    if not detail:
        del info['note']
    return info


def planning_item(task, origin, actor, *, shared=None, detail=False, scope=None):
    work = isinstance(task, WorkTask)
    active = work or origin.is_active
    full = shared is None
    if work:
        collaborations = []
    else:
        visible = task.collaborations if full else [shared]
        collaborations = [collaboration_info(c, actor, active, detail) for c in visible]
    contribution = next((c for c in collaborations if c['unit_id'] == scope), None)
    if shared and contribution is None:
        contribution = collaborations[0]
    plan = task.planning_dict(origin.unit_id) if full else {
        'planned_start': iso_date(task.planned_start),
        'planned_end': iso_date(task.planned_end),
        'completed_at': utc_timestamp(task.completed_at),
        'assignee_id': None, 'assignee_name': None,
    }
    editable = full and active and can_manage_planning(actor, origin.unit_id)
    data = {
        'id': task.id,
        'source_type': 'work' if work else 'project',
        'source_id': origin.id if full else None,
        'source_name': (origin.title if work else origin.name) if full else None,
        'title': task.title,
        'status': task.status,
        'unit_id': origin.unit_id,
        'unit_name': origin.unit.name,
        'responsible': task.responsible if full else None,
        'due_date': iso_date(task.due_date),
        **plan,
        'archived': not active,
        'can_open': full and can_access_board(actor, origin.unit_id),
        'can_edit': editable,
        'can_share': editable and not work and origin.operational_unit_id is None,
        'contribution': contribution,
        'collaborations': collaborations,
        'restricted': not full,
    }
    if detail and full:
        data['description'] = task.description
    return data


def task_rows(model, origin, filters, actor):
    work = model is WorkTask
    origin_ref = WorkTask.work_id if work else Task.project_id
    query = select(model, origin).join(origin, origin.id == origin_ref).options(
        lazyload('*'),
        joinedload(origin.unit).load_only(Unit.name),
        selectinload(model.assignee).load_only(User.name, User.unit_id, User.is_active),
    )
    if not work:
        query = query.options(selectinload(Task.collaborations).options(
            joinedload(TaskCollaboration.unit).load_only(Unit.name),
            selectinload(TaskCollaboration.assignee).load_only(User.name, User.unit_id, User.is_active),
        ))

    if filters.unit_id is not None:
        own = origin.unit_id == filters.unit_id
        query = query.where(own if work else or_(
            own, select(TaskCollaboration.task_id).where(
                TaskCollaboration.task_id == Task.id,
                TaskCollaboration.unit_id == filters.unit_id,
            ).exists(),
        ))
    elif not can_view_all_planning(actor):
        return []

    if filters.source:
        kind, origin_id = filters.source
        if kind != ('work' if work else 'project'):
            return []
        query = query.where(origin.id == origin_id)
    if filters.status:
        if filters.status == 'blocked' and not work:
            return []
        query = query.where(model.status == filters.status)

    if filters.bucket == 'existing':
        if not work:
            query = query.where(origin.is_active.is_(True))
    else:
        window = or_(
            and_(model.planned_start <= filters.end, model.planned_end >= filters.start),
            model.due_date.between(filters.start, filters.end),
        )
        alerts = and_(model.status != 'done', or_(
            model.due_date <= filters.today + 7 * DAY,
            model.planned_end < filters.today,
        ))
        if not work:
            alerts = and_(origin.is_active.is_(True), alerts)
        query = query.where(or_(window, model.planned_start.is_(None), alerts))

    return db.session.execute(query).all()


def matches_person(item, filters, area=None):
    requested = filters.assignee
    if not requested:
        return True
    if area and area != item['unit_id']:
        assigned = [c['assignee_id'] for c in item['collaborations'] if c['unit_id'] == area]
    elif item['contribution']:
        assigned = [item['contribution']['assignee_id']]
    else:
        assigned = [item['assignee_id']]
        if filters.unit_id is None and area is None:
            assigned.extend(c['assignee_id'] for c in item['collaborations'])
    return (None if requested == 'unassigned' else requested) in assigned


def task_buckets(task, item, filters):
    start, end, due = task.planned_start, task.planned_end, task.due_date
    today = filters.today
    open_task = not item['archived'] and task.status != 'done'
    flag = None
    if open_task:
        if due and due < today:
            flag = 'overdue'
        elif due == today:
            flag = 'due_today'
        elif due and due <= today + 7 * DAY:
            flag = 'due_soon'
        elif not due and end and end < today:
            flag = 'review'

    inside = bool(start and end and start <= filters.end and end >= filters.start)
    milestone = bool(due and filters.start <= due <= filters.end)
    return flag, {
        'period': inside or milestone,
        'unscheduled': start is None,
        'previous': open_task and (flag == 'overdue' or bool(end and end < min(today, filters.start))),
        'alerts': flag is not None,
        'existing': item['can_edit'],
    }


def matches_metric(item, metric, unit_id):
    if metric == 'own':
        return item['unit_id'] == unit_id
    if metric == 'collaboration':
        return any(c['unit_id'] == unit_id for c in item['collaborations'])
    if metric == 'done':
        return item['status'] == 'done'
    if metric == 'pending':
        return not item['archived'] and item['status'] != 'done'
    if metric == 'blocked':
        return item['status'] == 'blocked'
    return item['alert'] == metric if metric else True


def area_summary(units, items, filters):
    groups = {unit['id']: {'unit_id': unit['id'], **{key: 0 for key in METRICS}, 'examples': []} for unit in units}
    for item in items:
        unit_ids = {item['unit_id'], *(c['unit_id'] for c in item['collaborations'])}
        for unit_id in unit_ids:
            if unit_id not in groups or not matches_person(item, filters, area=unit_id):
                continue
            group = groups[unit_id]
            for key in METRICS:
                group[key] += int(matches_metric(item, key, unit_id))
            actionable = not item['archived'] and item['status'] != 'done' and (
                item['status'] in ('in_progress', 'blocked')
                or (item['planned_end'] and item['planned_end'] >= iso_date(filters.today))
            )
            if actionable and len(group['examples']) < 3:
                group['examples'].append(item['title'])
    return list(groups.values())


def interval_slots(items, filters):
    if not filters.calendar or filters.bucket != 'period':
        return []
    slots = []
    cursor = filters.start
    while cursor <= filters.end:
        edge = cursor
        if filters.calendar == 'months':
            edge = min(filters.end, cursor.replace(day=monthrange(cursor.year, cursor.month)[1]))
        low, high = iso_date(cursor), iso_date(edge)
        slot = {'from': low, 'to': high, 'total': 0, 'work': 0, 'due': 0, 'examples': []}
        for item in items:
            starts, ends, due = item['planned_start'], item['planned_end'], item['due_date']
            planned = bool(starts and ends and starts <= high and ends >= low)
            delivery = bool(due and low <= due <= high)
            if planned or delivery:
                slot['total'] += 1
                slot['work'] += int(planned)
                slot['due'] += int(delivery)
                if len(slot['examples']) < 2 and filters.calendar == 'days':
                    slot['examples'].append({
                        **{key: item[key] for key in ('id', 'source_type', 'title')},
                        'due': delivery,
                    })
        slots.append(slot)
        cursor = edge + DAY
    return slots


def get_planning(actor, filters):
    counters = {key: 0 for key in ('period', 'unscheduled', 'previous', 'alerts', 'existing')}
    alerts = {key: 0 for key in ('overdue', 'due_today', 'due_soon', 'review')}
    items = []
    records = [
        *task_rows(Task, Project, filters, actor),
        *task_rows(WorkTask, Work, filters, actor),
    ]
    for task, origin in records:
        shared = None
        if not (can_view_all_planning(actor) or can_access_board(actor, origin.unit_id)):
            shared = next((c for c in task.collaborations if c.unit_id == actor.unit_id), None)
            if not shared:
                continue
        item = planning_item(task, origin, actor, shared=shared, scope=filters.unit_id)
        if not matches_person(item, filters):
            continue
        if filters.text and not any(filters.text in (value or '').casefold() for value in (
            item['title'], item['source_name'],
        )):
            continue
        item['alert'], buckets = task_buckets(task, item, filters)
        for key, match in buckets.items():
            counters[key] += int(match)
        if item['alert']:
            alerts[item['alert']] += 1
        if buckets[filters.bucket] and matches_metric(item, filters.metric, filters.unit_id):
            items.append(item)

    items.sort(key=lambda item: (
        item['status'] == 'done',
        item['planned_start'] or item['due_date'] or '',
        item['title'].casefold(), item['source_type'], item['id'],
    ))
    groups = (
        area_summary(planning_units(actor), items, filters)
        if filters.unit_id is None and can_view_all_planning(actor) else []
    )
    return {
        'today': iso_date(filters.today),
        'total': len(items),
        'counters': counters,
        'alerts': alerts,
        'areas': groups,
        'slots': interval_slots(items, filters),
        'items': items[filters.offset:filters.offset + PAGE_SIZE],
        'page_size': PAGE_SIZE,
    }
