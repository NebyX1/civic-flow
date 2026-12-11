import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from flask_jwt_extended import create_access_token

from app import create_app
from app.api.planning_query import planning_today
from app.config import Config
from app.extensions import db
from app.models import ActivityLog, Project, TaskCollaboration, Unit, User, Work


class PlanningTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory(prefix='civicflow-test-')
        self.addCleanup(directory.cleanup)
        url = 'sqlite:///' + Path(directory.name, 'fixture.db').as_posix()

        class TestConfig(Config):
            TESTING = True
            ENV_NAME = 'testing'
            SQLALCHEMY_DATABASE_URI = url
            SECRET_KEY = 'only-a-synthetic-key-for-planning-tests'
            MAIL_SUPPRESS_SEND = True
            RATELIMIT_ENABLED = False
            CORS_ALLOWED_ORIGINS = ['http://example.test']

        self.app = create_app(TestConfig)
        self.users = {}
        with self.app.app_context():
            self.addCleanup(db.engine.dispose)
            db.create_all()
            head = Unit(name='Dirección H')
            support = Unit(name='Dirección Z')
            empty = Unit(name='Dirección vacía')
            db.session.add_all([head, support, empty])
            db.session.flush()
            self.h, self.z, self.empty = head.id, support.id, empty.id
            roles = {
                'head': (self.h, 'manager', 'user'), 'support': (self.z, 'manager', 'user'),
                'member': (self.z, 'member', 'user'), 'empty': (self.empty, 'manager', 'user'),
                'executive': (None, 'executive', 'user'), 'super': (None, 'member', 'super_admin'),
            }
            for key, (unit, access, role) in roles.items():
                user = User(name=key, email=f'{key}@example.test', role=role, unit_id=unit, planning_access=access)
                user.password_hash = 'only-test-tokens'
                db.session.add(user)
                db.session.flush()
                token = create_access_token(identity=str(user.id), additional_claims={'role': role, 'unit_id': unit})
                self.users[key] = user.id, token
            project = Project(name='Origen privado de H', unit_id=self.h)
            work = Work(title='Obra de H', unit_id=self.h)
            db.session.add_all([project, work])
            db.session.commit()
            self.project, self.work = project.id, work.id

    def req(self, method, path, actor='head', code=200, *, payload=None, key=None, token=None):
        headers = {'Authorization': f'Bearer {token or self.users[actor][1]}'}
        if key:
            headers['Idempotency-Key'] = key
        with self.app.test_client() as client:
            response = client.open('/api' + path, method=method, headers=headers, json=payload)
        self.assertEqual(response.status_code, code, response.get_data(as_text=True))
        return response

    def project_task(self, **values):
        return self.req('POST', '/tasks', code=201, payload={
            'project_id': self.project, 'title': 'Actividad de H', **values,
        }).json['task']

    def test_first_task_in_empty_area_and_idempotent_replay(self):
        payload = {'title': 'Trabajo de mañana', 'planned_start': '2026-12-11'}
        key = str(uuid4())
        result = self.req('POST', '/planning/tasks', 'empty', 201, payload=payload, key=key).json
        self.assertEqual(self.req('POST', '/planning/tasks', 'empty', payload=payload, key=key).json, result)
        task = self.req('GET', f'/planning/tasks/project/{result["id"]}', 'empty').json['task']
        self.assertEqual(task['source_name'], 'Tablero operativo')
        self.assertEqual(task['planned_end'], '2026-12-11')
        self.assertEqual(task['status'], 'todo')
        self.assertIsNone(task['assignee_id'])
        board = self.req('GET', f'/tasks?project_id={task["source_id"]}', 'empty').json['tasks']
        self.assertEqual([row['id'] for row in board], [result['id']])
        self.assertEqual(self.req('GET', '/projects', 'empty').json['projects'], [])
        stats = self.req('GET', '/admin/dashboard', 'super').json['stats']
        self.assertEqual((stats['total_projects'], stats['total_tasks']), (1, 0))
        self.assertNotIn('Tablero operativo', self.req('GET', '/admin/export/projects', 'super').get_data(as_text=True))
        self.assertNotIn(payload['title'], self.req('GET', '/admin/export/tasks', 'super').get_data(as_text=True))

    def test_concurrent_creation_and_failed_validation_are_atomic(self):
        payload = {'title': 'Alta repetida', 'planned_start': '2026-12-11'}
        retry_key, separate_key = str(uuid4()), str(uuid4())
        self.req('POST', '/planning/tasks', 'empty', 400, payload={**payload, 'planned_end': '2026-12-10'}, key=retry_key)
        with self.app.app_context():
            self.assertEqual(Project.query.filter_by(operational_unit_id=self.empty).count(), 0)
        with ThreadPoolExecutor(max_workers=3) as workers:
            def submit(key):
                with self.app.test_client() as client:
                    return client.post('/api/planning/tasks', json=payload, headers={
                        'Authorization': f'Bearer {self.users["empty"][1]}', 'Idempotency-Key': key,
                    })
            responses = list(workers.map(submit, [retry_key, retry_key, separate_key]))
        self.assertEqual(sorted(response.status_code for response in responses), [200, 201, 201])
        self.assertEqual(responses[0].json, responses[1].json)
        self.assertNotEqual(responses[0].json, responses[2].json)
        with self.app.app_context():
            board = Project.query.filter_by(operational_unit_id=self.empty).one()
            self.assertEqual(board.tasks.count(), 2)

    def test_shared_mutations_keep_identity_and_distinct_work_states(self):
        task = self.project_task(status='review', due_date='2027-01-09', responsible='Nombre anterior')
        work = self.req('POST', f'/works/{self.work}/tasks', code=201, payload={
            'title': 'Incidencia técnica', 'status': 'blocked', 'priority': 'critical', 'progress': 37,
        }).json['task']
        self.assertEqual(task['id'], work['id'])
        ref = f'/planning/tasks/project/{task["id"]}'
        scheduled = self.req('PATCH', ref, payload={'planned_start': '2026-12-30', 'planned_end': '2027-01-03'}).json['task']
        self.assertEqual((scheduled['id'], scheduled['status'], scheduled['due_date']), (task['id'], 'review', task['due_date']))
        self.assertEqual(scheduled['responsible'], 'Nombre anterior')
        self.req('PATCH', ref, code=400, payload={'status': 'blocked'})
        work_ref = f'/planning/tasks/work/{work["id"]}'
        self.req('PATCH', work_ref, payload={'planned_start': '2026-12-31'})
        self.req('PATCH', work_ref, payload={'status': 'done'})
        work_board = self.req('GET', f'/works/{self.work}/tasks').json['tasks'][0]
        self.assertEqual((work_board['status'], work_board['priority'], work_board['progress']), ('done', 'critical', 100))
        self.assertEqual(work_board['planned_start'], '2026-12-31')
        self.assertEqual(self.req('GET', f'/tasks/{task["id"]}').json['task']['status'], 'review')
        self.req('PATCH', f'/tasks/{task["id"]}/status', payload={'status': 'done'})
        refreshed = self.req('GET', ref).json['task']
        self.assertEqual(refreshed['planned_start'], '2026-12-30')
        self.assertTrue(refreshed['completed_at'])
        with self.app.app_context():
            events = ActivityLog.query.filter_by(action='schedule_task').order_by(ActivityLog.id).all()
            self.assertEqual(events[0].to_dict()['details'], {
                'previous': {'from': None, 'to': None},
                'current': {'from': '2026-12-30', 'to': '2027-01-03'},
            })
            self.assertEqual(events[0].user_id, self.users['head'][0])
            self.assertIsNotNone(events[0].timestamp)

    def test_calendar_crosses_year_with_one_unique_task(self):
        task = self.project_task(planned_start='2026-12-30', planned_end='2027-01-03')
        for year in (2026, 2027):
            response = self.req('GET', f'/planning?from={year}-01-01&to={year}-12-31&calendar=months').json
            self.assertEqual(response['total'], 1)
            self.assertEqual(sum(slot['work'] for slot in response['slots']), 1)
            self.assertEqual(len(response['slots']), 12)
        response = self.req('GET', '/planning?from=2026-12-30&to=2027-01-03&calendar=days').json
        self.assertEqual([item['id'] for item in response['items']], [task['id']])
        self.assertEqual([slot['work'] for slot in response['slots']], [1, 1, 1, 1, 1])

    def test_alerts_use_montevideo_midnight_and_keep_past_tasks(self):
        task = self.project_task(due_date='2026-12-31')
        self.project_task(title='Revisar', planned_start='2026-12-20')
        instants = [
            (datetime(2026, 12, 31, 0, tzinfo=timezone.utc), 'due_soon'),
            (datetime(2027, 1, 1, 2, 59, tzinfo=timezone.utc), 'due_today'),
            (datetime(2027, 1, 1, 3, tzinfo=timezone.utc), 'overdue'),
        ]
        for instant, expected in instants:
            with self.subTest(instant=instant), patch('app.api.planning_query.planning_today', return_value=planning_today(instant)):
                alerts = self.req('GET', '/planning?from=2027-02-01&to=2027-02-07&bucket=alerts').json
                self.assertEqual(next(item['alert'] for item in alerts['items'] if item['id'] == task['id']), expected)
                self.assertEqual(alerts['alerts']['review'], 1)
                if expected == 'overdue':
                    earlier = self.req('GET', '/planning?from=2027-02-01&to=2027-02-07&bucket=previous').json
                    self.assertIn(task['id'], [item['id'] for item in earlier['items']])
        self.req('PATCH', f'/tasks/{task["id"]}/status', payload={'status': 'done'})
        alerts = self.req('GET', '/planning?bucket=alerts').json
        self.assertNotIn(task['id'], [item['id'] for item in alerts['items']])

    def test_legacy_tasks_remain_available_and_assignees_must_belong_to_area(self):
        task = self.project_task(responsible='Nombre sin cuenta')
        old = self.req('GET', '/planning?bucket=unscheduled').json['items']
        self.assertEqual([(item['id'], item['responsible']) for item in old], [(task['id'], task['responsible'])])
        ref = f'/planning/tasks/project/{task["id"]}'
        self.req('PATCH', ref, code=400, payload={'assignee_id': self.users['support'][0]})
        updated = self.req('PATCH', ref, payload={'planned_start': '2026-12-11', 'assignee_id': self.users['head'][0]}).json['task']
        self.assertEqual(updated['responsible'], task['responsible'])
        self.assertEqual(updated['assignee_id'], self.users['head'][0])

    def test_collaboration_is_scoped_revocable_and_unique_in_global_total(self):
        task = self.project_task(description='Información interna de H', planned_start='2026-12-11')
        ref = f'/planning/tasks/project/{task["id"]}'
        collaboration = ref + f'/collaborations/{self.z}'
        period = 'from=2026-12-11&to=2026-12-12'
        self.req('GET', ref, 'support', 404)
        self.req('PUT', collaboration, payload={'note': 'Revisar jurídico'})
        self.req('PUT', collaboration, payload={'note': 'Revisar jurídico'})
        with self.app.app_context():
            self.assertEqual(TaskCollaboration.query.count(), 1)
        restricted = self.req('GET', ref, 'support').json['task']
        self.assertTrue(restricted['restricted'])
        self.assertIsNone(restricted['source_id'])
        self.assertIsNone(restricted['responsible'])
        self.assertNotIn('description', restricted)
        self.assertEqual(restricted['contribution']['note'], 'Revisar jurídico')
        self.req('GET', f'/projects/{self.project}', 'support', 403)
        self.req('GET', f'/tasks/{task["id"]}', 'support', 403)
        self.req('GET', f'/planning?unit_id={self.h}', 'support', 403)
        self.req('GET', f'/planning?source=project:{self.project}', 'support', 404)
        self.assertEqual(self.req('GET', '/planning?bucket=existing&q=privado', 'support').json['total'], 0)
        self.req('PATCH', ref, 'support', 403, payload={'status': 'done'})
        self.req('PATCH', collaboration, 'head', 404, payload={'done': True})
        self.req('PATCH', collaboration, 'support', payload={'assignee_id': self.users['member'][0]})
        self.req('PATCH', collaboration, 'member', payload={'done': True})

        data = self.req('GET', '/planning?' + period, 'executive').json
        self.assertEqual(data['total'], 1)
        rows = {row['unit_id']: row for row in data['areas']}
        self.assertEqual((rows[self.h]['own'], rows[self.z]['collaboration'], rows[self.empty]['own']), (1, 1, 0))
        self.assertTrue(self.req('GET', ref, 'executive').json['task']['collaborations'][0]['done'])
        subset = self.req('GET', f'/planning?{period}&unit_id={self.z}&metric=collaboration', 'executive').json
        self.assertEqual(subset['total'], 1)
        self.req('GET', '/users', 'executive', 403)
        self.req('PATCH', ref, 'executive', 403, payload={'status': 'done'})

        self.req('DELETE', collaboration, code=204)
        self.req('GET', ref, 'support', 404)
        self.assertEqual(self.req('GET', '/planning?' + period, 'support').json['total'], 0)

    def test_archived_tasks_inactive_accounts_and_pending_sessions_are_blocked(self):
        task = self.project_task(planned_start='2026-12-11')
        pending = None
        with self.app.app_context():
            pending = create_access_token(identity=str(self.users['head'][0]), additional_claims={'type': '2fa_pending'})
        self.req('GET', '/planning', code=403, token=pending)
        self.req('PATCH', f'/tasks/{task["id"]}/status', code=403, token=pending, payload={'status': 'done'})

        self.req('PUT', f'/projects/{self.project}', payload={'is_active': False})
        self.req('GET', f'/tasks/{task["id"]}')
        self.req('PATCH', f'/planning/tasks/project/{task["id"]}', code=409, payload={'planned_start': '2026-12-12'})
        self.req('PATCH', f'/tasks/{task["id"]}/status', code=409, payload={'status': 'done'})
        self.req('PUT', f'/tasks/{task["id"]}', code=409, payload={'title': 'Cambio'})
        self.req('DELETE', f'/tasks/{task["id"]}', code=409)
        self.req('POST', '/tasks', code=409, payload={'project_id': self.project, 'title': 'Alta'})

        with self.app.app_context():
            user = db.session.get(User, self.users['head'][0])
            user.unit_id = self.z
            db.session.commit()
        self.req('GET', f'/tasks/{task["id"]}', code=403)
        self.req('GET', f'/planning?unit_id={self.h}', code=403)
        with self.app.app_context():
            user = db.session.get(User, self.users['head'][0])
            user.is_active = False
            db.session.commit()
        self.req('GET', '/planning', code=401)
        self.req('GET', '/projects', code=401)
