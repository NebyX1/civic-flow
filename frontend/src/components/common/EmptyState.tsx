import type { ReactNode } from 'react';
import { Body1, Card, Subtitle1 } from '@fluentui/react-components';

export default function EmptyState({ title, description, action }: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Card className="empty-state" appearance="outline">
      <Subtitle1 as="h2">{title}</Subtitle1>
      {description && <Body1 className="muted">{description}</Body1>}
      {action}
    </Card>
  );
}
