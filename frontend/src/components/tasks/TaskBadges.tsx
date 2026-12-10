import { Badge, type BadgeProps } from '@fluentui/react-components';
import { PRIORITY_LABELS, STATUS_LABELS, type TaskPriority, type TaskStatus } from '../../types';

const priorityColors: Record<TaskPriority, BadgeProps['color']> = {
  low: 'informative',
  medium: 'brand',
  high: 'warning',
  urgent: 'danger',
};

const statusColors: Record<TaskStatus, BadgeProps['color']> = {
  todo: 'informative',
  in_progress: 'brand',
  review: 'warning',
  done: 'success',
};

export const TaskStatusBadge = ({ status }: { status: TaskStatus }) =>
  <Badge appearance="tint" color={statusColors[status]}>{STATUS_LABELS[status]}</Badge>;

export const TaskPriorityBadge = ({ priority }: { priority: TaskPriority }) =>
  <Badge appearance="tint" color={priorityColors[priority]}>{PRIORITY_LABELS[priority]}</Badge>;
