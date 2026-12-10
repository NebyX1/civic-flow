import { MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { useProjects } from '../api/hooks/useProjects';
import ArchivedProjectCard from '../components/projects/ArchivedProjectCard';
import EmptyState from '../components/common/EmptyState';
import PageHeading from '../components/common/PageHeading';

const ArchivedProjects = () => {
  const { data: projects = [], isLoading, isError } = useProjects(true);

  return (
    <div className="page">
      <PageHeading title="Proyectos archivados" />
      {isLoading && <Spinner label="Cargando proyectos archivados…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>Error al cargar proyectos archivados.</MessageBarBody></MessageBar>}
      {!isLoading && !isError && (projects.length ? (
        <div className="card-grid">
          {projects.map((project) => <ArchivedProjectCard key={project.id} project={project} />)}
        </div>
      ) : <EmptyState title="Todavía no hay proyectos archivados" />)}
    </div>
  );
};

export default ArchivedProjects;
