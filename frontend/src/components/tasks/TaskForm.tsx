import { Input, Select, Textarea } from '@fluentui/react-components';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type DefaultValues } from 'react-hook-form';
import type { z } from 'zod';
import FormField from '../common/FormField';
import FormModal from '../common/FormModal';
import { createTaskSchema, type CreateTaskSchema } from '../../schemas';
import { PRIORITY_LABELS, STATUS_LABELS } from '../../types';

type TaskValues = z.input<typeof createTaskSchema>;

export default function TaskForm({ title, defaults, submitLabel, busy, canPlan, onSubmit, onClose }: {
  title: string;
  defaults: DefaultValues<TaskValues>;
  submitLabel: string;
  busy: boolean;
  canPlan?: boolean;
  onSubmit: (values: CreateTaskSchema) => void;
  onClose: () => void;
}) {
  const { register, handleSubmit, formState: { errors } } = useForm<TaskValues, unknown, CreateTaskSchema>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: defaults,
  });

  return (
    <FormModal title={title} submitLabel={submitLabel} busy={busy} onSubmit={handleSubmit(onSubmit)} onClose={onClose}>
      <FormField label="Título" required error={errors.title?.message}>
        <Input {...register('title')} defaultValue={defaults.title ?? ''} />
      </FormField>
      <FormField label="Descripción" error={errors.description?.message}>
        <Textarea {...register('description')} defaultValue={defaults.description ?? ''} rows={3} resize="vertical" />
      </FormField>
      <FormField label="Responsable" error={errors.responsible?.message}>
        <Input {...register('responsible')} defaultValue={defaults.responsible ?? ''} />
      </FormField>
      <div className="form-grid">
        <FormField label="Fecha de vencimiento" error={errors.due_date?.message}>
          <Input type="date" {...register('due_date')} defaultValue={defaults.due_date ?? ''} />
        </FormField>
        <FormField label="Prioridad" error={errors.priority?.message}>
          <Select {...register('priority')} defaultValue={defaults.priority}>
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
      </div>
      {canPlan && <details className="planning-options">
        <summary>Programar trabajo</summary>
        <div className="form-grid">
          <FormField label="Trabajar desde"><Input type="date" {...register('planned_start')} /></FormField>
          <FormField label="Trabajar hasta"><Input type="date" {...register('planned_end')} /></FormField>
        </div>
      </details>}
      <FormField label="Estado" error={errors.status?.message}>
        <Select {...register('status')} defaultValue={defaults.status}>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </FormField>
    </FormModal>
  );
}
