import { useState } from 'react';
import {
  Button, Caption1, Card, CardHeader, ColorSwatch, Input, MessageBar, MessageBarBody, Select,
  Spinner, Subtitle1, Subtitle2, SwatchPicker, Textarea,
} from '@fluentui/react-components';
import { AddRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useCreateUnit, useDeleteUnit, useUnits, useUpdateUnit } from '../../api/hooks/useUnits';
import { createUnitSchema, type CreateUnitSchema } from '../../schemas';
import useAuth from '../../store/useAuth';
import type { Unit } from '../../types';
import ConfirmDialog from '../common/ConfirmDialog';
import EmptyState from '../common/EmptyState';
import FormField from '../common/FormField';
import FormModal from '../common/FormModal';

const UNIT_COLOR_PALETTE = [
  '#2563eb', '#1d4ed8', '#0ea5e9', '#0284c7', '#06b6d4', '#0891b2',
  '#10b981', '#059669', '#22c55e', '#16a34a', '#84cc16', '#65a30d',
  '#f59e0b', '#d97706', '#f97316', '#ea580c', '#ef4444', '#dc2626',
  '#ec4899', '#db2777', '#d946ef', '#c026d3', '#8b5cf6', '#7c3aed',
  '#6366f1', '#4f46e5', '#14b8a6', '#0f766e', '#64748b', '#334155',
];
const UNIT_EMOJI_OPTIONS = [
  // Gobierno / administración
  '🏛️', '🏢', '🗳️', '📜', '⚖️', '🛡️', '👮', '🤝', '📣', '📋',
  '📑', '🗂️', '🗃️', '📊', '📈', '📉', '🔖', '🖊️', '🖋️', '✒️',
  // Tecnología / informática
  '💻', '🖥️', '🖨️', '⌨️', '🖱️', '🖧', '📡', '📱', '🔌', '🔋',
  '💾', '💿', '📀', '🛜', '🔐', '🔒', '🔓', '🧮', '📲', '🤖',
  // Obras / infraestructura
  '🏗️', '🧱', '🚧', '🛣️', '🛤️', '🌉', '🏚️', '🏠', '🏘️', '🏭',
  '⚙️', '🔧', '🔨', '🪛', '🔩', '🪝', '🧰', '📐', '📏', '🪜',
  // Transporte
  '🚌', '🚎', '🚑', '🚒', '🚓', '🚚', '🚲', '🛵', '🚦', '🅿️',
  // Medio ambiente
  '🌳', '🌱', '🌿', '🌾', '💧', '🚰', '♻️', '🌊', '🌤️', '🌻',
  // Energía / servicios
  '⚡', '💡', '🔦', '🕯️', '🔥', '🧯', '🚒', '🪣', '🧹', '🗑️',
  // Salud
  '🏥', '🩺', '💊', '🩹', '🧬', '🔬', '🩻', '🫀', '🧪', '🩸',
  // Educación / cultura
  '🏫', '📚', '📖', '✏️', '🎓', '🎭', '🎨', '🎼', '🏟️', '🎯',
  // Personas / social
  '👷', '🧑‍💼', '👩‍🔬', '🧑‍🏫', '🧑‍⚕️', '🧑‍🔧', '🧑‍💻', '🫂', '🧕', '🌍',
  // Deporte / recreación
  '⚽', '🏀', '🏐', '🏊', '🏕️', '🗺️', '🏖️', '🧳', '🎪', '🏆',
];

function UnitForm({ unit, onClose }: { unit: Unit | null; onClose: () => void }) {
  const create = useCreateUnit();
  const update = useUpdateUnit();
  const busy = create.isPending || update.isPending;
  const { control, register, setValue, handleSubmit, formState: { errors } } = useForm<z.input<typeof createUnitSchema>, unknown, CreateUnitSchema>({
    resolver: zodResolver(createUnitSchema),
    defaultValues: { name: unit?.name ?? '', description: unit?.description ?? '', color: unit?.color || '#6366f1', emoji: unit?.emoji || '🏛️' },
  });
  const color = useWatch({ control, name: 'color' });
  const emoji = useWatch({ control, name: 'emoji' });

  const submit = (data: CreateUnitSchema) => {
    if (unit) update.mutate({ id: unit.id, data }, { onSuccess: onClose });
    else create.mutate(data, { onSuccess: onClose });
  };

  return (
    <FormModal
      title={unit ? 'Editar unidad' : 'Nueva unidad'}
      onClose={onClose}
      onSubmit={handleSubmit(submit)}
      busy={busy}
      submitLabel={busy ? 'Guardando…' : unit ? 'Guardar cambios' : 'Crear unidad'}
    >
      <FormField label="Nombre" error={errors.name?.message} required><Input {...register('name')} defaultValue={unit?.name ?? ''} /></FormField>
      <FormField label="Descripción" error={errors.description?.message}>
        <Textarea {...register('description')} defaultValue={unit?.description ?? ''} rows={2} resize="vertical" />
      </FormField>
      <FormField label="Color hexadecimal" error={errors.color?.message}>
        <Input {...register('color')} value={color ?? ''} placeholder="#6366f1" />
      </FormField>
      <SwatchPicker
        aria-label="Colores de la unidad"
        className="color-swatches"
        size="small"
        selectedValue={color}
        onSelectionChange={(_, { selectedValue }) => setValue('color', selectedValue, { shouldDirty: true, shouldValidate: true })}
      >
        {UNIT_COLOR_PALETTE.map((value) => <ColorSwatch key={value} value={value} color={value} aria-label={value} />)}
      </SwatchPicker>
      <FormField label="Emoji del área" error={errors.emoji?.message} required><Input {...register('emoji')} value={emoji ?? ''} /></FormField>
      <FormField label="Elegir un emoji">
        <Select value={emoji} onChange={(_, { value }) => setValue('emoji', value, { shouldDirty: true, shouldValidate: true })}>
          {!UNIT_EMOJI_OPTIONS.includes(emoji ?? '') && <option value={emoji}>{emoji || 'Selecciona un emoji'}</option>}
          {[...new Set(UNIT_EMOJI_OPTIONS)].map((value) => <option key={value}>{value}</option>)}
        </Select>
      </FormField>
    </FormModal>
  );
}

export default function ManageUnits() {
  const canManage = useAuth((state) => state.user?.role === 'super_admin');
  const { data: units = [], isLoading, isError } = useUnits();
  const deleteUnit = useDeleteUnit();
  const [editor, setEditor] = useState<Unit | 'new' | null>(null);
  const [removing, setRemoving] = useState<Unit | null>(null);

  return (
    <div className="stack">
      <div className="section-heading">
        <Subtitle1 as="h2">Unidades</Subtitle1>
        {canManage && <Button appearance="primary" icon={<AddRegular />} onClick={() => setEditor('new')}>Nueva unidad</Button>}
      </div>
      {!canManage && <MessageBar intent="info"><MessageBarBody>Solo los superadministradores pueden gestionar las unidades.</MessageBarBody></MessageBar>}
      {isLoading && <Spinner label="Cargando unidades…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>No se pudieron cargar las unidades.</MessageBarBody></MessageBar>}
      {!isLoading && !isError && (units.length ? (
        <div className="card-grid">
          {units.map((unit) => (
            <Card appearance="outline" key={unit.id}>
              <CardHeader
                image={<span className="unit-emoji" aria-hidden="true">{unit.emoji || '🏛️'}</span>}
                header={<Subtitle2 as="h3">{unit.name}</Subtitle2>}
                description={<Caption1 className="muted">{unit.project_count} proyectos · {unit.user_count} usuarios</Caption1>}
                action={canManage ? <div className="actions">
                  <Button appearance="subtle" size="small" icon={<EditRegular />} aria-label={`Editar ${unit.name}`} onClick={() => setEditor(unit)} />
                  {unit.project_count === 0 && <Button appearance="subtle" size="small" icon={<DeleteRegular />} aria-label={`Eliminar ${unit.name}`} onClick={() => setRemoving(unit)} />}
                </div> : null}
              />
              {unit.description && <Caption1 className="muted">{unit.description}</Caption1>}
            </Card>
          ))}
        </div>
      ) : <EmptyState title="Todavía no hay unidades" />)}
      {editor && <UnitForm unit={editor === 'new' ? null : editor} onClose={() => setEditor(null)} />}
      {removing && (
        <ConfirmDialog
          title="Eliminar unidad"
          destructive
          action={deleteUnit.isPending ? 'Eliminando…' : 'Eliminar'}
          busy={deleteUnit.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() => deleteUnit.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
        >
          Se eliminará <strong>{removing.name}</strong>.
        </ConfirmDialog>
      )}
    </div>
  );
}
