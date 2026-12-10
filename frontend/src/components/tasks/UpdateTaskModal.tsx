import type { Task } from '../../types';
import { useUpdateTask } from '../../api/hooks/useTasks';
import TaskForm from './TaskForm';

const UpdateTaskModal = ({ isOpen, onClose, task }: {
  isOpen: boolean;
  onClose: () => void;
  task: Task;
}) => {
  const updateTask = useUpdateTask();
  if (!isOpen) return null;

  return (
    <TaskForm
      key={task.id}
      title="Editar tarea"
      defaults={{
        title: task.title,
        description: task.description ?? '',
        responsible: task.responsible ?? '',
        due_date: task.due_date ?? '',
        priority: task.priority,
        status: task.status,
      }}
      submitLabel={updateTask.isPending ? 'Guardando…' : 'Guardar cambios'}
      busy={updateTask.isPending}
      onClose={onClose}
      onSubmit={(updates) => updateTask.mutate({ taskId: task.id, updates }, { onSuccess: onClose })}
    />
  );
};

export default UpdateTaskModal;
