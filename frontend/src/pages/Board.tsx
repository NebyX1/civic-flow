import { useState } from 'react';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import type { DragStartEvent, DragEndEvent } from '@dnd-kit/core';
import { Button, MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { AddRegular } from '@fluentui/react-icons';
import { usePlanningContext } from '../api/hooks/usePlanning';
import { useProjectById } from '../api/hooks/useProjects';
import { BoardPlanningLink, ScheduleMenu } from '../components/planning/ScheduleTask';
import { useBoardData, useUpdateTaskStatus } from '../api/hooks/useTasks';
import { DroppableKanbanColumn } from '../components/board/KanbanColumn';
import KanbanDnd from '../components/board/KanbanDnd';
import KanbanDragTask from '../components/board/KanbanDragTask';
import ProjectTitle from '../components/board/ProjectTitle';
import Task from '../components/tasks/Task';
import CreateTaskModal from '../components/tasks/CreateTaskModal';
import UpdateTaskModal from '../components/tasks/UpdateTaskModal';
import DeleteTaskModal from '../components/tasks/DeleteTaskModal';
import { STATUS_LABELS, type Task as TaskType, type TaskStatus } from '../types';

const columns = Object.keys(STATUS_LABELS) as TaskStatus[];

const Board = () => {
  const { projectId } = useParams();
  const { state } = useLocation();
  const [search, setSearch] = useSearchParams();
  const { data: project } = useProjectById(projectId);
  const planning = usePlanningContext();
  const canPlan = !planning.isError && !!planning.data?.units.some((unit) => unit.id === project?.unit_id && unit.can_manage);
  const { tasks, grouped, isLoading, isError } = useBoardData(projectId);
  const updateStatus = useUpdateTaskStatus();
  const [activeTask, setActiveTask] = useState<TaskType | null>(null);
  const [createStatus, setCreateStatus] = useState<TaskStatus | null>(null);
  const [editTask, setEditTask] = useState<TaskType | null>(null);
  const [deleteTask, setDeleteTask] = useState<TaskType | null>(null);

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveTask(tasks.find(({ id }) => id === active.id) ?? null);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveTask(null);
    if (!over || !projectId) return;
    const dragged = tasks.find(({ id }) => id === active.id);
    const target = columns.find((status) => status === over.id);

    if (dragged && target && target !== dragged.status) {
      updateStatus.mutate({ taskId: dragged.id, newStatus: target, projectId });
    }
  };

  const currentTask = editTask ?? tasks.find(({ id }) => id === Number(search.get('task')));
  function closeEditor() {
    setEditTask(null);
    if (search.has('task')) {
      const next = new URLSearchParams(search);
      next.delete('task');
      setSearch(next, { replace: true, state });
    }
  }

  if (!projectId) return null;
  if (project?.is_active === false) return <Navigate to={'/archivedboard/' + projectId} replace />;
  return (
    <div className="page page-wide">
      <ProjectTitle projectId={projectId} actions={
        <>
          <BoardPlanningLink kind="project" id={Number(projectId)} unit={project?.unit_id} />
          {!isError && !isLoading && <Button appearance="primary" icon={<AddRegular />} onClick={() => setCreateStatus('todo')}>Nueva tarea</Button>}
        </>
      } />
      {isLoading && <Spinner label="Cargando tareas…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>Error al cargar las tareas.</MessageBarBody></MessageBar>}
      {!isError && !isLoading && (
        <KanbanDnd
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveTask(null)}
          preview={activeTask && <Task task={activeTask} />}
        >
          {columns.map((status) => (
            <DroppableKanbanColumn
              key={status}
              status={status}
              label={STATUS_LABELS[status]}
              taskCount={grouped[status].length}
              onAdd={() => setCreateStatus(status)}
            >
              {grouped[status].map((task) => (
                <KanbanDragTask key={task.id} task={task} laneLabel={STATUS_LABELS[status]} onDelete={() => setDeleteTask(task)}>
                  {(actions) => <Task task={task} actions={<>{canPlan && <ScheduleMenu task={{ ...task, source_type: 'project' }} compact />}{actions}</>} onClick={() => setEditTask(task)} />}
                </KanbanDragTask>
              ))}
            </DroppableKanbanColumn>
          ))}
        </KanbanDnd>
      )}
      {createStatus && <CreateTaskModal isOpen onClose={() => setCreateStatus(null)} projectId={Number(projectId)} defaultStatus={createStatus} canPlan={canPlan} />}
      {currentTask && <UpdateTaskModal isOpen task={currentTask} onClose={closeEditor} />}
      {deleteTask && <DeleteTaskModal isOpen taskId={deleteTask.id} projectId={Number(projectId)} onClose={() => setDeleteTask(null)} />}
    </div>
  );
};

export default Board;
