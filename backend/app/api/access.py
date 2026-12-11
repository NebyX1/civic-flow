from flask import g, request

from ..extensions import db, jwt
from ..models import User


@jwt.token_verification_loader
def check_api_access(_header, claims):
    token_type = claims.get('type')
    if token_type != 'access' and (
        token_type != '2fa_pending'
        or request.endpoint not in {'api.verify_2fa', 'auth_public.verify_2fa'}
    ):
        return False

    try:
        user_id = int(claims.get('sub'))
    except (TypeError, ValueError):
        return False
    actor = db.session.get(User, user_id)
    if not actor or not actor.is_active:
        return False

    g.api_user = actor
    if token_type == 'access':
        claims['role'] = actor.role
        claims['unit_id'] = actor.unit_id
    return True


@jwt.token_verification_failed_loader
def invalid_api_session(_header, claims):
    if claims.get('type') == '2fa_pending':
        return {'error': 'Completa la verificación de acceso.'}, 403
    return {'error': 'La sesión ya no es válida.'}, 401


def can_view_all_planning(actor):
    return actor.is_admin or actor.planning_access == 'executive'


def can_manage_planning(actor, unit_id):
    return actor.is_admin or (
        actor.planning_access == 'manager' and actor.unit_id == unit_id
    )


def can_access_board(actor, unit_id):
    return actor.is_admin or actor.unit_id == unit_id
