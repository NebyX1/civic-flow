import { useState } from 'react';
import { Button, Input, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from '@fluentui/react-components';
import { CalendarLtrRegular } from '@fluentui/react-icons';
import { useLocation } from 'react-router-dom';
import { usePlanningAction } from '../../api/hooks/usePlanning';
import type { DateFields, PlanningRef, SourceType } from '../../types/planning';
import FormField from '../common/FormField';
import FormModal from '../common/FormModal';
import LinkButton from '../common/LinkButton';
import { formatRange, periodRange, shiftDay, todayInMontevideo, validPlanningRange, type DateRange } from './dates';

export function ScheduleFields({ range, onChange, required = false }: {
  range: DateRange;
  onChange: (range: DateRange) => void;
  required?: boolean;
}) {
  return (
    <div className="form-grid">
      <FormField label="Trabajar desde" required={required}>
        <Input type="date" name="planned_start" value={range.from} required={required}
          onChange={(_, { value }) => onChange({ from: value, to: range.to >= value ? range.to : '' })} />
      </FormField>
      <FormField label="Trabajar hasta" hint="Opcional para un solo día.">
        <Input type="date" name="planned_end" value={range.to} min={range.from || undefined}
          onChange={(_, { value }) => onChange({ ...range, to: value })} />
      </FormField>
    </div>
  );
}

export function ScheduleDialog({ task, onClose }: {
  task: PlanningRef & DateFields & { title: string };
  onClose: () => void;
}) {
  const [range, setRange] = useState({ from: task.planned_start ?? todayInMontevideo(), to: task.planned_end ?? '' });
  const [error, setError] = useState<string>();
  const mutation = usePlanningAction();
  function save(from: string | null, to: string | null) {
    if (from && !validPlanningRange({ from, to: to || from })) {
      setError('Elegí fechas válidas en un intervalo de hasta 366 días.');
      return;
    }
    mutation.mutate({ action: 'update', task, payload: { planned_start: from, planned_end: to } }, { onSuccess: onClose });
  }
  return (
    <FormModal title={'Planificar · ' + task.title} busy={mutation.isPending} submitLabel="Guardar fechas"
      nativeValidation onClose={onClose} onSubmit={(event) => { event.preventDefault(); save(range.from, range.to || null); }}>
      <ScheduleFields range={range} required onChange={(value) => { setError(undefined); setRange(value); }} />
      {error && <p role="alert">{error}</p>}
      {task.planned_start && <div>
        <Button type="button" appearance="subtle" disabled={mutation.isPending} onClick={() => save(null, null)}>
          Quitar programación
        </Button>
      </div>}
    </FormModal>
  );
}

export function ScheduleMenu({ task, compact = false }: {
  task: PlanningRef & DateFields & { title: string };
  compact?: boolean;
}) {
  const [dialog, setDialog] = useState(false);
  const change = usePlanningAction();
  const today = todayInMontevideo();
  const day = (value: string) => ({ from: value, to: value });
  const shortcuts = [
    { label: 'Hoy', ...day(today) },
    { label: 'Mañana', ...day(shiftDay(today, 1)) },
    { label: 'Esta semana', ...periodRange('week', today) },
    { label: 'Próxima semana', ...periodRange('week', shiftDay(today, 7)) },
  ];
  return (
    <>
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <Button type="button" appearance={compact ? 'subtle' : 'secondary'} size={compact ? 'small' : 'medium'}
            aria-label={'Planificar ' + task.title} icon={<CalendarLtrRegular />} disabled={change.isPending}>
            {compact ? undefined : 'Planificar'}
          </Button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            {shortcuts.map(({ label, from, to }) => (
              <MenuItem key={label} secondaryContent={formatRange({ from, to })} onClick={() => {
                change.mutate({ action: 'update', task, payload: { planned_start: from, planned_end: to } });
              }}>{label}</MenuItem>
            ))}
            <MenuItem onClick={() => setDialog(true)}>Elegir fechas</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>
      {dialog && <ScheduleDialog task={task} onClose={() => setDialog(false)} />}
    </>
  );
}

export function BoardPlanningLink({ kind, id, unit }: { kind: SourceType; id: number; unit?: number }) {
  const { state } = useLocation();
  const previous = (state as { planningSearch?: string } | null)?.planningSearch;
  const params = new URLSearchParams({ source: kind + ':' + id });
  if (unit) params.set('unit_id', String(unit));
  const target = previous !== undefined ? '/planning' + previous : '/planning?' + params;
  return (
    <LinkButton to={target} icon={<CalendarLtrRegular />}>
      {previous !== undefined ? 'Volver a Planificación' : 'Planificación'}
    </LinkButton>
  );
}
