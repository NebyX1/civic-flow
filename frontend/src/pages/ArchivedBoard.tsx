import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Badge, MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { LockClosedRegular } from '@fluentui/react-icons';
import { useBoardData } from '../api/hooks/useTasks';
import { KanbanColumn } from '../components/board/KanbanColumn';
import ProjectTitle from '../components/board/ProjectTitle';
import Task from '../components/tasks/Task';
import TaskDetailModal from '../components/tasks/TaskDetailModal';
import { STATUS_LABELS, type Task as TaskType, type TaskStatus } from '../types';

const ArchivedBoard = () => {
  const { projectId } = useParams();
  const { grouped, isLoading, isError } = useBoardData(projectId);
  const [selectedTask, setSelectedTask] = useState<TaskType | null>(null);
  if (!projectId) return null;

  return (
    <div className="page page-wide">
      <ProjectTitle projectId={projectId} actions={<Badge appearance="tint" icon={<LockClosedRegular />}>Solo lectura</Badge>} />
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
      {selectedTask && <TaskDetailModal isOpen task={selectedTask} onClose={() => setSelectedTask(null)} />}
    </div>
  );
};

export default ArchivedBoard;
