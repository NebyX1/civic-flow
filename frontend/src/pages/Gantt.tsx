import { useParams } from 'react-router-dom';
import { GanttChart, ResponsiveContainer } from '@fluentui/react-charts';
import {
  Card, MessageBar, MessageBarBody, Spinner, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow,
} from '@fluentui/react-components';
import { ArrowLeftRegular } from '@fluentui/react-icons';
import { useTasksByProject } from '../api/hooks/useTasks';
import { useProjectById } from '../api/hooks/useProjects';
import EmptyState from '../components/common/EmptyState';
import LinkButton from '../components/common/LinkButton';
import PageHeading from '../components/common/PageHeading';
import { TaskPriorityBadge, TaskStatusBadge } from '../components/tasks/TaskBadges';
import { formatDate } from '../components/common/formatDate';
import { PRIORITY_COLORS, PRIORITY_LABELS } from '../types';

const millisecondsPerDay = 86_400_000;

const Gantt = () => {
  const { projectId } = useParams();
  const { data: tasks = [], isLoading, isError } = useTasksByProject(projectId);
  const { data: project } = useProjectById(projectId);
  const scheduled = tasks.filter((task) => task.due_date !== null);
  const data = scheduled.map((task) => {
    const start = new Date(task.created_at.slice(0, 10));
    const dueDate = new Date(task.due_date!);
    const end = new Date(Math.max(start.getTime() + millisecondsPerDay, dueDate.getTime()));

    return {
      x: { start, end },
      y: scheduled.some((other) => other.id !== task.id && other.title === task.title) ? `${task.title} (#${task.id})` : task.title,
      legend: PRIORITY_LABELS[task.priority],
      color: PRIORITY_COLORS[task.priority],
      xAxisCalloutData: `Vence: ${formatDate(task.due_date!)}`,
    };
  });

  return (
    <div className="page">
      <div className="page-back">
        <LinkButton to={`/board/${projectId}`} appearance="subtle" icon={<ArrowLeftRegular />}>Volver al tablero</LinkButton>
      </div>
      <PageHeading title="Diagrama de Gantt" description={project?.name} />
      {isLoading && <Spinner label="Cargando tareas programadas…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>No se pudo cargar el diagrama.</MessageBarBody></MessageBar>}
      {!isLoading && !isError && (scheduled.length ? (
        <div className="stack">
          <Card appearance="outline" className="chart-card gantt-scroll">
            <div className="gantt-chart">
              <ResponsiveContainer height={Math.max(280, scheduled.length * 38 + 100)}>
                <GanttChart data={data} chartTitle="Cronograma de tareas" culture="es-UY" barHeight={18} roundCorners />
              </ResponsiveContainer>
            </div>
          </Card>
          <Card appearance="outline" className="table-scroll" tabIndex={0} role="region" aria-label="Detalle de tareas programadas">
            <Table aria-label="Tareas programadas">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell scope="col">Tarea</TableHeaderCell>
                  <TableHeaderCell scope="col">Vencimiento</TableHeaderCell>
                  <TableHeaderCell scope="col">Prioridad</TableHeaderCell>
                  <TableHeaderCell scope="col">Estado</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scheduled.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell>{task.title}</TableCell>
                    <TableCell><time dateTime={task.due_date!}>{formatDate(task.due_date!)}</time></TableCell>
                    <TableCell><TaskPriorityBadge priority={task.priority} /></TableCell>
                    <TableCell><TaskStatusBadge status={task.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>
      ) : <EmptyState title="Todavía no hay tareas programadas" description="Asigna un vencimiento a una tarea para que aparezca en el diagrama." />)}
    </div>
  );
};

export default Gantt;
