import { createRoot } from 'react-dom/client';
import './styles/Global.css';
import SessionApp from './SessionApp';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');
createRoot(root).render(<SessionApp />);
