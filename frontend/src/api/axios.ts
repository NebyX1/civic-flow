import axios from 'axios';
import useAuth from '../store/useAuth';
import { toast } from './notifications';

const rawApiUrl = import.meta.env.VITE_API_URL?.trim();
const normalizedApiUrl = (() => {
  if (!rawApiUrl) return '/api';

  const baseUrl = rawApiUrl.replace(/\/+$/, '');
  return baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
})();

const api = axios.create({
  baseURL: normalizedApiUrl,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = useAuth.getState().token;
  if (token && !config.headers.get('Authorization')) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const { token, logout } = useAuth.getState();

    if (status === 401 && token && error.config?.headers?.get?.('Authorization') === `Bearer ${token}`) {
      toast.error('Sesión expirada. Por favor, inicia sesión de nuevo.');
      logout();
    }
    return Promise.reject(error);
  }
);

export default api;
