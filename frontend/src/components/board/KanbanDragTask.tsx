import type { ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Button } from '@fluentui/react-components';
import { DeleteRegular, EditRegular, ReOrderDotsVerticalRegular } from '@fluentui/react-icons';
import type { WorkTaskStatus } from '../../types';

type Props = {
  task: { id: number; title: string; status: WorkTaskStatus };
  laneLabel: string;
  onEdit?: () => void;
  onDelete: () => void;
  children: (actions: ReactNode) => ReactNode;
};

export default function KanbanDragTask({ task, laneLabel, onEdit, onDelete, children }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: task.id,
    data: { title: task.title, lane: task.status, laneLabel },
  });

  return (
    <div ref={setNodeRef} className="kanban-task" data-task-id={task.id} data-dragging={isDragging || undefined}>
      {children(
        <>
          <Button
            {...attributes}
            {...listeners}
            ref={setActivatorNodeRef}
            className="drag-handle"
            appearance="subtle"
            size="small"
            icon={<ReOrderDotsVerticalRegular />}
            aria-label={`Mover ${task.title}`}
          />
          {onEdit && <Button appearance="subtle" size="small" icon={<EditRegular />} aria-label={`Editar ${task.title}`} onClick={onEdit} />}
          <Button appearance="subtle" size="small" className="task-delete" icon={<DeleteRegular />} aria-label={`Eliminar ${task.title}`} onClick={onDelete} />
        </>,
      )}
    </div>
  );
}
