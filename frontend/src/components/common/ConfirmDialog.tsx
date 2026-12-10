import { useState, type ReactNode } from 'react';
import { Body1, Button, Checkbox } from '@fluentui/react-components';
import Modal from './Modal';

export default function ConfirmDialog({ title, children, confirmation, action, busy, destructive = false, onConfirm, onClose }: {
  title: string;
  children: ReactNode;
  confirmation?: string;
  action: string;
  busy?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);

  return (
    <Modal title={title} onClose={onClose} busy={busy} alert={destructive} actions={
      <>
        <Button type="button" onClick={onClose} disabled={busy}>Cancelar</Button>
        <Button
          type="button"
          appearance="primary"
          className={destructive ? 'danger-action' : undefined}
          onClick={onConfirm}
          disabled={busy || (!!confirmation && !confirmed)}
        >
          {action}
        </Button>
      </>
    }>
      <div className="stack">
        <Body1 as="p">{children}</Body1>
        {confirmation && (
          <Checkbox label={confirmation} checked={confirmed} disabled={busy} onChange={(_, data) => setConfirmed(data.checked === true)} />
        )}
      </div>
    </Modal>
  );
}
