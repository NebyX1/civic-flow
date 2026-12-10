import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Badge, Button, Card, CardHeader, Input, Persona, Subtitle1 } from '@fluentui/react-components';
import { LockClosedRegular } from '@fluentui/react-icons';
import { changePasswordSchema, type ChangePasswordSchema } from '../schemas';
import { useChangePassword } from '../api/hooks/useAuth';
import useAuth from '../store/useAuth';
import FormField from '../components/common/FormField';
import PageHeading from '../components/common/PageHeading';

const UserProfile = () => {
  const user = useAuth((state) => state.user);
  const changePassword = useChangePassword();
  const { register, handleSubmit, formState: { errors }, reset } = useForm<ChangePasswordSchema>({
    resolver: zodResolver(changePasswordSchema),
  });

  if (!user) return null;
  const role = user.role === 'super_admin' ? 'Superadministrador' : user.role === 'admin' ? 'Administrador' : 'Usuario';

  return (
    <div className="page page-narrow">
      <PageHeading title="Mi perfil" />
      <div className="stack">
        <Card appearance="outline">
          <CardHeader
            header={<Persona name={user.name} secondaryText={user.email} avatar={{ color: 'brand' }} size="large" />}
            action={<Badge appearance="tint" color="brand">{role}</Badge>}
          />
          <dl>
            <dt className="muted">Unidad</dt>
            <dd>{user.unit_name || 'Sin unidad asignada'}</dd>
          </dl>
        </Card>
        <Card appearance="outline">
          <Subtitle1 as="h2">Cambiar contraseña</Subtitle1>
          <form
            className="form-stack"
            onSubmit={handleSubmit(({ current_password, new_password }) =>
              changePassword.mutate({ current_password, new_password }, { onSuccess: () => reset() }))}
            noValidate
          >
            <FormField label="Contraseña actual" error={errors.current_password?.message} required>
              <Input {...register('current_password')} type="password" autoComplete="current-password" />
            </FormField>
            <FormField label="Nueva contraseña" error={errors.new_password?.message} required>
              <Input {...register('new_password')} type="password" autoComplete="new-password" />
            </FormField>
            <FormField label="Confirmar nueva contraseña" error={errors.confirm_password?.message} required>
              <Input {...register('confirm_password')} type="password" autoComplete="new-password" />
            </FormField>
            <div className="actions">
              <Button type="submit" appearance="primary" icon={<LockClosedRegular />} disabled={changePassword.isPending}>
                {changePassword.isPending ? 'Guardando…' : 'Actualizar contraseña'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default UserProfile;
