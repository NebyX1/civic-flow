import type { WorkDocumentKind, WorkStatus, WorkTaskPriority, WorkTaskStatus } from '../../types';

export const workStatusLabels: Record<WorkStatus, string> = {
  planning: 'Planificación',
  in_progress: 'En ejecución',
  paused: 'Pausada',
  completed: 'Completada',
  cancelled: 'Cancelada',
};

export const workTaskStatusLabels: Record<WorkTaskStatus, string> = {
  todo: 'Por hacer',
  in_progress: 'En curso',
  review: 'Revisión técnica',
  blocked: 'Bloqueada',
  done: 'Finalizada',
};

export const workTaskPriorityLabels: Record<WorkTaskPriority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
};

export const workTaskStatusChartColors: Record<WorkTaskStatus, string> = {
  todo: '#64748b',
  in_progress: '#0f6cbd',
  review: '#8764b8',
  blocked: '#c50f1f',
  done: '#107c10',
};

export const workTaskPriorityChartColors: Record<WorkTaskPriority, string> = {
  low: '#107c10',
  medium: '#c19c00',
  high: '#da3b01',
  critical: '#c50f1f',
};

export const workDocumentLabels: Record<WorkDocumentKind, string> = {
  task_attachment: 'Adjunto de tarea',
  start: 'Inicio de obra',
  completion: 'Finalización',
  other: 'Otro',
};

export const workTaskStatuses = Object.keys(workTaskStatusLabels) as WorkTaskStatus[];
export const workTaskPriorities = Object.keys(workTaskPriorityLabels) as WorkTaskPriority[];
