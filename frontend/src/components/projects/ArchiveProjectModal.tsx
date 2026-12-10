import type { Project } from '../../types';
import { useArchiveProject } from '../../api/hooks/useProjects';
import ConfirmDialog from '../common/ConfirmDialog';

const ArchiveProjectModal = ({ isOpen, onClose, project }: { isOpen: boolean; onClose: () => void; project: Project }) => {
  const archiveProject = useArchiveProject();
  if (!isOpen) return null;

  return (
    <ConfirmDialog
      title="Archivar proyecto"
      confirmation="Deseo archivar este proyecto"
      action={archiveProject.isPending ? 'Archivando…' : 'Archivar'}
      busy={archiveProject.isPending}
      onClose={onClose}
      onConfirm={() => archiveProject.mutate(project.id, { onSuccess: onClose })}
    >
      <strong>{project.name}</strong> quedará disponible en Archivados en modo de solo lectura.
    </ConfirmDialog>
  );
};

export default ArchiveProjectModal;
