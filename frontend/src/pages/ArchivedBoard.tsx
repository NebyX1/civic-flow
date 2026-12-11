import { useState } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Badge, MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { LockClosedRegular } from '@fluentui/react-icons';
import { BoardPlanningLink } from '../components/planning/ScheduleTask';
import { useProjectById } from '../api/hooks/useProjects';
import { useBoardData } from '../api/hooks/useTasks';
import { KanbanColumn } from '../components/board/KanbanColumn';
import ProjectTitle from '../components/board/ProjectTitle';
import Task from '../components/tasks/Task';
import TaskDetailModal from '../components/tasks/TaskDetailModal';
import { STATUS_LABELS, type Task as TaskType, type TaskStatus } from '../types';

const ArchivedBoard = () => {
  const { projectId } = useParams();
  const { state } = useLocation();
  const [search, setSearch] = useSearchParams();
  const { data: project } = useProjectById(projectId);
  const { tasks, grouped, isLoading, isError } = useBoardData(projectId);
  const [selectedTask, setSelectedTask] = useState<TaskType | null>(null);
  const currentTask = selectedTask ?? tasks.find(({ id }) => id === Number(search.get('task')));
  function closeDetails() {
    setSelectedTask(null);
    if (search.has('task')) {
      const next = new URLSearchParams(search);
      next.delete('task');
      setSearch(next, { replace: true, state });
    }
  }
  if (!projectId) return null;

  return (
    <div className="page page-wide">
      <ProjectTitle projectId={projectId} actions={<>
        <BoardPlanningLink kind="project" id={Number(projectId)} unit={project?.unit_id} />
        <Badge appearance="tint" icon={<LockClosedRegular />}>Solo lectura</Badge>
      </>} />
      {isLoading && <Spinner label="Cargando tareas…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>Error al cargar las tareas.</MessageBarBody></MessageBar>}
      {!isError && !isLoading && (
        <div className="kanban">
          {(Object.entries(STATUS_LABELS) as [TaskStatus, string][]).map(([status, label]) => (
            <KanbanColumn key={status} status={status} label={label} taskCount={grouped[status].length}>
              {grouped[status].map((task) => <Task key={task.id} task={task} onClick={() => setSelectedTask(task)} />)}
            </KanbanColumn>
          ))}
        </div>
      )}
      {currentTask && <TaskDetailModal isOpen task={currentTask} onClose={closeDetails} />}
    </div>
  );
};

export default ArchivedBoard;
