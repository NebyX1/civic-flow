import click
from flask.cli import with_appcontext

from .extensions import db
from .models import User
from .models.user import PLANNING_ACCESS


@click.command('planning-access')
@click.argument('email')
@click.argument('access', type=click.Choice(PLANNING_ACCESS))
@with_appcontext
def planning_access(email, access):
    """Configura el alcance de Planificación de una cuenta."""
    user = User.query.filter_by(email=email.strip().lower()).first()
    if not user or not user.is_active:
        raise click.ClickException('La cuenta no existe o está inactiva.')
    if user.is_admin and access != 'member':
        raise click.ClickException('Elegí una cuenta con rol Usuario para este permiso.')
    if access == 'manager' and not user.unit_id:
        raise click.ClickException('Asigná un área a la cuenta antes de habilitar la gestión.')
    user.planning_access = access
    db.session.commit()
    click.echo(f'{user.email} · Planificación: {access}')
