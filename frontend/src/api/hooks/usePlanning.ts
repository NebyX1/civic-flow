import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../axios';
import { toast } from '../notifications';
import type {
  PlannedTask, PlanningContext, PlanningCreate, PlanningParams, PlanningRef, PlanningResponse, PlanningUpdate,
} from '../../types/planning';

export const PLANNING_KEY = ['planning'] as const;
const taskPath = ({ source_type, id }: PlanningRef) => '/planning/tasks/' + source_type + '/' + id;

export const apiErrorMessage = (error: unknown) =>
  (error as { response?: { data?: { error?: string } } })?.response?.data?.error
    ?? 'No se pudo completar la operación. Volvé a intentar.';

export function usePlanningContext() {
  return useQuery({
    queryKey: [...PLANNING_KEY, 'context'],
    queryFn: async ({ signal }) => (await api.get<PlanningContext>('/planning/context', { signal })).data,
    refetchOnMount: 'always',
  });
}

export function usePlanning(params: PlanningParams, enabled = true) {
  return useQuery({
    queryKey: [...PLANNING_KEY, 'list', params],
    queryFn: async ({ signal }) => (await api.get<PlanningResponse>('/planning', { params, signal })).data,
    enabled,
    staleTime: 0,
  });
}

export function usePlannedTask(task: PlanningRef) {
  return useQuery({
    queryKey: [...PLANNING_KEY, 'task', task.source_type, task.id],
    queryFn: async ({ signal }) => (await api.get<{ task: PlannedTask }>(taskPath(task), { signal })).data.task,
    staleTime: 0,
  });
}

type PlanningAction =
  | { action: 'create'; payload: PlanningCreate; key: string }
  | { action: 'update'; task: PlanningRef; payload: PlanningUpdate }
  | { action: 'share'; task: PlanningRef; unit: number; note: string }
  | { action: 'contribute'; task: PlanningRef; unit: number; payload: { done?: boolean; assignee_id?: number | null } }
  | { action: 'unshare'; task: PlanningRef; unit: number };

export function usePlanningAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: PlanningAction): Promise<PlanningRef> => {
      if (input.action === 'create') {
        return (await api.post<PlanningRef>('/planning/tasks', input.payload, {
          headers: { 'Idempotency-Key': input.key },
        })).data;
      }
      const path = taskPath(input.task);
      if (input.action === 'update') {
        await api.patch(path, input.payload);
      } else {
        const collaboration = path + '/collaborations/' + input.unit;
        if (input.action === 'share') await api.put(collaboration, { note: input.note });
        if (input.action === 'contribute') await api.patch(collaboration, input.payload);
        if (input.action === 'unshare') await api.delete(collaboration);
      }
      return input.task;
    },
    onSuccess: (_task, input) => {
      void client.invalidateQueries({ queryKey: PLANNING_KEY });
      if (input.action === 'create' || input.action === 'update') {
        for (const key of ['tasks', 'projects', 'work-tasks', 'work-kpis', 'works']) {
          void client.invalidateQueries({ queryKey: [key] });
        }
        void client.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      }
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
}
