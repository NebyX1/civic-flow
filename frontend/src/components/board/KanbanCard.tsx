import type { ReactNode } from 'react';
import { Avatar, Badge, Button, Caption1, Card, Subtitle2 } from '@fluentui/react-components';
import { CalendarRegular } from '@fluentui/react-icons';
import type { TaskPriority, WorkTaskPriority } from '../../types';
import { formatDate } from '../common/formatDate';

type Props = {
  title: string;
  priority: TaskPriority | WorkTaskPriority;
  priorityBadge: ReactNode;
  responsible?: string | null;
  dueDate?: string | null;
  overdue?: boolean;
  onOpen?: () => void;
  actions?: ReactNode;
  children?: ReactNode;
};

export default function KanbanCard({ title, priority, priorityBadge, responsible, dueDate, overdue, onOpen, actions, children }: Props) {
  return (
    <article>
      <Card appearance="outline" className="task-card" data-priority={priority}>
        <div className="task-card-top">
          {priorityBadge}
          {actions && <div className="task-actions">{actions}</div>}
        </div>
        <Subtitle2 as="h3" className="task-title">
          {onOpen ? <Button appearance="transparent" className="task-open" onClick={onOpen}>{title}</Button> : title}
        </Subtitle2>
        {children}
        {(responsible || dueDate) && (
          <footer className="task-meta">
            {responsible && (
              <Caption1 className="task-owner">
                <Avatar name={responsible} size={24} color="colorful" aria-hidden="true" />
                <span>{responsible}</span>
              </Caption1>
            )}
            {dueDate && (
              <Caption1 className="task-date">
                <CalendarRegular aria-hidden="true" />
                <time dateTime={dueDate}>{formatDate(dueDate)}</time>
              </Caption1>
            )}
            {overdue && <Badge appearance="tint" color="danger" size="small">Vencida</Badge>}
          </footer>
        )}
      </Card>
    </article>
  );
}
