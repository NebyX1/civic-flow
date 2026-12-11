import { useState } from 'react';
import { useCreateTask } from '../../api/hooks/useTasks';
import type { TaskStatus } from '../../types';
import TaskForm from './TaskForm';

const CreateTaskModal = ({ isOpen, onClose, projectId, defaultStatus = 'todo', canPlan }: {
  isOpen: boolean;
  onClose: () => void;
  projectId: number;
  defaultStatus?: TaskStatus;
  canPlan?: boolean;
}) => {
  const createTask = useCreateTask();
  const [requestKey] = useState(() => crypto.randomUUID());
  if (!isOpen) return null;

  return (
    <TaskForm
      title="Nueva tarea"
      defaults={{ status: defaultStatus, priority: 'medium' }}
      submitLabel={createTask.isPending ? 'Creando…' : 'Crear tarea'}
      busy={createTask.isPending}
      onClose={onClose}
      canPlan={canPlan}
      onSubmit={({ planned_start, planned_end, ...data }) => createTask.mutate({
        ...data, project_id: projectId, requestKey,
        ...(planned_start || planned_end ? { planned_start, planned_end } : {}),
      }, { onSuccess: onClose })}
    />
  );
};

export default CreateTaskModal;
