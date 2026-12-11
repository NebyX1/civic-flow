import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import Router from './router/Router';
import createQueryClient from './api/queryClient';
import useAuth from './store/useAuth';

function SessionQueries({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export default function SessionApp() {
  const token = useAuth((state) => state.token);
  return <SessionQueries key={token ?? 'anonymous'}><Router /></SessionQueries>;
}
