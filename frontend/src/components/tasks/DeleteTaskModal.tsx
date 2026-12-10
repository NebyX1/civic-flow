import { useDeleteTask } from '../../api/hooks/useTasks';
import ConfirmDialog from '../common/ConfirmDialog';

const DeleteTaskModal = ({ isOpen, onClose, taskId, projectId }: {
  isOpen: boolean;
  onClose: () => void;
  taskId: number;
  projectId: number;
}) => {
  const deleteTask = useDeleteTask();
  if (!isOpen) return null;

  return (
    <ConfirmDialog
      title="Eliminar tarea"
      confirmation="Confirmo la eliminación de esta tarea"
      action={deleteTask.isPending ? 'Eliminando…' : 'Eliminar'}
      busy={deleteTask.isPending}
      destructive
      onClose={onClose}
      onConfirm={() => deleteTask.mutate({ taskId, projectId }, { onSuccess: onClose })}
    >
      La tarea se eliminará permanentemente del proyecto.
    </ConfirmDialog>
  );
};

export default DeleteTaskModal;
