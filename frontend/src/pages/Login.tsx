import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Body1, Button, Card, Image, Input, MessageBar, MessageBarBody, MessageBarTitle, Text, Title1 } from '@fluentui/react-components';
import { ArrowClockwiseRegular, EyeOffRegular, EyeRegular, LockClosedRegular, MailRegular } from '@fluentui/react-icons';
import { z } from 'zod';
import { useLoginStep1, useLoginStep2, type LoginStep1Response } from '../api/hooks/useAuth';
import FormField from '../components/common/FormField';
import { loginSchema, twoFASchema, type TwoFASchema } from '../schemas';

const credentialsSchema = loginSchema.extend({
  captcha: z.string().trim().min(1, 'Resuelve la operación').regex(/^\d+$/, 'Solo se permiten números'),
});

type Credentials = z.infer<typeof credentialsSchema>;

const createChallenge = () => ({
  left: Math.floor(Math.random() * 8) + 1,
  right: Math.floor(Math.random() * 8) + 1,
});

const CredentialsForm = ({ onSuccess }: { onSuccess: (response: LoginStep1Response) => void }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState(createChallenge);
  const login = useLoginStep1();
  const { register, handleSubmit, setError, resetField, formState: { errors } } = useForm<Credentials>({
    resolver: zodResolver(credentialsSchema),
  });

  const regenerateChallenge = () => {
    setChallenge(createChallenge());
    resetField('captcha');
  };

  const onSubmit = ({ captcha, ...credentials }: Credentials) => {
    if (Number(captcha) !== challenge.left + challenge.right) {
      regenerateChallenge();
      setError('captcha', { message: 'Resultado incorrecto. Resuelve la nueva operación.' }, { shouldFocus: true });
      return;
    }

    login.mutate(credentials, { onSuccess });
  };

  return (
    <form className="form-stack" onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormField label="Correo electrónico" required error={errors.email?.message}>
        <Input {...register('email')} type="email" autoComplete="username" contentBefore={<MailRegular />} />
      </FormField>
      <FormField label="Contraseña" required error={errors.password?.message}>
        <Input
          {...register('password')}
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          contentBefore={<LockClosedRegular />}
          contentAfter={
            <Button
              type="button"
              appearance="subtle"
              size="small"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              icon={showPassword ? <EyeOffRegular /> : <EyeRegular />}
              onClick={() => setShowPassword(!showPassword)}
            />
          }
        />
      </FormField>
      <FormField label={`Verificación: ¿cuánto es ${challenge.left} + ${challenge.right}?`} required error={errors.captcha?.message}>
        <Input
          {...register('captcha')}
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          contentAfter={
            <Button type="button" appearance="subtle" size="small" aria-label="Generar nueva operación" icon={<ArrowClockwiseRegular />} onClick={regenerateChallenge} />
          }
        />
      </FormField>
      <Button type="submit" appearance="primary" disabled={login.isPending}>
        {login.isPending ? 'Verificando…' : 'Iniciar sesión'}
      </Button>
    </form>
  );
};

const TwoFactorForm = ({ challenge, onBack }: { challenge: LoginStep1Response; onBack: () => void }) => {
  const verify = useLoginStep2();
  const testCodeId = useId();
  const { register, handleSubmit, formState: { errors } } = useForm<TwoFASchema>({
    resolver: zodResolver(twoFASchema),
  });

  return (
    <form
      className="form-stack"
      onSubmit={handleSubmit(({ code }) => verify.mutate({ pending_token: challenge.pending_token, code }))}
      noValidate
    >
      {challenge.testing_code && (
        <MessageBar intent="info">
          <MessageBarBody id={testCodeId}>
            <MessageBarTitle>Código de prueba</MessageBarTitle>
            <Text font="monospace" size={400} weight="bold">{challenge.testing_code}</Text>
          </MessageBarBody>
        </MessageBar>
      )}
      <FormField label="Código de verificación" required error={errors.code?.message}>
        <Input
          {...register('code')}
          inputMode="numeric"
          maxLength={6}
          autoComplete="one-time-code"
          aria-describedby={challenge.testing_code ? testCodeId : undefined}
          autoFocus
        />
      </FormField>
      <Button type="submit" appearance="primary" disabled={verify.isPending}>
        {verify.isPending ? 'Verificando…' : 'Verificar código'}
      </Button>
      <Button type="button" appearance="subtle" onClick={onBack} disabled={verify.isPending}>Volver</Button>
    </form>
  );
};

const Login = () => {
  const [challenge, setChallenge] = useState<LoginStep1Response | null>(null);

  return (
    <div className="auth-page">
      <Card appearance="outline" className="auth-card">
        <div className="auth-heading">
          <Image src="/Logo-IDL.png" alt="Intendencia Departamental de Lavalleja" fit="contain" className="auth-brand" />
          <Title1 as="h1">{challenge ? 'Verificación en dos pasos' : 'Iniciar sesión'}</Title1>
          {challenge && !challenge.testing_code && <Body1 className="muted">Ingresa el código de 6 dígitos que enviamos a tu correo.</Body1>}
        </div>
        {challenge
          ? <TwoFactorForm challenge={challenge} onBack={() => setChallenge(null)} />
          : <CredentialsForm onSuccess={setChallenge} />}
      </Card>
    </div>
  );
};

export default Login;
