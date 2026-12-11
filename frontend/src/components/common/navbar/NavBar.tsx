import { useState } from 'react';
import {
  Avatar, Badge, Button, Caption1, DrawerBody, DrawerHeader, DrawerHeaderTitle,
  Image, Menu, MenuDivider, MenuGroup, MenuGroupHeader, MenuItem, MenuList, MenuPopover,
  MenuTrigger, OverlayDrawer, Subtitle2, Tooltip,
} from '@fluentui/react-components';
import {
  ArchiveRegular, CalendarLtrRegular, DismissRegular, GridRegular, NavigationRegular, PersonRegular,
  SettingsRegular, SignOutRegular, WeatherMoonRegular, WeatherSunnyRegular,
} from '@fluentui/react-icons';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../../../store/useAuth';
import LinkButton from '../LinkButton';

const UserMenu = () => {
  const user = useAuth((state) => state.user);
  const logout = useAuth((state) => state.logout);
  const navigate = useNavigate();
  if (!user) return null;

  const role = user.role === 'super_admin' ? 'Superadministrador' : user.role === 'admin' ? 'Administrador' : 'Usuario';

  return (
    <Menu positioning="below-end">
      <MenuTrigger disableButtonEnhancement>
        <Button
          appearance="subtle"
          aria-label={`Cuenta de ${user.name}`}
          icon={<Avatar size={24} name={user.name} color="brand" aria-hidden="true" />}
        >
          <span className="account-name">{user.name}</span>
        </Button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuGroup>
            <MenuGroupHeader>
              <div className="account-details">
                <Subtitle2>{user.name}</Subtitle2>
                <Caption1 className="muted">{user.email}</Caption1>
                <Badge appearance="tint" color="brand">{role}</Badge>
                {user.unit_name && <Caption1>{user.unit_name}</Caption1>}
              </div>
            </MenuGroupHeader>
            <MenuItem icon={<PersonRegular />} onClick={() => navigate('/profile')}>Mi perfil</MenuItem>
            {user.role !== 'user' && (
              <MenuItem icon={<SettingsRegular />} onClick={() => navigate('/admin')}>Panel de administración</MenuItem>
            )}
          </MenuGroup>
          <MenuDivider />
          <MenuItem icon={<SignOutRegular />} onClick={() => { logout(); navigate('/login'); }}>Cerrar sesión</MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  );
};

const NavBar = ({ dark, onToggleTheme }: { dark: boolean; onToggleTheme: () => void }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();
  const user = useAuth((state) => state.user);
  const links = [
    { to: user?.role === 'user' ? '/area' : '/admin/areas', label: user?.role === 'user' ? 'Mi área' : 'Áreas', icon: <GridRegular /> },
    { to: '/planning', label: 'Planificación', icon: <CalendarLtrRegular /> },
    { to: '/archived', label: 'Archivados', icon: <ArchiveRegular /> },
  ];
  const themeLabel = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  const renderLinks = (onClick?: () => void) => links.map(({ to, label, icon }) => {
    const current = pathname === to || pathname.startsWith(to + '/');
    return (
      <LinkButton key={to} to={to} aria-current={current ? 'page' : undefined} appearance={current ? 'secondary' : 'subtle'} icon={icon} onClick={onClick}>
        {label}
      </LinkButton>
    );
  });

  return (
    <header className="app-header">
      <div className="header-content">
        <Link to="/" className="brand">
          <Image src="/Logo-IDL.png" alt="" className="brand-logo" fit="contain" />
          <Subtitle2>CivicFlow</Subtitle2>
        </Link>
        {user && (
          <nav aria-label="Navegación principal" className="desktop-nav">
            {renderLinks()}
          </nav>
        )}
        <div className="header-actions">
          <Tooltip content={themeLabel} relationship="label">
            <Button appearance="subtle" icon={dark ? <WeatherSunnyRegular /> : <WeatherMoonRegular />} onClick={onToggleTheme} />
          </Tooltip>
          {user && <UserMenu />}
          {user && (
            <Button
              className="mobile-nav-toggle"
              appearance="subtle"
              aria-label="Abrir navegación"
              aria-expanded={drawerOpen}
              icon={<NavigationRegular />}
              onClick={() => setDrawerOpen(true)}
            />
          )}
        </div>
      </div>
      {user && (
        <OverlayDrawer open={drawerOpen} onOpenChange={(_, data) => setDrawerOpen(data.open)} position="start">
          <DrawerHeader>
            <DrawerHeaderTitle action={<Button appearance="subtle" icon={<DismissRegular />} aria-label="Cerrar navegación" onClick={() => setDrawerOpen(false)} />}>
              Navegación
            </DrawerHeaderTitle>
          </DrawerHeader>
          <DrawerBody>
            <nav aria-label="Navegación principal" className="drawer-nav">
              {renderLinks(() => setDrawerOpen(false))}
            </nav>
          </DrawerBody>
        </OverlayDrawer>
      )}
    </header>
  );
};

export default NavBar;
