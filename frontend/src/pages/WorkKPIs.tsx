import { useParams } from 'react-router-dom';
import { MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { ArrowLeftRegular, BoardRegular } from '@fluentui/react-icons';
import { useWorks, useWorkKpis } from '../api/hooks/useWorks';
import { useUnits } from '../api/hooks/useUnits';
import { DistributionChart, MetricCard, PercentGauge } from '../components/common/Charts';
import LinkButton from '../components/common/LinkButton';
import PageHeading from '../components/common/PageHeading';
import useAuth from '../store/useAuth';
import { workTaskPriorities, workTaskPriorityLabels, workTaskStatuses, workTaskStatusLabels, workTaskStatusChartColors, workTaskPriorityChartColors } from '../components/works/workLabels';

const WorkKPIs = () => {
  const user = useAuth((state) => state.user);
  const { workId, unitId } = useParams();
  const parsedWorkId = Number(workId);
  const selectedUnitId = unitId ? Number(unitId) : user?.unit_id ?? undefined;
  const base = unitId ? `/admin/areas/${unitId}/works` : '/works';
  const { data: units = [] } = useUnits();
  const { data: works = [] } = useWorks(selectedUnitId);
  const { data, isLoading, isError } = useWorkKpis(parsedWorkId);
  const unit = units.find(({ id }) => id === selectedUnitId);
  const work = works.find(({ id }) => id === parsedWorkId);

  return (
    <div className="page">
      <div className="page-back">
        <LinkButton to={`${base}/${parsedWorkId}/board`} appearance="subtle" icon={<ArrowLeftRegular />}>Volver al tablero</LinkButton>
      </div>
      <PageHeading title="Indicadores de obra" description={[work?.title, unit?.name || user?.unit_name].filter(Boolean).join(' · ')} actions={
        <LinkButton to={base} icon={<BoardRegular />}>Obras</LinkButton>
      } />
      {isLoading && <Spinner label="Cargando indicadores de obra…" />}
      {!isLoading && (isError || !data) && <MessageBar intent="error"><MessageBarBody>No se pudieron cargar los indicadores.</MessageBarBody></MessageBar>}
      {data && !isError && (
        <div className="stack">
          <div className="metric-grid">
            <MetricCard label="Total de tareas" value={data.kpis.total_tasks} />
            <MetricCard label="Finalizadas" value={data.kpis.done_tasks} />
            <MetricCard label="Cumplimiento" value={`${data.kpis.completion_rate}%`} />
            <MetricCard label="Avance promedio" value={`${data.kpis.avg_progress}%`} />
            <MetricCard label="Documentos generales" value={data.kpis.documents_count} />
          </div>
          <div className="chart-grid">
            <DistributionChart title="Distribución por estado" kind="donut" values={workTaskStatuses.map((key) => ({
              label: workTaskStatusLabels[key], value: data.by_status[key] ?? 0, color: workTaskStatusChartColors[key],
            }))} />
            <DistributionChart title="Distribución por prioridad" values={workTaskPriorities.map((key) => ({
              label: workTaskPriorityLabels[key], value: data.by_priority[key] ?? 0, color: workTaskPriorityChartColors[key],
            }))} />
            <PercentGauge label="Cumplimiento" value={data.kpis.completion_rate} color="#0f6cbd" />
            <PercentGauge label="Avance promedio" value={data.kpis.avg_progress} color="#c19c00" />
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkKPIs;
