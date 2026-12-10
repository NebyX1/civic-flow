import { useState } from 'react';
import { Badge } from '@fluentui/react-components';
import type { Task as TaskType } from '../../types';
import { STATUS_LABELS } from '../../types';
import Task from './Task';
import TaskDetailModal from './TaskDetailModal';

const ArchivedTaskCard = ({ task }: { task: TaskType }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Task task={task} onClick={() => setOpen(true)} actions={<Badge appearance="tint">{STATUS_LABELS[task.status]}</Badge>} />
      <TaskDetailModal task={task} isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
};

export default ArchivedTaskCard;
