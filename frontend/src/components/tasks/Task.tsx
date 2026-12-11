import type { ReactNode } from 'react';
import type { Task as TaskType } from '../../types';
import { formatRange, todayInMontevideo } from '../planning/dates';
import KanbanCard from '../board/KanbanCard';
import { TaskPriorityBadge } from './TaskBadges';

const Task = ({ task, onClick, actions }: { task: TaskType; onClick?: () => void; actions?: ReactNode }) => {
  const overdue = !!task.due_date && task.due_date < todayInMontevideo() && task.status !== 'done';

  return (
    <KanbanCard
      title={task.title}
      priority={task.priority}
      priorityBadge={<TaskPriorityBadge priority={task.priority} />}
      responsible={task.assignee_name ?? task.responsible}
      dueDate={task.due_date}
      overdue={overdue}
      onOpen={onClick}
      actions={actions}
    >
      {task.planned_start && <small className="muted">Previsto · {formatRange({ from: task.planned_start, to: task.planned_end ?? task.planned_start })}</small>}
    </KanbanCard>
  );
};

export default Task;
