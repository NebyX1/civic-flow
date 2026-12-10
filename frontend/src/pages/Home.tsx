import { useState } from 'react';
import { Button, MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { AddRegular, ArchiveRegular } from '@fluentui/react-icons';
import { useProjects } from '../api/hooks/useProjects';
import useAuth from '../store/useAuth';
import ProjectCard from '../components/projects/ProjectCard';
import CreateProjectModal from '../components/projects/CreateProjectModal';
import EmptyState from '../components/common/EmptyState';
import LinkButton from '../components/common/LinkButton';
import PageHeading from '../components/common/PageHeading';

const Home = () => {
  const [showCreate, setShowCreate] = useState(false);
  const user = useAuth((state) => state.user);
  const { data: projects = [], isLoading, isError } = useProjects(false);

  return (
    <div className="page">
      <PageHeading title="Proyectos activos" description={user?.unit_name || 'Todas las áreas'} actions={
        <>
          <LinkButton to="/archived" icon={<ArchiveRegular />}>Archivados</LinkButton>
          <Button appearance="primary" icon={<AddRegular />} onClick={() => setShowCreate(true)}>Nuevo proyecto</Button>
        </>
      } />
      {isLoading && <Spinner label="Cargando proyectos…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>Error al cargar proyectos.</MessageBarBody></MessageBar>}
      {!isLoading && !isError && (projects.length ? (
        <div className="card-grid">{projects.map((project) => <ProjectCard key={project.id} project={project} />)}</div>
      ) : <EmptyState title="Todavía no hay proyectos" />)}
      {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} />}
    </div>
  );
};

export default Home;
