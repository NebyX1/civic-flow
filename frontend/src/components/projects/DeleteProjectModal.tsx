import type { Project } from '../../types';
import { useDeleteProject } from '../../api/hooks/useProjects';
import ConfirmDialog from '../common/ConfirmDialog';

const DeleteProjectModal = ({ isOpen, onClose, project }: { isOpen: boolean; onClose: () => void; project: Project }) => {
  const deleteProject = useDeleteProject();
  if (!isOpen) return null;

  return (
    <ConfirmDialog
      title="Eliminar proyecto"
      confirmation="Confirmo la eliminación permanente"
      action={deleteProject.isPending ? 'Eliminando…' : 'Eliminar'}
      busy={deleteProject.isPending}
      destructive
      onClose={onClose}
      onConfirm={() => deleteProject.mutate(project.id, { onSuccess: onClose })}
    >
      Se eliminarán permanentemente <strong>{project.name}</strong> y todas sus tareas.
    </ConfirmDialog>
  );
};

export default DeleteProjectModal;
