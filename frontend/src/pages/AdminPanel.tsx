import { useId, useState, type FormEvent } from 'react';
import {
  Badge, Button, Caption1, Card, Input, MessageBar, MessageBarBody, Select, Spinner, Subtitle1,
  Tab, TabList, TableCell, TableRow,
} from '@fluentui/react-components';
import { ResponsiveContainer, VerticalStackedBarChart } from '@fluentui/react-charts';
import {
  ArrowClockwiseRegular, ArrowDownloadRegular, ChartMultipleRegular, GridRegular,
  PeopleRegular, DocumentBulletListRegular,
} from '@fluentui/react-icons';
import { useDashboardFiltered, useActivityLogs, useExportProjects, useExportTasks } from '../api/hooks/useAdmin';
import { useUnits } from '../api/hooks/useUnits';
import { toast } from '../api/notifications';
import useAuth from '../store/useAuth';
import { STATUS_COLORS, STATUS_LABELS, PRIORITY_COLORS, PRIORITY_LABELS, type TaskStatus, type TaskPriority } from '../types';
import ManageUsers from '../components/admin/ManageUsers';
import ManageUnits from '../components/admin/ManageUnits';
import { ChartCard, DistributionChart, MetricCard } from '../components/common/Charts';
import EmptyState from '../components/common/EmptyState';
import FormField from '../components/common/FormField';
import PageHeading from '../components/common/PageHeading';
import ResponsiveTable from '../components/common/ResponsiveTable';

const tabs = [
  { id: 'overview', label: 'Panel', icon: ChartMultipleRegular },
  { id: 'users', label: 'Usuarios', icon: PeopleRegular },
  { id: 'units', label: 'Unidades', icon: GridRegular },
  { id: 'logs', label: 'Auditoría', icon: DocumentBulletListRegular },
  { id: 'exports', label: 'Exportar', icon: ArrowDownloadRegular },
] as const;

type TabId = typeof tabs[number]['id'];
const auditDate = new Intl.DateTimeFormat('es-UY', { dateStyle: 'short', timeStyle: 'short' });

const formatAuditDate = (value?: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.valueOf()) ? auditDate.format(date) : '—';
};

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <MessageBar intent="error">
      <MessageBarBody>
        <div className="actions">{message}<Button size="small" icon={<ArrowClockwiseRegular />} onClick={retry}>Reintentar</Button></div>
      </MessageBarBody>
    </MessageBar>
  );
}

function OverviewTab() {
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const { data: units = [] } = useUnits();
  const { data, isLoading, isError, refetch } = useDashboardFiltered(selectedUnitId ? { unit_id: Number(selectedUnitId) } : undefined);

  return (
    <div className="stack">
      <div className="section-heading">
        <Subtitle1 as="h2">Resumen del panel</Subtitle1>
        <FormField label="Filtrar tareas por área">
          <Select value={selectedUnitId} onChange={(_, { value }) => setSelectedUnitId(value)}>
            <option value="">Todas las áreas</option>
            {units.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
        </FormField>
      </div>
      {isLoading && <Spinner label="Cargando el resumen…" />}
      {isError && <LoadError message="No se pudo cargar el panel." retry={() => { void refetch(); }} />}
      {data && !isError && (
        <>
          <div className="metric-grid">
            <MetricCard label="Usuarios" value={data.stats.total_users} />
            <MetricCard label="Unidades" value={data.stats.total_units} />
            <MetricCard label="Proyectos activos" value={data.stats.total_projects} />
            <MetricCard label="Tareas totales" value={data.stats.total_tasks} />
          </div>
          <div className="chart-grid">
            <DistributionChart title="Tareas por estado" kind="donut" values={(Object.keys(STATUS_LABELS) as TaskStatus[]).map((key) => ({
              label: STATUS_LABELS[key], value: data.stats.tasks_by_status[key] ?? 0, color: STATUS_COLORS[key],
            }))} />
            <DistributionChart title="Tareas por prioridad" values={(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((key) => ({
              label: PRIORITY_LABELS[key], value: data.stats.tasks_by_priority[key] ?? 0, color: PRIORITY_COLORS[key],
            }))} />
            {data.units.length > 0 && (
              <ChartCard title="Proyectos por unidad">
                <figure>
                  <figcaption className="visually-hidden">{data.units.map((unit) => `${unit.name}: ${unit.active_projects} activos, ${unit.archived_projects} archivados`).join(' · ')}</figcaption>
                  <ResponsiveContainer height={270}>
                    <VerticalStackedBarChart
                      culture="es-UY"
                      chartTitle="Proyectos por unidad"
                      data={data.units.map((unit) => ({
                        xAxisPoint: unit.name,
                        chartData: [
                          { legend: 'Activos', data: unit.active_projects, color: '#0f6cbd' },
                          { legend: 'Archivados', data: unit.archived_projects, color: '#64748b' },
                        ],
                      }))}
                    />
                  </ResponsiveContainer>
                </figure>
              </ChartCard>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function LogsTab() {
  const canRead = useAuth((state) => state.user?.role === 'super_admin');
  return canRead
    ? <LogsContent />
    : <EmptyState title="Auditoría reservada a superadministradores" />;
}

function LogsContent() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useActivityLogs({ page, per_page: 20 });

  if (isLoading) return <Spinner label="Cargando auditoría…" />;
  if (isError) return <LoadError message="No se pudo cargar la auditoría." retry={() => { void refetch(); }} />;
  if (!data?.logs.length) return <EmptyState title="Sin registros de auditoría" />;

  return (
    <div className="stack">
      <ResponsiveTable label="Registros de auditoría" headers={['Fecha', 'Usuario', 'Acción', 'Entidad', 'IP']}>
        {data.logs.map((log) => (
          <TableRow key={log.id}>
            <TableCell>{formatAuditDate(log.created_at ?? log.timestamp)}</TableCell>
            <TableCell>{log.user_name}</TableCell>
            <TableCell><Badge appearance="tint" color="brand">{log.action}</Badge></TableCell>
            <TableCell>{log.entity_type || '—'} {log.entity_id ? `#${log.entity_id}` : ''}</TableCell>
            <TableCell>{log.ip_address || '—'}</TableCell>
          </TableRow>
        ))}
      </ResponsiveTable>
      <div className="section-heading">
        <Caption1>Página {data.pagination.page} de {data.pagination.pages} · {data.pagination.total} registros</Caption1>
        <div className="actions">
          <Button onClick={() => setPage(page - 1)} disabled={page <= 1}>Anterior</Button>
          <Button onClick={() => setPage(page + 1)} disabled={page >= data.pagination.pages}>Siguiente</Button>
        </div>
      </div>
    </div>
  );
}

function ExportsTab() {
  const { data: units = [] } = useUnits();
  const { exportProjects } = useExportProjects();
  const { exportTasks } = useExportTasks();
  const [exporting, setExporting] = useState<'projects' | 'tasks' | null>(null);

  const send = async (event: FormEvent<HTMLFormElement>, type: 'projects' | 'tasks') => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) || '') || undefined;
    const datesAndUnit = { unit_id: Number(value('unit_id')) || undefined, date_from: value('date_from'), date_to: value('date_to') };
    setExporting(type);
    try {
      if (type === 'projects') await exportProjects({ ...datesAndUnit, archived: value('archived') });
      else await exportTasks({ ...datesAndUnit, status: value('status'), priority: value('priority') });
    } catch {
      toast.error('No se pudo exportar el archivo.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="stack">
      {(['projects', 'tasks'] as const).map((type) => (
        <Card appearance="outline" key={type}>
          <Subtitle1 as="h2">{type === 'projects' ? 'Exportar proyectos' : 'Exportar tareas'}</Subtitle1>
          <form className="form-stack" onSubmit={(event) => { void send(event, type); }}>
            <div className="form-grid">
              <FormField label="Unidad">
                <Select name="unit_id">
                  <option value="">Todas</option>
                  {units.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </Select>
              </FormField>
              {type === 'projects' ? (
                <FormField label="Estado">
                  <Select name="archived">
                    <option value="">Todos</option>
                    <option value="false">Activos</option>
                    <option value="true">Archivados</option>
                  </Select>
                </FormField>
              ) : (
                <>
                  <FormField label="Estado">
                    <Select name="status">
                      <option value="">Todos</option>
                      {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </Select>
                  </FormField>
                  <FormField label="Prioridad">
                    <Select name="priority">
                      <option value="">Todas</option>
                      {Object.entries(PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </Select>
                  </FormField>
                </>
              )}
              <FormField label="Desde"><Input name="date_from" type="date" /></FormField>
              <FormField label="Hasta"><Input name="date_to" type="date" /></FormField>
            </div>
            <div>
              <Button type="submit" appearance="primary" icon={<ArrowDownloadRegular />} disabled={exporting !== null}>
                {exporting === type ? 'Exportando…' : type === 'projects' ? 'Descargar CSV de proyectos' : 'Descargar CSV de tareas'}
              </Button>
            </div>
          </form>
        </Card>
      ))}
    </div>
  );
}

export default function AdminPanel() {
  const [tab, setTab] = useState<TabId>('overview');
  const user = useAuth((state) => state.user);
  const id = useId();
  const panelId = `${id}-panel`;

  return (
    <div className="page">
      <PageHeading title="Panel de administración" description={user?.role === 'super_admin' ? 'Superadministrador' : 'Administrador'} />
      <div className="stack">
        <TabList aria-label="Administración" className="admin-tabs" selectedValue={tab} onTabSelect={(_, { value }) => setTab(value as TabId)}>
          {tabs.map(({ id: tabId, label, icon: Icon }) => (
            <Tab key={tabId} id={`${id}-${tabId}`} aria-controls={panelId} value={tabId} icon={<Icon />}>{label}</Tab>
          ))}
        </TabList>
        <section id={panelId} role="tabpanel" aria-labelledby={`${id}-${tab}`}>
          {tab === 'overview' && <OverviewTab />}
          {tab === 'users' && <ManageUsers />}
          {tab === 'units' && <ManageUnits />}
          {tab === 'logs' && <LogsTab />}
          {tab === 'exports' && <ExportsTab />}
        </section>
      </div>
    </div>
  );
}
