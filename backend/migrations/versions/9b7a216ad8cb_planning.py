"""Add scheduling, assignments, and cross-area contributions.

Revision ID: 9b7a216ad8cb
Revises: 6c7160dc8d52
"""
from alembic import op
import sqlalchemy as sa


revision = '9b7a216ad8cb'
down_revision = '6c7160dc8d52'
branch_labels = None
depends_on = None

TASK_TABLES = ('tasks', 'work_tasks')
OPERATING_AREA_CHECK = 'operational_unit_id IS NULL OR operational_unit_id = unit_id'
OPERATING_AREA_CONSTRAINT = 'ck_projects_operational_unit'


def upgrade():
    op.add_column('users', sa.Column(
        'planning_access', sa.String(12), server_default='member', nullable=False,
    ))
    sqlite = op.get_context().dialect.name == 'sqlite'
    if sqlite:
        op.add_column('projects', sa.Column(
            'operational_unit_id', sa.Integer(),
            sa.CheckConstraint(OPERATING_AREA_CHECK, name=OPERATING_AREA_CONSTRAINT),
        ))
    else:
        op.add_column('projects', sa.Column('operational_unit_id', sa.Integer()))
        op.create_check_constraint(OPERATING_AREA_CONSTRAINT, 'projects', OPERATING_AREA_CHECK)
    op.create_index('ux_projects_operational_unit', 'projects', ['operational_unit_id'], unique=True)
    for table in TASK_TABLES:
        op.add_column(table, sa.Column('planned_start', sa.Date(), nullable=True))
        op.add_column(table, sa.Column('planned_end', sa.Date(), nullable=True))
        op.add_column(table, sa.Column('completed_at', sa.DateTime(), nullable=True))
        op.add_column(table, sa.Column(
            'assignee_id', sa.Integer(), sa.ForeignKey(
                'users.id', name=f'fk_{table}_assignee_id', ondelete='SET NULL',
            ), nullable=True,
        ), inline_references=sqlite)
        op.create_index(f'ix_{table}_planned_start', table, ['planned_start'])
        op.create_index(f'ix_{table}_due_date', table, ['due_date'])

    op.create_table(
        'task_collaborations',
        sa.Column('task_id', sa.Integer(), sa.ForeignKey('tasks.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('unit_id', sa.Integer(), sa.ForeignKey('units.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('note', sa.String(500), nullable=True),
        sa.Column('assignee_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('done', sa.Boolean(), server_default=sa.false(), nullable=False),
    )
    op.create_index('ix_task_collaborations_unit_id', 'task_collaborations', ['unit_id'])

    op.create_table(
        'task_creations',
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('request_id', sa.String(36), primary_key=True),
        sa.Column('fingerprint', sa.String(64), nullable=False),
        sa.Column('finished', sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column('task_id', sa.Integer(), sa.ForeignKey('tasks.id', ondelete='SET NULL'), nullable=True),
        sa.Column('work_task_id', sa.Integer(), sa.ForeignKey('work_tasks.id', ondelete='SET NULL'), nullable=True),
    )
    op.create_index('ix_task_creations_task_id', 'task_creations', ['task_id'])
    op.create_index('ix_task_creations_work_task_id', 'task_creations', ['work_task_id'])


def downgrade():
    op.drop_table('task_creations')
    op.drop_table('task_collaborations')

    sqlite = op.get_context().dialect.name == 'sqlite'
    for table in TASK_TABLES:
        op.drop_index(f'ix_{table}_due_date', table_name=table)
        op.drop_index(f'ix_{table}_planned_start', table_name=table)
        if not sqlite:
            op.drop_constraint(f'fk_{table}_assignee_id', table, type_='foreignkey')
        op.drop_column(table, 'assignee_id')
        op.drop_column(table, 'completed_at')
        op.drop_column(table, 'planned_end')
        op.drop_column(table, 'planned_start')

    op.drop_index('ux_projects_operational_unit', table_name='projects')
    if not sqlite:
        op.drop_constraint(OPERATING_AREA_CONSTRAINT, 'projects', type_='check')
    op.drop_column('projects', 'operational_unit_id')
    op.drop_column('users', 'planning_access')
