import type { WorkTaskStatus } from './index';

export type SourceType = 'project' | 'work';
export type PlanningRef = { id: number; source_type: SourceType };
export type DateFields = { planned_start?: string | null; planned_end?: string | null };
export type PlanningInput = DateFields & { assignee_id?: number | null };
export type PlanningFields = PlanningInput & { assignee_name?: string | null; completed_at?: string | null };
export type PlanningUpdate = PlanningInput & { due_date?: string | null; status?: WorkTaskStatus };
export type PlanningCreate = PlanningInput & {
  title: string;
  unit_id: number;
  source_type?: SourceType;
  source_id?: number;
  description?: string;
  due_date?: string;
};

export type PlanningPerson = { id: number; name: string; unit_id: number };
export type PlanningArea = { id: number; name: string; can_manage: boolean; referents: string[] };
export type PlanningOrigin = { key: string; label: string; unit_id: number; active: boolean; operational: boolean };
export type PlanningContext = {
  global: boolean;
  unit_id: number | null;
  units: PlanningArea[];
  people: PlanningPerson[];
  origins: PlanningOrigin[];
  shareable_units: { id: number; name: string }[];
};

export type Contribution = {
  unit_id: number;
  unit_name: string;
  note?: string | null;
  done: boolean;
  assignee_id: number | null;
  assignee_name: string | null;
  can_assign: boolean;
  can_update: boolean;
};
export type AlertKind = 'overdue' | 'due_today' | 'due_soon' | 'review';
export type PlanningBucket = 'period' | 'unscheduled' | 'previous' | 'alerts' | 'existing';
export type PlanningMetric = AlertKind | 'own' | 'collaboration' | 'done' | 'pending' | 'blocked';

export type PlannedTask = PlanningRef & PlanningFields & {
  source_id: number | null;
  source_name: string | null;
  title: string;
  description?: string | null;
  status: WorkTaskStatus;
  unit_id: number;
  unit_name: string;
  responsible: string | null;
  due_date: string | null;
  archived: boolean;
  can_open: boolean;
  can_edit: boolean;
  can_share: boolean;
  contribution: Contribution | null;
  collaborations: Contribution[];
  restricted: boolean;
  alert?: AlertKind | null;
};

export type PlanningSlot = {
  from: string;
  to: string;
  total: number;
  work: number;
  due: number;
  examples: (PlanningRef & { title: string; due: boolean })[];
};
export type PlanningParams = {
  from: string;
  to: string;
  unit_id?: number;
  source?: string;
  assignee?: string;
  status?: string;
  q?: string;
  bucket?: PlanningBucket;
  metric?: PlanningMetric;
  calendar?: 'days' | 'months';
  offset?: number;
};
export type PlanningResponse = {
  today: string;
  items: PlannedTask[];
  slots: PlanningSlot[];
  counters: Record<PlanningBucket, number>;
  alerts: Record<AlertKind, number>;
  areas: (Record<PlanningMetric, number> & { unit_id: number; examples: string[] })[];
  total: number;
  page_size: number;
};
