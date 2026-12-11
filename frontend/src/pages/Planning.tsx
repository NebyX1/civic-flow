import { useState } from 'react';
import { Button, Input, MessageBar, MessageBarBody, Select, Spinner, Subtitle1 } from '@fluentui/react-components';
import { AddRegular, ArrowLeftRegular, ArrowRightRegular } from '@fluentui/react-icons';
import { useLocation, useSearchParams } from 'react-router-dom';
import { apiErrorMessage, usePlanning, usePlanningContext } from '../api/hooks/usePlanning';
import useAuth from '../store/useAuth';
import type { AlertKind, PlanningBucket, PlanningMetric, PlanningRef } from '../types/planning';
import FormField from '../components/common/FormField';
import PageHeading from '../components/common/PageHeading';
import EmptyState from '../components/common/EmptyState';
import { NewPlannedTask, PlanExisting, PlannedTaskDialog } from '../components/planning/PlanningDialogs';
import { DirectionSummary, PlanningCalendar, PlanningList } from '../components/planning/PlanningViews';
import { alertLabels, metricLabels } from '../components/planning/labels';
import { adjacentRange, formatRange, periodRange, todayInMontevideo, validPlanningRange, type DateRange, type PeriodKind } from '../components/planning/dates';
import { workTaskStatusLabels } from '../components/works/workLabels';
import './Planning.css';

const periodLabels: Record<PeriodKind, string> = { today: 'Hoy', week: 'Semana', month: 'Mes', year: 'Año', custom: 'Personalizado' };
const viewLabels = { period: 'Período', unscheduled: 'Sin programar', previous: 'Pendientes anteriores', alerts: 'Alertas' };
type View = keyof typeof viewLabels;
type QueryPatch = Record<string, string | number | undefined>;
const keyIn = (value: string | null, options: object) => value !== null && Object.prototype.hasOwnProperty.call(options, value);

function CustomRange({ range, onApply }: { range: DateRange; onApply: (range: DateRange) => void }) {
  const [draft, setDraft] = useState(range);
  const [error, setError] = useState(false);
  return (
    <form className="planning-inline-form" onSubmit={(event) => {
      event.preventDefault();
      if (!validPlanningRange(draft)) {
        setError(true);
        return;
      }
      onApply(draft);
    }}>
      <FormField label="Desde" required>
        <Input name="from" type="date" value={draft.from} required onChange={(_, { value }) => { setDraft({ ...draft, from: value }); setError(false); }} />
      </FormField>
      <FormField label="Hasta" required>
        <Input name="to" type="date" min={draft.from} value={draft.to} required onChange={(_, { value }) => { setDraft({ ...draft, to: value }); setError(false); }} />
      </FormField>
      <Button type="submit">Aplicar fechas</Button>
      {error && <p role="alert">Elegí fechas válidas para un intervalo de hasta 366 días.</p>}
    </form>
  );
}

export default function Planning() {
  const user = useAuth((state) => state.user);
  const [search, setSearch] = useSearchParams();
  const location = useLocation();
  const today = todayInMontevideo();
  const contextQuery = usePlanningContext();
  const context = contextQuery.isError ? undefined : contextQuery.data;
  const [newDate, setNewDate] = useState<string>();
  const [existing, setExisting] = useState(false);
  const [selected, setSelected] = useState<PlanningRef & { title?: string }>();
  const mode = keyIn(search.get('mode'), periodLabels) ? search.get('mode') as PeriodKind : 'week';
  const from = search.get('from') ?? '';
  const to = search.get('to') ?? '';
  const explicit = { from, to };
  const range = validPlanningRange(explicit) ? explicit : periodRange(mode, today);
  const view = keyIn(search.get('bucket'), viewLabels) ? search.get('bucket') as View : 'period';
  const metric = keyIn(search.get('metric'), metricLabels) ? search.get('metric') as PlanningMetric : undefined;
  const source = search.get('source') || undefined;
  const assignee = search.get('assignee') || undefined;
  const status = keyIn(search.get('status'), workTaskStatusLabels) ? search.get('status') ?? undefined : undefined;
  const selectedArea = Number(search.get('unit_id')) || undefined;
  const areaId = selectedArea ?? (context?.global ? undefined : context?.unit_id ?? undefined);
  const origin = context?.origins.find(({ key }) => key === source);
  const originArea = areaId ?? origin?.unit_id;
  const manageable = origin?.active === false ? [] : context?.units.filter(({ can_manage, id }) => can_manage && (!originArea || id === originArea)) ?? [];
  const consolidated = context?.global && !areaId && search.get('layout') !== 'list';
  const offset = Number(search.get('offset')) || 0;
  const calendar = mode === 'year' ? 'months' : mode !== 'custom' ? 'days' : undefined;
  const params = {
    ...range, unit_id: areaId, source, assignee, status, bucket: view as PlanningBucket, metric,
    calendar: view === 'period' ? calendar as 'months' | 'days' | undefined : undefined, offset,
  };
  const resultsQuery = usePlanning(params, !!context);
  const data = resultsQuery.isError ? undefined : resultsQuery.data;

  function change(patch: QueryPatch) {
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      next.delete('offset');
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === '') next.delete(key);
        else next.set(key, String(value));
      }
      return next;
    });
  }
  function setPeriod(kind: PeriodKind, next: DateRange) {
    if (validPlanningRange(next)) change({ ...next, mode: kind, metric: undefined });
  }
  function movePeriod(direction: -1 | 1) {
    setPeriod(mode, adjacentRange(mode, range, direction));
  }
  function changeArea(unit?: number) {
    change({
      unit_id: unit, metric: undefined,
      source: unit && origin && origin.unit_id !== unit ? undefined : source, assignee: undefined,
      layout: undefined,
    });
  }
  function openDay(day: string) {
    if (mode === 'year') setPeriod('month', periodRange('month', day));
    else if (manageable.length) setNewDate(day);
    else seeDay(day);
  }
  function seeDay(day: string) {
    change({ ...periodRange('today', day), mode: 'today', layout: 'list', metric: undefined });
  }

  const returnParams = new URLSearchParams(location.search);
  returnParams.set('from', range.from);
  returnParams.set('to', range.to);
  returnParams.set('mode', mode);
  const newDay = range.from <= today && today <= range.to ? today : range.from;
  const scopeLabel = context?.global && !areaId ? 'Todas las áreas'
    : context?.units.find(({ id }) => id === areaId)?.name ?? 'Mi área';
  const origins = context?.origins.filter(({ unit_id, key }) => !areaId || areaId === unit_id || key === source) ?? [];
  const people = context?.people.filter(({ unit_id }) => !areaId || areaId === unit_id) ?? [];

  return (
    <div className="page page-wide planning-page">
      <PageHeading title="Planificación" description={scopeLabel} actions={manageable.length > 0 && <>
        <Button appearance="primary" icon={<AddRegular />} onClick={() => setNewDate(newDay)}>Nueva tarea</Button>
        <Button onClick={() => setExisting(true)}>Planificar existente</Button>
      </>} />
      {contextQuery.isPending && <Spinner label="Cargando áreas…" />}
      {contextQuery.isError && <MessageBar intent="error"><MessageBarBody>{apiErrorMessage(contextQuery.error)}</MessageBarBody></MessageBar>}
      {context && <>
        <section className="planning-period" aria-label="Elegir período">
          <div className="planning-actions">
            {(Object.entries(periodLabels) as [PeriodKind, string][]).map(([kind, label]) => (
              <Button key={kind} aria-pressed={mode === kind} appearance={mode === kind ? 'primary' : 'secondary'}
                onClick={() => setPeriod(kind, kind === 'custom' ? range : periodRange(kind, today))}>{label}</Button>
            ))}
          </div>
          <div className="planning-actions">
            <Button aria-label="Período anterior" icon={<ArrowLeftRegular />} onClick={() => movePeriod(-1)} />
            <strong aria-live="polite">{formatRange(range)}</strong>
            <Button aria-label="Período siguiente" icon={<ArrowRightRegular />} onClick={() => movePeriod(1)} />
            <Button appearance="subtle" onClick={() => setPeriod(mode === 'custom' ? 'week' : mode, periodRange(mode === 'custom' ? 'week' : mode, today))}>
              Volver al actual
            </Button>
          </div>
          {mode === 'custom' && <CustomRange key={range.from + range.to} range={range} onApply={(next) => setPeriod('custom', next)} />}
        </section>

        <search className="planning-filters" aria-label="Filtrar planificación">
          {context.global && (
            <FormField label="Dirección">
              <Select name="unit_id" value={areaId ?? ''} onChange={(_, { value }) => changeArea(Number(value) || undefined)}>
                <option value="">Todas las áreas</option>
                {context.units.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </Select>
            </FormField>
          )}
          <FormField label="Persona">
            <Select name="assignee" value={assignee ?? ''} onChange={(_, { value }) => change({ assignee: value, metric: undefined })}>
              <option value="">Todas</option>
              <option value="mine">Mis tareas</option>
              <option value="unassigned">Sin asignar</option>
              {people.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </FormField>
          <FormField label="Origen">
            <Select name="source" value={source ?? ''} onChange={(_, { value }) => change({ source: value, metric: undefined })}>
              <option value="">Todos</option>
              {origins.map(({ key, label, active }) => <option key={key} value={key}>{label}{active ? '' : ' (archivado)'}</option>)}
            </Select>
          </FormField>
          <FormField label="Estado">
            <Select name="status" value={status ?? ''} onChange={(_, { value }) => change({ status: value, metric: undefined })}>
              <option value="">Todos</option>
              {Object.entries(workTaskStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </Select>
          </FormField>
          <Button appearance={assignee === 'mine' ? 'primary' : 'secondary'} aria-pressed={assignee === 'mine'}
            onClick={() => change({ assignee: assignee === 'mine' ? undefined : 'mine', metric: undefined })}>Mis tareas</Button>
          {source && <Button appearance="subtle" onClick={() => change({ source: undefined, metric: undefined })}>Quitar origen</Button>}
        </search>

        <nav className="planning-actions" aria-label="Bandejas de planificación">
          {(Object.entries(viewLabels) as [View, string][]).map(([key, label]) => (
            <Button key={key} aria-pressed={view === key} appearance={view === key ? 'primary' : 'secondary'}
              onClick={() => change({ bucket: key, metric: undefined })}>{label}{data ? ' (' + data.counters[key] + ')' : ''}</Button>
          ))}
        </nav>
        {data && <div className="planning-actions" aria-label="Alertas de la dirección">
          {(Object.keys(alertLabels) as AlertKind[]).map((key) => (
            <Button key={key} appearance="subtle" onClick={() => change({ bucket: 'alerts', metric: key })}>
              {alertLabels[key]} · {data.alerts[key]}
            </Button>
          ))}
          {metric && <Button appearance="secondary" onClick={() => change({ metric: undefined })}>Quitar filtro · {metricLabels[metric]}</Button>}
        </div>}

        {resultsQuery.isPending && <Spinner label="Cargando planificación…" />}
        {resultsQuery.isError && <MessageBar intent="error"><MessageBarBody>{apiErrorMessage(resultsQuery.error)}</MessageBarBody></MessageBar>}
        {data && <>
          {consolidated && <section className="planning-results">
            <div className="planning-actions">
              <Subtitle1 as="h2">Resumen por dirección · {data.total} {data.total === 1 ? 'tarea' : 'tareas'}</Subtitle1>
              <Button onClick={() => change({ layout: 'list' })}>Ver listado institucional</Button>
            </div>
            <DirectionSummary areas={context.units} results={data.areas} onScope={(id, filter) => change({
              unit_id: id, metric: filter,
            })} />
          </section>}
          {!consolidated && context.global && !areaId && <div>
            <Button onClick={() => change({ layout: undefined })}>Ver resumen por dirección</Button>
          </div>}
          {data.slots.length > 0 && (!consolidated || mode === 'year') && <PlanningCalendar
            slots={data.slots} annual={mode === 'year'} monthGrid={mode === 'month'}
            today={data.today} onDate={openDay} onSeeDate={seeDay} onOpen={setSelected} />}
          {!consolidated && <section className="planning-results" aria-label={viewLabels[view]}>
            <Subtitle1 as="h2">{viewLabels[view]} · {data.total} {data.total === 1 ? 'tarea' : 'tareas'}</Subtitle1>
            {data.items.length > 0 ? <PlanningList items={data.items} group={Boolean(areaId)} onOpen={setSelected} />
              : <EmptyState title={view === 'period' ? 'Sin tareas programadas' : 'Sin tareas para estos filtros'} />}
            <div className="planning-actions">
              {offset > 0 && <Button onClick={() => change({ offset: Math.max(0, offset - data.page_size) })}>Anteriores</Button>}
              {offset + data.page_size < data.total && <Button onClick={() => change({ offset: offset + data.page_size })}>Siguientes</Button>}
            </div>
          </section>}
        </>}
      </>}
      {context && newDate && <NewPlannedTask context={context} defaultUnit={originArea} source={source} defaultDay={newDate}
        onClose={() => setNewDate(undefined)} onCreated={(task) => { setNewDate(undefined); setSelected(task); }} />}
      {context && existing && <PlanExisting context={context} params={params} onClose={() => setExisting(false)} />}
      {context && user && selected && <PlannedTaskDialog task={selected} title={selected.title}
        context={context} user={user} search={'?' + returnParams} onClose={() => setSelected(undefined)} />}
    </div>
  );
}
