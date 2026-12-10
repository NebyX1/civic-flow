import { Input, Select, Textarea } from '@fluentui/react-components';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProjectSchema, type CreateProjectSchema } from '../../schemas';
import { useCreateProject } from '../../api/hooks/useProjects';
import { useUnits } from '../../api/hooks/useUnits';
import useAuth from '../../store/useAuth';
import FormField from '../common/FormField';
import FormModal from '../common/FormModal';

const CreateProjectModal = ({ onClose, initialUnitId }: { onClose: () => void; initialUnitId?: number }) => {
  const user = useAuth((state) => state.user);
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const { data: units = [] } = useUnits();
  const createProject = useCreateProject();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<CreateProjectSchema>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { unit_id: initialUnitId },
  });

  const onSubmit = (data: CreateProjectSchema) => {
    if (isAdmin && !data.unit_id) {
      setError('unit_id', { message: 'Selecciona un área' }, { shouldFocus: true });
      return;
    }
    const unit_id = isAdmin ? data.unit_id : user?.unit_id ?? undefined;
    createProject.mutate({ ...data, unit_id }, { onSuccess: onClose });
  };

  return (
    <FormModal
      title="Nuevo proyecto"
      onClose={onClose}
      onSubmit={handleSubmit(onSubmit)}
      busy={createProject.isPending}
      submitLabel={createProject.isPending ? 'Creando…' : 'Crear proyecto'}
    >
      <FormField label="Nombre del proyecto" required error={errors.name?.message}>
        <Input {...register('name')} />
      </FormField>
      <FormField label="Descripción" error={errors.description?.message}>
        <Textarea {...register('description')} rows={3} resize="vertical" />
      </FormField>
      {isAdmin && (
        <FormField label="Área" required error={errors.unit_id?.message}>
          <Select {...register('unit_id', { setValueAs: (value) => value ? Number(value) : undefined })} defaultValue={initialUnitId?.toString() ?? ''}>
            <option value="">Seleccionar área</option>
            {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </Select>
        </FormField>
      )}
    </FormModal>
  );
};

export default CreateProjectModal;
