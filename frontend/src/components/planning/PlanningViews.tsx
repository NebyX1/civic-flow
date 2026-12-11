import { Badge, Button, Subtitle1, TableCell, TableRow } from '@fluentui/react-components';
import type { AlertKind, PlannedTask, PlanningArea, PlanningMetric, PlanningRef, PlanningResponse, PlanningSlot } from '../../types/planning';
import ResponsiveTable from '../common/ResponsiveTable';
import { workTaskStatusLabels } from '../works/workLabels';
import { formatPlanningDate, formatPlanningDay, formatPlanningMonth, formatRange, weekdayIndex } from './dates';

import { metricLabels } from './labels';
const taskAlertLabels: Record<AlertKind, string> = {
  overdue: 'Vencida', due_today: 'Vence hoy', due_soon: 'Próxima a vencer', review: 'Pendiente de revisión',
};

type OpenTask = (task: PlanningRef & { title: string }) => void;

export function PlanningCalendar({ slots, annual, monthGrid, today, onDate, onSeeDate, onOpen }: {
  slots: PlanningSlot[];
  annual: boolean;
  monthGrid: boolean;
  today: string;
  onDate: (day: string) => void;
  onSeeDate: (day: string) => void;
  onOpen: OpenTask;
}) {
  if (annual) return (
    <section aria-label="Meses del año" className="planning-months">
      {slots.map((slot) => (
        <Button key={slot.from} className="planning-month" onClick={() => onDate(slot.from)}>
          <span>{formatPlanningMonth(slot.from)}</span>
          <small>{slot.work} con trabajo · {slot.due} entregas</small>
        </Button>
      ))}
    </section>
  );

  const days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  return (
    <section aria-label="Calendario previsto" className="planning-calendar">
      {slots.length > 1 && days.map((day) => <span key={day} className="planning-calendar-label" aria-hidden="true">{day}</span>)}
      {monthGrid && Array.from({ length: weekdayIndex(slots[0].from) }, (_, index) => (
        <div key={index} className="planning-calendar-blank" aria-hidden="true" />
      ))}
      {slots.map((slot) => (
        <div className="planning-date" key={slot.from} data-today={slot.from === today || undefined}>
          <Button appearance="subtle" onClick={() => onDate(slot.from)}
            aria-label={formatPlanningDate(slot.from)} aria-current={slot.from === today ? 'date' : undefined}>
            {formatPlanningDay(slot.from)}
          </Button>
          {slot.examples.map((task) => (
            <Button key={task.source_type + ':' + task.id} appearance="subtle" size="small" onClick={() => onOpen(task)}>
              <span>{task.due ? 'Entrega · ' : ''}{task.title}</span>
            </Button>
          ))}
          {slot.total > slot.examples.length && (
            <Button appearance="subtle" size="small" onClick={() => onSeeDate(slot.from)}>Ver las {slot.total} actividades</Button>
          )}
        </div>
      ))}
    </section>
  );
}

export function DirectionSummary({ areas, results, onScope }: {
  areas: PlanningArea[];
  results: PlanningResponse['areas'];
  onScope: (id: number, metric?: PlanningMetric) => void;
}) {
  const metrics = ['own', 'collaboration', 'done', 'pending', 'overdue', 'blocked'] as const;
  return (
    <ResponsiveTable label="Resumen por dirección" headers={['Dirección y referente', 'En curso y próximas', ...metrics.map((key) => metricLabels[key])]}>
      {results.map((row) => {
        const area = areas.find(({ id }) => id === row.unit_id);
        if (!area) return null;
        return (
          <TableRow key={area.id}>
            <th className="planning-row-heading" scope="row">
              <Button appearance="subtle" onClick={() => onScope(area.id)}>{area.name}</Button>
              <div className="muted">{area.referents.join(', ') || 'Sin referente registrado'}</div>
            </th>
            <TableCell>{row.examples.length ? (
              <ul className="planning-summary-examples">{row.examples.map((example, index) => <li key={index}>{example}</li>)}</ul>
            ) : (row.own + row.collaboration ? 'Sin tareas en curso o próximas' : 'Sin tareas programadas')}</TableCell>
            {metrics.map((key) => (
              <TableCell key={key}>
                <Button size="small" appearance="subtle" aria-label={row[key] + ' ' + metricLabels[key] + ' en ' + area.name}
                  onClick={() => onScope(area.id, key)}>{row[key]}</Button>
              </TableCell>
            ))}
          </TableRow>
        );
      })}
    </ResponsiveTable>
  );
}

const responsible = (item: PlannedTask) => item.contribution
  ? item.contribution.assignee_name || 'Sin asignar'
  : item.assignee_name || item.responsible || 'Sin asignar';

function TaskRow({ item, onOpen }: { item: PlannedTask; onOpen: OpenTask }) {
  return (
    <TableRow>
      <th className="planning-row-heading" scope="row"><Button appearance="subtle" onClick={() => onOpen(item)}>{item.title}</Button></th>
      <TableCell>{responsible(item)}{!item.assignee_id && !item.contribution && item.responsible && <div className="muted">Texto libre</div>}</TableCell>
      <TableCell>{item.unit_name}</TableCell>
      <TableCell>{item.source_name ?? 'Colaboración'}</TableCell>
      <TableCell>{item.planned_start ? formatRange({ from: item.planned_start, to: item.planned_end ?? item.planned_start }) : 'Sin programar'}</TableCell>
      <TableCell>{item.due_date ? formatPlanningDate(item.due_date) : '—'}</TableCell>
      <TableCell>
        <span>{workTaskStatusLabels[item.status]}</span>
        {item.alert && <div><Badge appearance="tint" color={item.alert === 'overdue' ? 'danger' : 'warning'}>{taskAlertLabels[item.alert]}</Badge></div>}
        {item.archived && <div><Badge appearance="outline">Archivada</Badge></div>}
        {item.contribution && <div><Badge appearance="outline">{item.contribution.done ? 'Aporte realizado' : 'Aporte pendiente'}</Badge></div>}
      </TableCell>
    </TableRow>
  );
}

export function PlanningList({ items, group, onOpen }: { items: PlannedTask[]; group: boolean; onOpen: OpenTask }) {
  const groups = new Map<string, PlannedTask[]>();
  if (group) {
    for (const item of items) {
      const person = responsible(item);
      const key = item.contribution ? item.contribution.assignee_id : item.assignee_id;
      const label = key ? 'user:' + key : 'label:' + person;
      const rows = groups.get(label) ?? [];
      rows.push(item);
      groups.set(label, rows);
    }
  }
  const headers = ['Tarea', 'Responsable', 'Dirección', 'Origen', 'Período previsto', 'Vencimiento', 'Estado'];
  const rows = (tasks: PlannedTask[]) => tasks.map((item) => (
    <TaskRow key={item.source_type + ':' + item.id} item={item} onOpen={onOpen} />
  ));

  return group ? (
    <div className="stack">
      {[...groups].map(([key, tasks]) => (
        <section key={key} className="planning-team">
          <Subtitle1 as="h3">{responsible(tasks[0])}</Subtitle1>
          <ResponsiveTable label={'Tareas · ' + responsible(tasks[0])} headers={headers}>{rows(tasks)}</ResponsiveTable>
        </section>
      ))}
    </div>
  ) : <ResponsiveTable label="Tareas del período" headers={headers}>{rows(items)}</ResponsiveTable>;
}
