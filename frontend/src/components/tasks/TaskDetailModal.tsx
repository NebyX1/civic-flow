import { Button } from '@fluentui/react-components';
import type { Task } from '../../types';
import Modal from '../common/Modal';
import { formatDate } from '../common/formatDate';
import { TaskPriorityBadge, TaskStatusBadge } from './TaskBadges';

const TaskDetailModal = ({ isOpen, onClose, task }: { isOpen: boolean; onClose: () => void; task: Task }) => {
  if (!isOpen) return null;

  return (
    <Modal title={task.title} onClose={onClose} actions={<Button onClick={onClose}>Cerrar</Button>}>
      <dl className="details-list">
        <div><dt>Descripción</dt><dd className="pre-wrap">{task.description || '—'}</dd></div>
        <div><dt>Responsable</dt><dd>{task.responsible || '—'}</dd></div>
        <div><dt>Vencimiento</dt><dd>{task.due_date ? formatDate(task.due_date) : '—'}</dd></div>
        <div><dt>Creada</dt><dd>{formatDate(task.created_at)}</dd></div>
        <div><dt>Prioridad</dt><dd><TaskPriorityBadge priority={task.priority} /></dd></div>
        <div><dt>Estado</dt><dd><TaskStatusBadge status={task.status} /></dd></div>
      </dl>
    </Modal>
  );
};

export default TaskDetailModal;
