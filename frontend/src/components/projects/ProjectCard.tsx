import { useState } from 'react';
import { Badge, Body1, Button, Caption1, Card, CardFooter, CardHeader, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, Subtitle1 } from '@fluentui/react-components';
import { ArchiveRegular, ArrowRightRegular, CalendarRegular, ChartMultipleRegular, DeleteRegular, MoreHorizontalRegular, TimelineRegular } from '@fluentui/react-icons';
import type { Project } from '../../types';
import useAuth from '../../store/useAuth';
import ArchiveProjectModal from './ArchiveProjectModal';
import DeleteProjectModal from './DeleteProjectModal';
import LinkButton from '../common/LinkButton';
import { formatDate } from '../common/formatDate';

const ProjectCard = ({ project }: { project: Project }) => {
  const [dialog, setDialog] = useState<'archive' | 'delete' | null>(null);
  const user = useAuth((state) => state.user);
  const canDelete = user?.role === 'admin' || user?.role === 'super_admin';
  const archived = !project.is_active;

  return (
    <>
      <Card appearance="outline" className="project-card">
        <div className="actions">
          <Badge appearance="tint" color="brand">{project.unit_name || 'Sin unidad'}</Badge>
          {archived && <Badge appearance="tint" icon={<ArchiveRegular />}>Archivado</Badge>}
        </div>
        <CardHeader
          header={<Subtitle1 as="h2">{project.name}</Subtitle1>}
          action={!archived || canDelete ? (
            <Menu positioning="below-end">
              <MenuTrigger disableButtonEnhancement>
                <Button appearance="subtle" aria-label={`Acciones para ${project.name}`} icon={<MoreHorizontalRegular />} />
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  {!archived && <MenuItem icon={<ArchiveRegular />} onClick={() => setDialog('archive')}>Archivar</MenuItem>}
                  {canDelete && <MenuItem icon={<DeleteRegular />} onClick={() => setDialog('delete')}>Eliminar</MenuItem>}
                </MenuList>
              </MenuPopover>
            </Menu>
          ) : null}
        />
        {project.description && <Body1 as="p" className="muted pre-wrap">{project.description}</Body1>}
        <div className="actions">
          <Caption1 className="icon-text muted"><CalendarRegular aria-hidden="true" /><time dateTime={project.created_at}>{formatDate(project.created_at)}</time></Caption1>
          {project.task_count !== undefined && <Caption1 className="muted">{project.task_count} tareas</Caption1>}
        </div>
        <CardFooter className="actions card-actions">
          <LinkButton to={`/${archived ? 'archivedboard' : 'board'}/${project.id}`} appearance="primary" size="small" icon={<ArrowRightRegular />}>
            {archived ? 'Ver tablero' : 'Tablero'}
          </LinkButton>
          {!archived && (
            <>
              <LinkButton to={`/kpis/${project.id}`} size="small" icon={<ChartMultipleRegular />}>KPIs</LinkButton>
              <LinkButton to={`/gantt/${project.id}`} size="small" icon={<TimelineRegular />}>Gantt</LinkButton>
            </>
          )}
        </CardFooter>
      </Card>
      <ArchiveProjectModal isOpen={dialog === 'archive'} project={project} onClose={() => setDialog(null)} />
      <DeleteProjectModal isOpen={dialog === 'delete'} project={project} onClose={() => setDialog(null)} />
    </>
  );
};

export default ProjectCard;
