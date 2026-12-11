import type { AlertKind, PlanningMetric } from '../../types/planning';

export const alertLabels: Record<AlertKind, string> = {
  overdue: 'Vencidas', due_today: 'Vencen hoy', due_soon: 'Vencen en 7 días', review: 'Pendientes de revisión',
};

export const metricLabels: Record<PlanningMetric, string> = {
  own: 'Propias', collaboration: 'Colaboraciones', done: 'Finalizadas', pending: 'Pendientes',
  blocked: 'Bloqueadas', ...alertLabels,
};
