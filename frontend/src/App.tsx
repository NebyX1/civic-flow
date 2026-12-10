import { Suspense, useEffect, useId, useState } from 'react';
import { FluentProvider, Spinner, Toast, ToastTitle, Toaster, useToastController, webDarkTheme, webLightTheme } from '@fluentui/react-components';
import { Outlet } from 'react-router-dom';
import { subscribeNotifications } from './api/notifications';
import NavBar from './components/common/navbar/NavBar';
import Footer from './components/common/footer/Footer';

const Notifications = () => {
  const toasterId = useId();
  const { dispatchToast } = useToastController(toasterId);

  useEffect(() => subscribeNotifications(({ intent, message }) => {
    dispatchToast(<Toast><ToastTitle>{message}</ToastTitle></Toast>, { intent });
  }), [dispatchToast]);

  return <Toaster toasterId={toasterId} position="bottom-end" />;
};

const App = () => {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const toggleTheme = () => {
    const next = !dark;
    localStorage.setItem('theme', next ? 'dark' : 'light');
    setDark(next);
  };

  return (
    <FluentProvider theme={dark ? webDarkTheme : webLightTheme} style={{ colorScheme: dark ? 'dark' : 'light' }}>
      <div className="app-frame" data-theme={dark ? 'dark' : 'light'}>
        <a className="skip-link" href="#main-content">Saltar al contenido</a>
        <NavBar dark={dark} onToggleTheme={toggleTheme} />
        <main className="app-content" id="main-content">
          <Suspense fallback={<div className="page"><Spinner label="Cargando página…" /></div>}>
            <Outlet />
          </Suspense>
        </main>
        <Footer />
      </div>
      <Notifications />
    </FluentProvider>
  );
};

export default App;
