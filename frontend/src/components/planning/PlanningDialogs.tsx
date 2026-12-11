import { useState, type FormEvent } from 'react';
import { Badge, Button, Input, Select, Spinner, Subtitle2, Textarea } from '@fluentui/react-components';
import { apiErrorMessage, usePlannedTask, usePlanning, usePlanningAction } from '../../api/hooks/usePlanning';
import type {
  Contribution, PlannedTask, PlanningContext, PlanningCreate, PlanningParams, PlanningPerson, PlanningRef,
  SourceType,
} from '../../types/planning';
import type { User } from '../../types';
import FormField from '../common/FormField';
import FormModal from '../common/FormModal';
import LinkButton from '../common/LinkButton';
import Modal from '../common/Modal';
import { workTaskStatusLabels } from '../works/workLabels';
import { formatPlanningDate, formatRange, validPlanningRange } from './dates';
import { ScheduleDialog, ScheduleFields, ScheduleMenu } from './ScheduleTask';

export function PersonSelect({ people, value, onChange, label = 'Responsable' }: {
  people: PlanningPerson[];
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <FormField label={label}>
      <Select name="assignee_id" value={value} onChange={(_, data) => onChange(data.value)}>
        <option value="">Sin asignar</option>
        {people.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </Select>
    </FormField>
  );
}

export function NewPlannedTask({ context, defaultUnit, defaultDay, source, onClose, onCreated }: {
  context: PlanningContext;
  defaultUnit?: number;
  defaultDay: string;
  source?: string;
  onClose: () => void;
  onCreated: (task: PlanningRef) => void;
}) {
  const sourceOrigin = context.origins.find(({ key, active }) => key === source && active);
  const units = context.units.filter((unit) => unit.can_manage);
  const initialUnit = defaultUnit ?? sourceOrigin?.unit_id ?? (units.length === 1 ? units[0].id : undefined);
  const [unit, setUnit] = useState(initialUnit ? String(initialUnit) : '');
  const [origin, setOrigin] = useState(sourceOrigin && !sourceOrigin.operational && sourceOrigin.unit_id === initialUnit ? sourceOrigin.key : '');
  const [title, setTitle] = useState('');
  const [person, setPerson] = useState('');
  const [details, setDetails] = useState({ description: '', due: '' });
  const [range, setRange] = useState({ from: defaultDay, to: '' });
  const [error, setError] = useState<string>();
  const [key] = useState(() => crypto.randomUUID());
  const action = usePlanningAction();
  const people = context.people.filter(({ unit_id }) => unit_id === Number(unit));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.isPending) return;
    if (!title.trim() || !unit || !validPlanningRange({ from: range.from, to: range.to || range.from })) {
      setError('Ingresá un título, un área y fechas válidas.');
      return;
    }
    const [kind, sourceId] = origin.split(':');
    const payload: PlanningCreate = {
      title: title.trim(), unit_id: Number(unit),
      planned_start: range.from, planned_end: range.to || null,
      ...(person ? { assignee_id: Number(person) } : {}),
      ...(origin ? { source_type: kind as SourceType, source_id: Number(sourceId) } : {}),
      ...(details.description ? { description: details.description } : {}),
      ...(details.due ? { due_date: details.due } : {}),
    };
    action.mutate({ action: 'create', payload, key }, { onSuccess: onCreated });
  }

  return (
    <FormModal title="Nueva tarea" nativeValidation busy={action.isPending} submitLabel="Crear tarea" onSubmit={submit} onClose={onClose}>
      <FormField label="Título" required>
        <Input name="title" value={title} required maxLength={origin.startsWith('work:') ? 220 : 200}
          onChange={(_, { value }) => { setError(undefined); setTitle(value); }} />
      </FormField>
      {units.length !== 1 && (
        <FormField label="Dirección" required>
          <Select name="unit_id" value={unit} required onChange={(_, { value }) => {
            setUnit(value);
            setOrigin('');
            setPerson('');
          }}>
            <option value="" disabled>Elegí un área</option>
            {units.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
        </FormField>
      )}
      <ScheduleFields range={range} required onChange={(value) => { setError(undefined); setRange(value); }} />
      {sourceOrigin && origin && <div>Origen · {sourceOrigin.key === origin ? sourceOrigin.label : context.origins.find(({ key: item }) => item === origin)?.label}</div>}
      <details className="planning-options">
        <summary>Origen, responsable y más detalles</summary>
        <div className="form-stack">
          <FormField label="Proyecto u obra">
            <Select name="source" value={origin} onChange={(_, { value }) => setOrigin(value)} disabled={!unit}>
              <option value="">Tablero operativo del área</option>
              {context.origins.filter((item) => item.unit_id === Number(unit) && item.active && !item.operational).map((item) => (
                <option key={item.key} value={item.key}>{item.label}</option>
              ))}
            </Select>
          </FormField>
          <PersonSelect people={people} value={person} onChange={setPerson} />
          <FormField label="Vencimiento">
            <Input type="date" name="due_date" value={details.due} onChange={(_, { value }) => setDetails({ ...details, due: value })} />
          </FormField>
          <FormField label="Descripción">
            <Textarea name="description" value={details.description} rows={3} resize="vertical"
              onChange={(_, { value }) => setDetails({ ...details, description: value })} />
          </FormField>
        </div>
      </details>
      {(error || action.error) && <p role="alert">{error ?? apiErrorMessage(action.error)}</p>}
    </FormModal>
  );
}

export function PlanExisting({ params, context, onClose }: {
  params: PlanningParams;
  context: PlanningContext;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [source, setSource] = useState(params.source ?? '');
  const [search, setSearch] = useState({ q: '', source: params.source });
  const [offset, setOffset] = useState(0);
  const [task, setTask] = useState<PlannedTask>();
  const query = usePlanning({ from: params.from, to: params.to, unit_id: params.unit_id, ...search, bucket: 'existing', offset });

  if (task) return <ScheduleDialog task={task} onClose={onClose} />;
  return (
    <Modal title="Planificar existente" onClose={onClose} actions={<Button onClick={onClose}>Cerrar</Button>}>
      <search>
        <form className="form-stack" onSubmit={(event) => {
          event.preventDefault();
          setOffset(0);
          setSearch({ q, source: source || undefined });
        }}>
          <FormField label="Buscar por título u origen">
            <Input name="q" type="search" maxLength={120} value={q} onChange={(_, { value }) => setQ(value)} />
          </FormField>
          <FormField label="Origen">
            <Select name="source" value={source} onChange={(_, { value }) => setSource(value)}>
              <option value="">Todos los orígenes</option>
              {context.origins.filter((item) => item.active && (!params.unit_id || params.unit_id === item.unit_id)
                && context.units.some((unit) => unit.id === item.unit_id && unit.can_manage)).map(({ key, label, unit_id }) => (
                <option key={key} value={key}>{label} · {context.units.find((unit) => unit.id === unit_id)?.name}</option>
              ))}
            </Select>
          </FormField>
          <div><Button type="submit">Buscar</Button></div>
        </form>
      </search>
      {query.isPending && <Spinner size="small" label="Buscando tareas…" />}
      {query.isError && <p role="alert">{apiErrorMessage(query.error)}</p>}
      {query.data && (
        <>
          <p role="status">{query.data.total} tareas encontradas</p>
          <ul className="planning-search-results">
            {query.data.items.map((item) => (
              <li key={item.source_type + ':' + item.id}>
                <Button appearance="subtle" onClick={() => setTask(item)}>{item.title}</Button>
                <span className="muted">{item.source_name} · {item.unit_name}</span>
              </li>
            ))}
          </ul>
          <div className="planning-actions">
            {offset > 0 && <Button onClick={() => setOffset(Math.max(0, offset - query.data.page_size))}>Anteriores</Button>}
            {offset + query.data.page_size < query.data.total && <Button onClick={() => setOffset(offset + query.data.page_size)}>Siguientes</Button>}
          </div>
        </>
      )}
    </Modal>
  );
}

function ContributionEditor({ item, task, people, canRemove }: {
  item: Contribution;
  task: PlanningRef;
  people: PlanningPerson[];
  canRemove: boolean;
}) {
  const action = usePlanningAction();
  const [person, setPerson] = useState(item.assignee_id ? String(item.assignee_id) : '');
  return (
    <div className="planning-contribution">
      <Subtitle2 as="h4">{item.unit_name}</Subtitle2>
      <Badge appearance="tint" color={item.done ? 'success' : 'informative'}>{item.done ? 'Aporte realizado' : 'Aporte pendiente'}</Badge>
      {item.note && <p>{item.note}</p>}
      {item.can_assign ? (
        <form className="planning-inline-form" onSubmit={(event) => {
          event.preventDefault();
          action.mutate({ action: 'contribute', task, unit: item.unit_id, payload: { assignee_id: person ? Number(person) : null } });
        }}>
          <PersonSelect label="Integrante del área" people={people} value={person} onChange={setPerson} />
          <Button type="submit" disabled={action.isPending}>Asignar aporte</Button>
        </form>
      ) : item.assignee_name && <div>Responsable del aporte · {item.assignee_name}</div>}
      <div className="planning-actions">
        {item.can_update && (
          <Button disabled={action.isPending} onClick={() => action.mutate({
            action: 'contribute', task, unit: item.unit_id, payload: { done: !item.done },
          })}>{item.done ? 'Reabrir aporte' : 'Marcar aporte realizado'}</Button>
        )}
        {canRemove && (
          <Button appearance="subtle" disabled={action.isPending} onClick={() => action.mutate({
            action: 'unshare', task, unit: item.unit_id,
          })}>Retirar colaboración</Button>
        )}
      </div>
    </div>
  );
}

function ShareTaskForm({ task, context }: { task: PlannedTask; context: PlanningContext }) {
  const [unit, setUnit] = useState('');
  const [note, setNote] = useState('');
  const action = usePlanningAction();
  const options = context.shareable_units.filter(({ id }) => id !== task.unit_id && !task.collaborations.some((item) => item.unit_id === id));
  if (!options.length) return null;
  return (
    <details className="planning-options">
      <summary>Sumar área</summary>
      <form className="form-stack" onSubmit={(event) => {
        event.preventDefault();
        if (!unit || action.isPending) return;
        action.mutate({ action: 'share', task, unit: Number(unit), note }, {
          onSuccess: () => { setUnit(''); setNote(''); },
        });
      }}>
        <FormField label="Área colaboradora" required>
          <Select name="collaboration_unit" required value={unit} onChange={(_, { value }) => setUnit(value)}>
            <option value="" disabled>Elegí un área</option>
            {options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
        </FormField>
        <FormField label="Aporte esperado">
          <Textarea name="note" maxLength={500} rows={2} resize="vertical" value={note} onChange={(_, { value }) => setNote(value)} />
        </FormField>
        <div><Button type="submit" appearance="primary" disabled={action.isPending}>Compartir tarea</Button></div>
      </form>
    </details>
  );
}

function TaskDetails({ item, context }: { item: PlannedTask; context: PlanningContext }) {
  const [person, setPerson] = useState(item.assignee_id ? String(item.assignee_id) : '');
  const action = usePlanningAction();
  return (
    <div className="form-stack">
      <div className="planning-actions">
        <Badge appearance="tint">{workTaskStatusLabels[item.status]}</Badge>
        {item.archived && <Badge appearance="outline">Proyecto archivado</Badge>}
        {item.restricted && <Badge appearance="outline">Colaboración</Badge>}
      </div>
      <dl className="planning-facts">
        <dt>Dirección</dt><dd>{item.unit_name}</dd>
        {item.source_name && <><dt>Origen</dt><dd>{item.source_name}</dd></>}
        <dt>Programación</dt><dd>{item.planned_start ? formatRange({ from: item.planned_start, to: item.planned_end ?? item.planned_start }) : 'Sin programar'}</dd>
        <dt>Vencimiento</dt><dd>{item.due_date ? formatPlanningDate(item.due_date) : 'Sin vencimiento'}</dd>
        {!item.restricted && <><dt>Responsable</dt><dd>{item.assignee_name ?? item.responsible ?? 'Sin asignar'}</dd></>}
      </dl>
      {item.description && <p className="planning-description">{item.description}</p>}
      {item.can_edit && <>
        <div className="planning-actions">
          <ScheduleMenu task={item} />
          {item.status !== 'done' && (
            <Button disabled={action.isPending} onClick={() => action.mutate({
              action: 'update', task: item, payload: { status: 'done' },
            })}>Marcar terminada</Button>
          )}
        </div>
        <form className="planning-inline-form" onSubmit={(event) => {
          event.preventDefault();
          action.mutate({ action: 'update', task: item, payload: { assignee_id: person ? Number(person) : null } });
        }}>
          <PersonSelect people={context.people.filter(({ unit_id }) => unit_id === item.unit_id)} value={person} onChange={setPerson} />
          <Button type="submit" disabled={action.isPending}>Guardar responsable</Button>
        </form>
      </>}
      {item.collaborations.length > 0 && (
        <section className="stack" aria-label="Colaboraciones">
          <Subtitle2 as="h3">Colaboraciones</Subtitle2>
          {item.collaborations.map((contribution) => <ContributionEditor
            key={contribution.unit_id} task={item} item={contribution} canRemove={item.can_share}
            people={context.people.filter(({ unit_id }) => unit_id === contribution.unit_id)} />)}
        </section>
      )}
      {item.can_share && <ShareTaskForm task={item} context={context} />}
    </div>
  );
}

export function PlannedTaskDialog({ task, context, user, title, search, onClose }: {
  task: PlanningRef;
  context: PlanningContext;
  user: User;
  title?: string;
  search: string;
  onClose: () => void;
}) {
  const query = usePlannedTask(task);
  const item = query.isError ? undefined : query.data;
  let board: string | undefined;
  if (item?.can_open) {
    if (item.source_type === 'project') board = (item.archived ? '/archivedboard/' : '/board/') + item.source_id;
    else if (user.role !== 'user') board = '/admin/areas/' + item.unit_id + '/works/' + item.source_id + '/board';
    else board = '/works/' + item.source_id + '/board';
    board += '?task=' + item.id;
  }
  return (
    <Modal title={item?.title ?? title ?? 'Tarea'} onClose={onClose} actions={<>
      <Button onClick={onClose}>Cerrar</Button>
      {board && <LinkButton to={board} state={{ planningSearch: search }} appearance="primary">Abrir en Kanban</LinkButton>}
    </>}>
      {query.isPending && <Spinner label="Cargando tarea…" />}
      {query.isError && <p role="alert">{apiErrorMessage(query.error)}</p>}
      {item && <TaskDetails item={item} context={context} />}
    </Modal>
  );
}
