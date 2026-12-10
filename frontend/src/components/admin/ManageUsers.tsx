import { useState } from 'react';
import {
  Badge, Button, Input, MessageBar, MessageBarBody, Select, Spinner, Subtitle1, TableCell, TableRow,
} from '@fluentui/react-components';
import { AddRegular, DeleteRegular, KeyRegular } from '@fluentui/react-icons';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useUnits } from '../../api/hooks/useUnits';
import { useCreateUser, useDeactivateUser, useResetUserPassword, useUsers } from '../../api/hooks/useUsers';
import { createUserSchema, type CreateUserSchema } from '../../schemas';
import useAuth from '../../store/useAuth';
import type { User, UserRole } from '../../types';
import ConfirmDialog from '../common/ConfirmDialog';
import EmptyState from '../common/EmptyState';
import FormField from '../common/FormField';
import FormModal from '../common/FormModal';
import Modal from '../common/Modal';
import ResponsiveTable from '../common/ResponsiveTable';

const roles: Record<UserRole, string> = { user: 'Usuario', admin: 'Administrador', super_admin: 'Superadministrador' };

function UserForm({ onClose, canCreateSuper }: { onClose: () => void; canCreateSuper: boolean }) {
  const { data: units = [] } = useUnits();
  const create = useCreateUser();
  const { control, register, handleSubmit, setError, formState: { errors } } = useForm<CreateUserSchema>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { role: 'user' },
  });
  const needsUnit = useWatch({ control, name: 'role' }) === 'user';

  const submit = (data: CreateUserSchema) => {
    if (data.role === 'user' && !data.unit_id) {
      setError('unit_id', { message: 'Selecciona una unidad para este usuario' }, { shouldFocus: true });
      return;
    }
    create.mutate(data, { onSuccess: onClose });
  };

  return (
    <FormModal
      title="Crear usuario"
      onClose={onClose}
      onSubmit={handleSubmit(submit)}
      busy={create.isPending}
      submitLabel={create.isPending ? 'Creando…' : 'Crear usuario'}
    >
      <FormField label="Nombre" error={errors.name?.message} required><Input {...register('name')} /></FormField>
      <FormField label="Correo electrónico" error={errors.email?.message} required><Input type="email" {...register('email')} /></FormField>
      <FormField label="Contraseña temporal" error={errors.password?.message} required>
        <Input type="password" autoComplete="new-password" {...register('password')} />
      </FormField>
      <FormField label="Rol" error={errors.role?.message}>
        <Select {...register('role')}>
          <option value="user">{roles.user}</option>
          {canCreateSuper && <option value="admin">{roles.admin}</option>}
          {canCreateSuper && <option value="super_admin">{roles.super_admin}</option>}
        </Select>
      </FormField>
      <FormField label="Unidad" required={needsUnit} error={errors.unit_id?.message}>
        <Select {...register('unit_id', { setValueAs: (value) => value ? Number(value) : undefined })}>
          <option value="">Sin asignar</option>
          {units.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
      </FormField>
    </FormModal>
  );
}

export default function ManageUsers() {
  const currentUser = useAuth((state) => state.user);
  const { data: users = [], isLoading, isError } = useUsers();
  const deactivate = useDeactivateUser();
  const reset = useResetUserPassword();
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<User | null>(null);
  const [resetInfo, setResetInfo] = useState<{ name: string; password: string } | null>(null);

  return (
    <div className="stack">
      <div className="section-heading">
        <Subtitle1 as="h2">Usuarios registrados</Subtitle1>
        <Button appearance="primary" icon={<AddRegular />} onClick={() => setCreating(true)}>Nuevo usuario</Button>
      </div>
      {isLoading && <Spinner label="Cargando usuarios…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>No se pudieron cargar los usuarios.</MessageBarBody></MessageBar>}
      {!isLoading && !isError && (users.length ? (
        <ResponsiveTable label="Usuarios registrados" headers={['Nombre', 'Correo', 'Rol', 'Unidad', 'Estado', 'Acciones']}>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>{user.name}</TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell><Badge appearance="tint" color={user.role === 'user' ? 'informative' : 'brand'}>{roles[user.role]}</Badge></TableCell>
              <TableCell>{user.unit_name || '—'}</TableCell>
              <TableCell><Badge appearance="tint" color={user.is_active ? 'success' : 'informative'}>{user.is_active ? 'Activo' : 'Inactivo'}</Badge></TableCell>
              <TableCell>
                <div className="actions">
                  <Button
                    size="small"
                    appearance="subtle"
                    icon={<KeyRegular />}
                    aria-label={`Restablecer contraseña de ${user.name}`}
                    disabled={reset.isPending}
                    onClick={() => reset.mutate({ id: user.id }, { onSuccess: ({ new_password }) => setResetInfo({ name: user.name, password: new_password }) })}
                  />
                  {user.id !== currentUser?.id && user.is_active && (
                    <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label={`Desactivar ${user.name}`} onClick={() => setRemoving(user)} />
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </ResponsiveTable>
      ) : <EmptyState title="Todavía no hay usuarios" />)}
      {creating && <UserForm onClose={() => setCreating(false)} canCreateSuper={currentUser?.role === 'super_admin'} />}
      {removing && (
        <ConfirmDialog
          title="Desactivar usuario"
          action={deactivate.isPending ? 'Desactivando…' : 'Desactivar'}
          busy={deactivate.isPending}
          destructive
          onClose={() => setRemoving(null)}
          onConfirm={() => deactivate.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
        >
          <strong>{removing.name}</strong> perderá el acceso a CivicFlow.
        </ConfirmDialog>
      )}
      {resetInfo && (
        <Modal title="Contraseña temporal" onClose={() => setResetInfo(null)} actions={<Button onClick={() => setResetInfo(null)}>Cerrar</Button>}>
          <FormField label={`Nueva contraseña para ${resetInfo.name}`}>
            <Input value={resetInfo.password} readOnly />
          </FormField>
        </Modal>
      )}
    </div>
  );
}
