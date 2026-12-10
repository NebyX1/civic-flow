import { useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Badge, Button, Caption1, Card, CardFooter, CardHeader, Input, MessageBar,
  MessageBarBody, ProgressBar, Select, Spinner, Subtitle1, Textarea, type BadgeProps,
} from '@fluentui/react-components';
import { AddRegular, ArrowLeftRegular, BoardRegular, ChartMultipleRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons';
import { useUnits } from '../api/hooks/useUnits';
import { useCreateWork, useDeleteWork, useUpdateWork, useWorks } from '../api/hooks/useWorks';
import useAuth from '../store/useAuth';
import type { CreateWorkInput, Work, WorkStatus } from '../types';
import { MetricCard } from '../components/common/Charts';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import FormField from '../components/common/FormField';
import FormModal from '../components/common/FormModal';
import LinkButton from '../components/common/LinkButton';
import PageHeading from '../components/common/PageHeading';
import { workStatusLabels } from '../components/works/workLabels';

const statusColors: Record<WorkStatus, BadgeProps['color']> = {
  planning: 'informative',
  in_progress: 'brand',
  paused: 'warning',
  completed: 'success',
  cancelled: 'danger',
};

const currencies = ['UYU', 'USD', 'EUR'];
const digitsOnly = (value: string) => value.replace(/\D/g, '');
const formatBudget = (value: string) => digitsOnly(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function WorkForm({ work, unitId, onClose }: { work: Work | null; unitId: number; onClose: () => void }) {
  const create = useCreateWork();
  const update = useUpdateWork();
  const [budget, setBudget] = useState(() => work?.budget == null ? '' : formatBudget(String(Math.trunc(work.budget))));
  const [currency, setCurrency] = useState('UYU');
  const [data, setData] = useState<CreateWorkInput>(() => ({
    title: work?.title ?? '',
    location: work?.location ?? '',
    status: work?.status ?? 'planning',
    description: work?.description ?? '',
    progress: work?.progress ?? 0,
    start_date: work?.start_date ?? '',
    end_date: work?.end_date ?? '',
  }));
  const [titleError, setTitleError] = useState<string>();
  const busy = create.isPending || update.isPending;

  const submit = () => {
    const title = data.title.trim();
    if (!title) {
      setTitleError('Ingresa el título de la obra');
      return;
    }

    const digits = digitsOnly(budget);
    const payload = {
      ...data,
      title,
      description: data.description?.trim() || undefined,
      location: data.location?.trim() || undefined,
      budget: digits ? Number(digits) : undefined,
      unit_id: unitId,
    };

    if (work) {
      update.mutate({ id: work.id, data: payload }, { onSuccess: onClose });
    } else {
      create.mutate(payload, { onSuccess: onClose });
    }
  };

  return (
    <FormModal
      title={work ? 'Editar obra' : 'Nueva obra'}
      submitLabel={busy ? 'Guardando…' : work ? 'Guardar cambios' : 'Crear obra'}
      busy={busy}
      onClose={onClose}
      onSubmit={(event) => { event.preventDefault(); submit(); }}
    >
      <FormField label="Título de obra" error={titleError} required>
        <Input value={data.title} onChange={(_, { value }) => { setTitleError(undefined); setData({ ...data, title: value }); }} />
      </FormField>
      <FormField label="Ubicación">
        <Input value={data.location} onChange={(_, { value }) => setData({ ...data, location: value })} />
      </FormField>
      <div className="form-grid">
        <FormField label="Estado">
          <Select value={data.status} onChange={(_, { value }) => setData({ ...data, status: value as WorkStatus })}>
            {Object.entries(workStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
        <FormField label="Avance (%)">
          <Input type="number" min={0} max={100} value={String(data.progress ?? 0)} onChange={(_, { value }) => setData({ ...data, progress: Number(value) })} />
        </FormField>
        <FormField label="Fecha de inicio">
          <Input type="date" value={data.start_date} onChange={(_, { value }) => setData({ ...data, start_date: value })} />
        </FormField>
        <FormField label="Fecha de fin">
          <Input type="date" value={data.end_date} onChange={(_, { value }) => setData({ ...data, end_date: value })} />
        </FormField>
        <FormField label="Presupuesto">
          <Input inputMode="numeric" value={budget} onChange={(_, { value }) => setBudget(formatBudget(value))} />
        </FormField>
        <FormField label="Moneda">
          <Select value={currency} onChange={(_, { value }) => setCurrency(value)}>
            {currencies.map((value) => <option key={value}>{value}</option>)}
          </Select>
        </FormField>
      </div>
      <FormField label="Descripción técnica general">
        <Textarea resize="vertical" rows={3} value={data.description} onChange={(_, { value }) => setData({ ...data, description: value })} />
      </FormField>
    </FormModal>
  );
}

export default function WorksBoard() {
  const user = useAuth((state) => state.user);
  const { unitId } = useParams();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const selectedUnitId = isAdmin ? Number(unitId) || undefined : user?.unit_id ?? undefined;
  const { data: units = [] } = useUnits();
  const unit = units.find(({ id }) => id === selectedUnitId);
  const { data: works = [], isLoading, isError } = useWorks(selectedUnitId);
  const [editor, setEditor] = useState<Work | 'new' | null>(null);
  const [removing, setRemoving] = useState<Work | null>(null);
  const deleteWork = useDeleteWork();

  if (!selectedUnitId) {
    return <div className="page"><EmptyState title="No hay un área seleccionada" description="Selecciona un área para gestionar sus obras." /></div>;
  }

  const base = isAdmin ? `/admin/areas/${selectedUnitId}` : '';
  const close = () => setEditor(null);

  return (
    <div className="page">
      <div className="page-back">
        <LinkButton to={base || '/area'} appearance="subtle" icon={<ArrowLeftRegular />}>Volver a proyectos</LinkButton>
      </div>
      <PageHeading title="Centro de obras" description={unit?.name || user?.unit_name} actions={
        <Button appearance="primary" icon={<AddRegular />} onClick={() => setEditor('new')}>Nueva obra</Button>
      } />
      <div className="stack">
        <div className="metric-grid">
          <MetricCard label="Obras totales" value={works.length} />
          <MetricCard label="En ejecución" value={works.filter(({ status }) => status === 'in_progress').length} />
          <MetricCard label="En planificación" value={works.filter(({ status }) => status === 'planning').length} />
          <MetricCard label="Completadas" value={works.filter(({ status }) => status === 'completed').length} />
        </div>
        {isLoading && <Spinner label="Cargando obras…" />}
        {isError && <MessageBar intent="error"><MessageBarBody>No se pudieron cargar las obras.</MessageBarBody></MessageBar>}
        {!isLoading && !isError && (works.length ? (
          <div className="card-grid">
            {works.map((work) => (
              <Card key={work.id} appearance="outline" className="project-card">
                <div><Badge color={statusColors[work.status]} appearance="tint">{workStatusLabels[work.status]}</Badge></div>
                <CardHeader
                  header={<Subtitle1 as="h2">{work.title}</Subtitle1>}
                  description={<Caption1 className="muted">{work.location || 'Sin ubicación'}</Caption1>}
                  action={<div className="actions">
                    <Button icon={<EditRegular />} appearance="subtle" aria-label={`Editar ${work.title}`} onClick={() => setEditor(work)} />
                    <Button icon={<DeleteRegular />} appearance="subtle" aria-label={`Eliminar ${work.title}`} onClick={() => setRemoving(work)} />
                  </div>}
                />
                <div className="progress-row">
                  <Caption1 className="muted">{work.progress}% de avance · {work.tasks_count} tareas</Caption1>
                  <ProgressBar value={work.progress} max={100} aria-label={`Avance de ${work.title}`} />
                </div>
                <CardFooter className="card-actions actions">
                  <LinkButton to={`${base}/works/${work.id}/board`} appearance="primary" icon={<BoardRegular />} size="small">Kanban</LinkButton>
                  <LinkButton to={`${base}/works/${work.id}/kpis`} icon={<ChartMultipleRegular />} size="small">KPIs</LinkButton>
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : <EmptyState title="Todavía no hay obras en esta área" />)}
      </div>
      {editor && <WorkForm work={editor === 'new' ? null : editor} unitId={selectedUnitId} onClose={close} />}
      {removing && (
        <ConfirmDialog
          title="Eliminar obra"
          action={deleteWork.isPending ? 'Eliminando…' : 'Eliminar'}
          destructive
          busy={deleteWork.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() => deleteWork.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
        >
          Se eliminará permanentemente <strong>{removing.title}</strong>.
        </ConfirmDialog>
      )}
    </div>
  );
}
