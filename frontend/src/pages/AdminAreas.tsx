import { Body1, Caption1, Card, CardFooter, CardHeader, MessageBar, MessageBarBody, Spinner, Subtitle1 } from '@fluentui/react-components';
import { ArrowRightRegular, SettingsRegular } from '@fluentui/react-icons';
import { useUnits } from '../api/hooks/useUnits';
import EmptyState from '../components/common/EmptyState';
import LinkButton from '../components/common/LinkButton';
import PageHeading from '../components/common/PageHeading';

const AdminAreas = () => {
  const { data: units = [], isLoading, isError } = useUnits();

  return (
    <div className="page">
      <PageHeading title="Áreas" description="Consulta los proyectos y obras de cada área." actions={
        <LinkButton to="/admin" icon={<SettingsRegular />}>Panel de administración</LinkButton>
      } />
      {isLoading && <Spinner label="Cargando áreas…" />}
      {isError && <MessageBar intent="error"><MessageBarBody>Error al cargar áreas.</MessageBarBody></MessageBar>}
      {!isLoading && !isError && (units.length ? (
        <div className="card-grid">
          {units.map((unit) => (
            <Card key={unit.id} appearance="outline" className="project-card">
              <CardHeader
                image={<span className="unit-emoji" aria-hidden="true">{unit.emoji || '🏛️'}</span>}
                header={<Subtitle1 as="h2">{unit.name}</Subtitle1>}
              />
              {unit.description && <Body1 as="p" className="muted">{unit.description}</Body1>}
              <Caption1 className="muted">{unit.project_count} proyectos · {unit.user_count} usuarios</Caption1>
              <CardFooter className="card-actions">
                <LinkButton to={`/admin/areas/${unit.id}`} icon={<ArrowRightRegular />} size="small" aria-label={`Ver ${unit.name}`}>Ver área</LinkButton>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : <EmptyState title="Todavía no hay áreas" />)}
    </div>
  );
};

export default AdminAreas;
