import { useId, type FormEventHandler, type ReactNode } from 'react';
import { Button } from '@fluentui/react-components';
import Modal from './Modal';

export default function FormModal({ title, children, submitLabel, busy, nativeValidation = false, onSubmit, onClose }: {
  title: string;
  children: ReactNode;
  submitLabel: string;
  busy?: boolean;
  nativeValidation?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
}) {
  const formId = useId();

  return (
    <Modal title={title} onClose={onClose} busy={busy} actions={
      <>
        <Button type="button" onClick={onClose} disabled={busy}>Cancelar</Button>
        <Button type="submit" form={formId} appearance="primary" disabled={busy}>{submitLabel}</Button>
      </>
    }>
      <form id={formId} className="form-stack" onSubmit={onSubmit} noValidate={!nativeValidation} aria-busy={busy}>
        {children}
      </form>
    </Modal>
  );
}
