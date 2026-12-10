import { useParams } from 'react-router-dom';
import { MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { ArrowLeftRegular } from '@fluentui/react-icons';
import { useTasksByProject } from '../api/hooks/useTasks';
import { useProjectById } from '../api/hooks/useProjects';
import { DistributionChart, MetricCard, PercentGauge } from '../components/common/Charts';
import LinkButton from '../components/common/LinkButton';
import PageHeading from '../components/common/PageHeading';
import { STATUS_LABELS, PRIORITY_LABELS, STATUS_COLORS, PRIORITY_COLORS, type TaskStatus, type TaskPriority } from '../types';

const KPIs = () => {
  const { projectId } = useParams();
  const { data: tasks = [], isLoading, isError } = useTasksByProject(projectId);
  const { data: project } = useProjectById(projectId);
  const complete = tasks.filter(({ status }) => status === 'done').length;
  const inProgress = tasks.filter(({ status }) => status === 'in_progress').length;
  const completionRate = tasks.length ? Math.round(complete / tasks.length * 100) : 0;
  const overdue = tasks.filter(({ due_date, status }) => due_date && new Date(due_date) < new Date() && status !== 'done').length;
  const status = (Object.keys(STATUS_LABELS) as TaskStatus[]).map((key) => ({
    label: STATUS_LABELS[key], value: tasks.filter((task) => task.status === key).length, color: STATUS_COLORS[key],
  }));
  const priorities = (Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((key) => ({
    label: PRIORITY_LABELS[key], value: tasks.filter((task) => task.priority === key).length, color: PRIORITY_COLORS[key],
  }));
  const workload = new Map<string, number>();
  for (const { responsible } of tasks) {
    if (responsible) workload.set(responsible, (workload.get(responsible) ?? 0) + 1);
  }
  const owners = [...workload].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));

  return (
    <div className="page">
      <div className="page-back">
        <LinkButton to={`/board/${projectId}`} appearance="subtle" icon={<ArrowLeftRegular />}>Volver al tablero</LinkButton>
      </div>
      <PageHeading title="Indicadores del proyecto" description={project?.name} />
      {isLoading && <Spinner label="Cargando indicadores…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>No se pudieron cargar los indicadores.</MessageBarBody></MessageBar>}
      {!isError && !isLoading && (
        <div className="stack">
          <div className="metric-grid">
            <MetricCard label="Total de tareas" value={tasks.length} />
            <MetricCard label="Completadas" value={complete} />
            <MetricCard label="En progreso" value={inProgress} />
            <MetricCard label="Vencidas" value={overdue} />
            <MetricCard label="Tasa de completitud" value={`${completionRate}%`} />
          </div>
          <div className="chart-grid">
            <DistributionChart title="Estado de tareas" values={status} kind="donut" />
            <DistributionChart title="Prioridad de tareas" values={priorities} />
            <PercentGauge label="Tasa de completitud" value={completionRate} color="#107c10" />
            {owners.length > 0 && <DistributionChart title="Carga por responsable" values={owners} kind="horizontal" />}
          </div>
        </div>
      )}
    </div>
  );
};

export default KPIs;
