import { useCreateTask } from '../../api/hooks/useTasks';
import type { TaskStatus } from '../../types';
import TaskForm from './TaskForm';

const CreateTaskModal = ({ isOpen, onClose, projectId, defaultStatus = 'todo' }: {
  isOpen: boolean;
  onClose: () => void;
  projectId: number;
  defaultStatus?: TaskStatus;
}) => {
  const createTask = useCreateTask();
  if (!isOpen) return null;

  return (
    <TaskForm
      title="Nueva tarea"
      defaults={{ status: defaultStatus, priority: 'medium' }}
      submitLabel={createTask.isPending ? 'Creando…' : 'Crear tarea'}
      busy={createTask.isPending}
      onClose={onClose}
      onSubmit={(data) => createTask.mutate({ ...data, project_id: projectId }, { onSuccess: onClose })}
    />
  );
};

export default CreateTaskModal;
