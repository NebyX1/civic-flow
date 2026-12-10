import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import {
  Badge, Button, Caption1, MessageBar, MessageBarBody, ProgressBar, Spinner, type BadgeProps,
} from '@fluentui/react-components';
import { AddRegular, ArrowLeftRegular, ChartMultipleRegular } from '@fluentui/react-icons';
import { useUnits } from '../api/hooks/useUnits';
import { useDeleteWorkTask, useUpdateWorkTask, useWorkTasks, useWorks } from '../api/hooks/useWorks';
import useAuth from '../store/useAuth';
import type { WorkTask, WorkTaskPriority, WorkTaskStatus } from '../types';
import KanbanCard from '../components/board/KanbanCard';
import { DroppableKanbanColumn } from '../components/board/KanbanColumn';
import KanbanDnd from '../components/board/KanbanDnd';
import KanbanDragTask from '../components/board/KanbanDragTask';
import ConfirmDialog from '../components/common/ConfirmDialog';
import LinkButton from '../components/common/LinkButton';
import PageHeading from '../components/common/PageHeading';
import WorkDocuments from '../components/works/WorkDocuments';
import WorkTaskModal from '../components/works/WorkTaskModal';
import { workTaskPriorityLabels, workTaskStatuses, workTaskStatusLabels } from '../components/works/workLabels';

const priorityColors: Record<WorkTaskPriority, BadgeProps['color']> = {
  low: 'informative',
  medium: 'brand',
  high: 'warning',
  critical: 'danger',
};

const WorkTaskCard = ({ task, actions }: { task: WorkTask; actions?: ReactNode }) => (
  <KanbanCard
    title={task.title}
    priority={task.priority}
    priorityBadge={<Badge appearance="tint" color={priorityColors[task.priority]}>{workTaskPriorityLabels[task.priority]}</Badge>}
    responsible={task.responsible}
    dueDate={task.due_date}
    actions={actions}
  >
    <div className="progress-row">
      <Caption1 className="muted">{task.progress}% · {task.documents_count} adjuntos</Caption1>
      <ProgressBar value={task.progress} max={100} aria-label={`Avance de ${task.title}`} />
    </div>
  </KanbanCard>
);

export default function WorkKanban() {
  const user = useAuth((state) => state.user);
  const { workId, unitId } = useParams();
  const parsedWorkId = Number(workId);
  const selectedUnitId = unitId ? Number(unitId) : user?.unit_id ?? undefined;
  const base = unitId ? `/admin/areas/${unitId}/works` : '/works';
  const { data: units = [] } = useUnits();
  const { data: works = [] } = useWorks(selectedUnitId);
  const { data: tasks = [], isLoading, isError } = useWorkTasks(parsedWorkId);
  const unit = units.find(({ id }) => id === selectedUnitId);
  const work = works.find(({ id }) => id === parsedWorkId);
  const updateTask = useUpdateWorkTask();
  const deleteTask = useDeleteWorkTask();

  const [editor, setEditor] = useState<{ status: WorkTaskStatus; task?: WorkTask } | null>(null);
  const [removing, setRemoving] = useState<WorkTask | null>(null);
  const [activeTask, setActiveTask] = useState<WorkTask | null>(null);

  const onDragStart = ({ active }: DragStartEvent) => setActiveTask(tasks.find(({ id }) => id === active.id) ?? null);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveTask(null);
    if (!over) return;
    const task = tasks.find(({ id }) => id === active.id);
    const status = workTaskStatuses.find((key) => key === over.id);
    if (task && status && status !== task.status) {
      updateTask.mutate({ workId: parsedWorkId, taskId: task.id, payload: { status } });
    }
  };

  return (
    <div className="page page-wide">
      <div className="page-back">
        <LinkButton to={base} appearance="subtle" icon={<ArrowLeftRegular />}>Volver a obras</LinkButton>
      </div>
      <PageHeading title={work?.title ?? 'Tablero técnico de obra'} description={unit?.name || user?.unit_name} actions={
        <>
          <LinkButton to={`${base}/${parsedWorkId}/kpis`} icon={<ChartMultipleRegular />}>KPIs de obra</LinkButton>
          {!isLoading && !isError && <Button appearance="primary" icon={<AddRegular />} onClick={() => setEditor({ status: 'todo' })}>Nueva tarea de obra</Button>}
        </>
      } />
      <div className="stack">
        {work && <WorkDocuments workId={work.id} />}
        {isLoading && <Spinner label="Cargando tareas…" />}
        {isError && <MessageBar intent="error"><MessageBarBody>No se pudieron cargar las tareas de obra.</MessageBarBody></MessageBar>}
        {!isLoading && !isError && (
          <KanbanDnd
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDragCancel={() => setActiveTask(null)}
            preview={activeTask && <WorkTaskCard task={activeTask} />}
          >
            {workTaskStatuses.map((status) => {
              const laneTasks = tasks.filter((task) => task.status === status);
              const label = workTaskStatusLabels[status];
              return (
                <DroppableKanbanColumn
                  key={status}
                  status={status}
                  label={label}
                  taskCount={laneTasks.length}
                  onAdd={() => setEditor({ status })}
                >
                  {laneTasks.map((task) => (
                    <KanbanDragTask
                      key={task.id}
                      task={task}
                      laneLabel={label}
                      onEdit={() => setEditor({ status: task.status, task })}
                      onDelete={() => setRemoving(task)}
                    >
                      {(actions) => <WorkTaskCard task={task} actions={actions} />}
                    </KanbanDragTask>
                  ))}
                </DroppableKanbanColumn>
              );
            })}
          </KanbanDnd>
        )}
      </div>
      {editor && <WorkTaskModal workId={parsedWorkId} task={editor.task} status={editor.status} onClose={() => setEditor(null)} />}
      {removing && (
        <ConfirmDialog
          title="Eliminar tarea de obra"
          destructive
          action={deleteTask.isPending ? 'Eliminando…' : 'Eliminar'}
          busy={deleteTask.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() => deleteTask.mutate({ workId: parsedWorkId, taskId: removing.id }, { onSuccess: () => setRemoving(null) })}
        >
          Se eliminará permanentemente <strong>{removing.title}</strong> y sus adjuntos.
        </ConfirmDialog>
      )}
    </div>
  );
}
