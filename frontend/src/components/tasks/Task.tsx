import type { ReactNode } from 'react';
import type { Task as TaskType } from '../../types';
import KanbanCard from '../board/KanbanCard';
import { TaskPriorityBadge } from './TaskBadges';

const Task = ({ task, onClick, actions }: { task: TaskType; onClick?: () => void; actions?: ReactNode }) => {
  const now = new Date();
  const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const overdue = !!task.due_date && task.due_date < localToday && task.status !== 'done';

  return (
    <KanbanCard
      title={task.title}
      priority={task.priority}
      priorityBadge={<TaskPriorityBadge priority={task.priority} />}
      responsible={task.responsible}
      dueDate={task.due_date}
      overdue={overdue}
      onOpen={onClick}
      actions={actions}
    />
  );
};

export default Task;
