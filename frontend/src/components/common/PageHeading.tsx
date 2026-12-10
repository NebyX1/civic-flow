import type { ReactNode } from 'react';
import { Body1, Title1 } from '@fluentui/react-components';

export default function PageHeading({ title, description, actions }: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div className="page-heading-text">
        <Title1 as="h1" wrap>{title}</Title1>
        {description && <Body1 as="p" className="muted">{description}</Body1>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}
