import logging
from logging.config import fileConfig

from flask import current_app

from alembic import context

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config

# Interpret the config file for Python logging.
# This line sets up loggers basically.
fileConfig(config.config_file_name)
logger = logging.getLogger('alembic.env')


def get_engine():
    try:
        # this works with Flask-SQLAlchemy<3 and Alchemical
        return current_app.extensions['migrate'].db.get_engine()
    except (TypeError, AttributeError):
        # this works with Flask-SQLAlchemy>=3
        return current_app.extensions['migrate'].db.engine


def get_engine_url():
    try:
        return get_engine().url.render_as_string(hide_password=False).replace(
            '%', '%%')
    except AttributeError:
        return str(get_engine().url).replace('%', '%%')


# add your model's MetaData object here
# for 'autogenerate' support
# from myapp import mymodel
# target_metadata = mymodel.Base.metadata
config.set_main_option('sqlalchemy.url', get_engine_url())
target_db = current_app.extensions['migrate'].db

# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


def get_metadata():
    if hasattr(target_db, 'metadatas'):
        return target_db.metadatas[None]
    return target_db.metadata


def run_migrations_offline():
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well.  By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.

    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url, target_metadata=get_metadata(), literal_binds=True
    )

    with context.begin_transaction():
        context.run_migrations()


def sqlite_include_object(connection, include_object=None):
    # SQLite executes the inline SET NULL clauses, but the SQLAlchemy
    # inspector gets their actions only for table-level FK declarations.
    verified = set()
    for table_name in ('tasks', 'work_tasks'):
        table = get_metadata().tables.get(table_name)
        if table is None or not any(
            tuple(fk.column_keys) == ('assignee_id',)
            and fk.elements[0].target_fullname == 'users.id'
            and fk.ondelete == 'SET NULL'
            and fk.onupdate in (None, 'NO ACTION')
            for fk in table.foreign_key_constraints
        ):
            continue
        keys = connection.exec_driver_sql(f'PRAGMA foreign_key_list({table_name})').mappings()
        if any(
            key['from'] == 'assignee_id' and key['table'] == 'users' and key['to'] == 'id'
            and key['on_delete'] == 'SET NULL' and key['on_update'] == 'NO ACTION'
            for key in keys
        ):
            verified.add(table_name)

    def include(obj, name, type_, reflected, compare_to):
        matching = (
            type_ == 'foreign_key_constraint' and obj.table.name in verified
            and tuple(obj.column_keys) == ('assignee_id',)
            and obj.elements[0].target_fullname == 'users.id'
        )
        return not matching and (
            include_object is None or include_object(obj, name, type_, reflected, compare_to)
        )

    return include


def run_migrations_online():
    """Run migrations in 'online' mode.

    In this scenario we need to create an Engine
    and associate a connection with the context.

    """

    # this callback is used to prevent an auto-migration from being generated
    # when there are no changes to the schema
    # reference: http://alembic.zzzcomputing.com/en/latest/cookbook.html
    def process_revision_directives(context, revision, directives):
        if getattr(config.cmd_opts, 'autogenerate', False):
            script = directives[0]
            if script.upgrade_ops.is_empty():
                directives[:] = []
                logger.info('No changes in schema detected.')

    conf_args = current_app.extensions['migrate'].configure_args
    if conf_args.get("process_revision_directives") is None:
        conf_args["process_revision_directives"] = process_revision_directives

    connectable = get_engine()

    with connectable.connect() as connection:
        if connection.dialect.name == 'sqlite':
            conf_args = {
                **conf_args,
                "include_object": sqlite_include_object(connection, conf_args.get("include_object")),
            }
            connection.rollback()
        context.configure(
            connection=connection,
            target_metadata=get_metadata(),
            **conf_args
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
