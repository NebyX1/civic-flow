import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, MessageBar, MessageBarBody, Spinner } from '@fluentui/react-components';
import { AddRegular, ArchiveRegular, BuildingRegular } from '@fluentui/react-icons';
import { useProjects } from '../api/hooks/useProjects';
import { useUnits } from '../api/hooks/useUnits';
import useAuth from '../store/useAuth';
import ProjectCard from '../components/projects/ProjectCard';
import CreateProjectModal from '../components/projects/CreateProjectModal';
import EmptyState from '../components/common/EmptyState';
import LinkButton from '../components/common/LinkButton';
import PageHeading from '../components/common/PageHeading';

const AreaProjects = () => {
  const user = useAuth((state) => state.user);
  const { unitId } = useParams();
  const [showCreate, setShowCreate] = useState(false);
  const isAdminView = user?.role === 'admin' || user?.role === 'super_admin';
  const selectedUnitId = isAdminView ? Number(unitId) || undefined : user?.unit_id ?? undefined;
  const { data: units = [] } = useUnits();
  const { data: projects = [], isLoading, isError } = useProjects(false, selectedUnitId);
  const unit = units.find(({ id }) => id === selectedUnitId);

  if (!selectedUnitId) {
    return <div className="page"><EmptyState title="No hay un área seleccionada" description="Selecciona un área para consultar sus proyectos." /></div>;
  }

  const heading = <><span aria-hidden="true">{unit?.emoji || user?.unit_emoji || '🏛️'}</span> {unit?.name || user?.unit_name || 'Mi área'}</>;
  return (
    <div className="page">
      <PageHeading title={heading} description={unit?.description || 'Proyectos del área'} actions={
        <>
          <LinkButton to={'/planning?unit_id=' + selectedUnitId}>Planificación</LinkButton>
          <LinkButton to={isAdminView ? `/admin/areas/${selectedUnitId}/works` : '/works'} icon={<BuildingRegular />}>Obras</LinkButton>
          <LinkButton to="/archived" icon={<ArchiveRegular />}>Archivados</LinkButton>
          <Button appearance="primary" icon={<AddRegular />} onClick={() => setShowCreate(true)}>Nuevo proyecto</Button>
        </>
      } />
      {isLoading && <Spinner label="Cargando proyectos…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>Error al cargar proyectos.</MessageBarBody></MessageBar>}
      {!isLoading && !isError && (projects.length ? (
        <div className="card-grid">
          {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
        </div>
      ) : <EmptyState title="Todavía no hay proyectos en esta área" />)}
      {showCreate && <CreateProjectModal initialUnitId={selectedUnitId} onClose={() => setShowCreate(false)} />}
    </div>
  );
};

export default AreaProjects;
