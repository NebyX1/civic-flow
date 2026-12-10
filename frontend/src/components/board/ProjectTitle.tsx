import type { ReactNode } from 'react';
import { Spinner } from '@fluentui/react-components';
import { ArrowLeftRegular } from '@fluentui/react-icons';
import { useProjectById } from '../../api/hooks/useProjects';
import useAuth from '../../store/useAuth';
import LinkButton from '../common/LinkButton';
import PageHeading from '../common/PageHeading';

const ProjectTitle = ({ projectId, actions }: { projectId: number | string; actions?: ReactNode }) => {
  const { data: project, isLoading } = useProjectById(projectId);
  const user = useAuth((state) => state.user);
  const projectsPath = project && user?.role !== 'user' ? `/admin/areas/${project.unit_id}` : '/area';

  return (
    <>
      <div className="page-back">
        <LinkButton to={project?.is_active === false ? '/archived' : projectsPath} appearance="subtle" icon={<ArrowLeftRegular />}>
          {project?.is_active === false ? 'Archivados' : 'Proyectos'}
        </LinkButton>
      </div>
      {isLoading
        ? <Spinner label="Cargando proyecto…" size="small" />
        : <PageHeading title={project?.name ?? 'Proyecto'} description={project?.unit_name} actions={actions} />}
    </>
  );
};

export default ProjectTitle;
