import { useId, type ReactNode, type Ref } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Button, Caption1, Subtitle2 } from '@fluentui/react-components';
import { AddRegular, ArrowEnterRegular } from '@fluentui/react-icons';
import type { WorkTaskStatus } from '../../types';
import '../../styles/Kanban.css';

type ColumnProps = {
  status: WorkTaskStatus;
  label: string;
  taskCount: number;
  children: ReactNode;
  onAdd?: () => void;
};

export function KanbanColumn({ status, label, taskCount, children, onAdd, columnRef, isTarget }: ColumnProps & {
  columnRef?: Ref<HTMLElement>;
  isTarget?: boolean;
}) {
  const labelId = useId();
  return (
    <section
      ref={columnRef}
      aria-labelledby={labelId}
      className="kanban-column"
      data-status={status}
      data-drag-over={isTarget || undefined}
    >
      <header className="kanban-column-header">
        <span className="kanban-status-dot" aria-hidden="true" />
        <Subtitle2 as="h2" id={labelId} className="kanban-column-title">{label}</Subtitle2>
        <Caption1 className="kanban-count">{taskCount}</Caption1>
        {onAdd && <Button size="small" appearance="subtle" className="kanban-add" icon={<AddRegular />} aria-label={`Agregar tarea en ${label}`} onClick={onAdd} />}
      </header>
      <div className="kanban-tasks">
        {children}
        {taskCount === 0 && <Caption1 className="kanban-empty">Sin tareas</Caption1>}
      </div>
      {onAdd && (
        <Caption1 className="kanban-drop-hint" aria-hidden="true">
          <ArrowEnterRegular /> Suelta aquí
        </Caption1>
      )}
    </section>
  );
}

export function DroppableKanbanColumn(props: ColumnProps) {
  const { status, label } = props;
  const { active, isOver, setNodeRef } = useDroppable({ id: status, data: { laneLabel: label } });
  const isTarget = isOver && active?.data.current?.lane !== status;

  return <KanbanColumn {...props} columnRef={setNodeRef} isTarget={isTarget} />;
}
