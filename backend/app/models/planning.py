from datetime import timezone

from sqlalchemy.orm import declared_attr

from ..extensions import db


class PlanningFields:
    planned_start = db.Column(db.Date, nullable=True)
    planned_end = db.Column(db.Date, nullable=True)
    assignee_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'))
    completed_at = db.Column(db.DateTime, nullable=True)

    @declared_attr
    def assignee(cls):
        return db.relationship('User', foreign_keys=[cls.assignee_id], lazy='selectin')

    def planning_dict(self, unit_id):
        person = self.assignee
        assigned = person and person.is_active and person.unit_id == unit_id
        return {
            'planned_start': iso_date(self.planned_start),
            'planned_end': iso_date(self.planned_end),
            'assignee_id': person.id if assigned else None,
            'assignee_name': person.name if assigned else None,
            'completed_at': utc_timestamp(self.completed_at),
        }


def iso_date(value):
    return value.isoformat() if value else None


def utc_timestamp(value):
    return value.replace(tzinfo=timezone.utc).isoformat() if value else None


class TaskCollaboration(db.Model):
    __tablename__ = 'task_collaborations'
    __table_args__ = (db.Index('ix_task_collaborations_unit_id', 'unit_id'),)

    task_id = db.Column(db.Integer, db.ForeignKey('tasks.id', ondelete='CASCADE'), primary_key=True)
    unit_id = db.Column(db.Integer, db.ForeignKey('units.id', ondelete='CASCADE'), primary_key=True)
    note = db.Column(db.String(500), nullable=True)
    assignee_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'))
    done = db.Column(db.Boolean, default=False, server_default=db.false(), nullable=False)

    task = db.relationship('Task', back_populates='collaborations')
    unit = db.relationship('Unit', back_populates='task_collaborations')
    assignee = db.relationship('User', foreign_keys=[assignee_id], lazy='selectin')

    def to_dict(self):
        person = self.assignee
        assigned = person and person.is_active and person.unit_id == self.unit_id
        return {
            'unit_id': self.unit_id,
            'note': self.note,
            'done': self.done,
            'assignee_id': person.id if assigned else None,
            'assignee_name': person.name if assigned else None,
        }


class TaskCreation(db.Model):
    __tablename__ = 'task_creations'
    __table_args__ = (
        db.Index('ix_task_creations_task_id', 'task_id'),
        db.Index('ix_task_creations_work_task_id', 'work_task_id'),
    )

    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    request_id = db.Column(db.String(36), primary_key=True)
    fingerprint = db.Column(db.String(64), nullable=False)
    finished = db.Column(db.Boolean, default=False, server_default=db.false(), nullable=False)
    task_id = db.Column(db.Integer, db.ForeignKey('tasks.id', ondelete='SET NULL'))
    work_task_id = db.Column(db.Integer, db.ForeignKey('work_tasks.id', ondelete='SET NULL'))
