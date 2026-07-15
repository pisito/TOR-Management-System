export type FieldType = 'text' | 'textarea' | 'number' | 'single_choice' | 'multi_choice';

export interface FieldOption {
  value: string;
  label: string;
}

export interface Field {
  id: string;
  type: FieldType;
  label: string;
  help?: string;
  guideline?: string;
  options?: FieldOption[];
  allowOther?: boolean;
  unit?: string;
}

export interface Section {
  id: string;
  title: string;
  description?: string;
  fields: Field[];
}

export interface SurveySchema {
  version: string;
  title: string;
  subtitle: string;
  sections: Section[];
}

export interface StageDef {
  key: string;
  label: string;
  description: string;
  advanceRoles: string[];
}

export interface Application {
  id: number;
  project_name: string;
  customer_org: string;
  current_stage: string;
  status: string;
  survey_data?: Record<string, any>;
  created_by_name?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Checkpoint {
  id: number;
  stage: string;
  action: string;
  note?: string;
  actor?: string;
  created_at: string;
}

export interface Review {
  id: number;
  decision: string;
  comments?: string;
  reviewer?: string;
  created_at: string;
}

export interface Proposal {
  id: number;
  summary?: string;
  estimated_budget?: number | string;
  timeline_days?: number;
  created_at: string;
}

export interface ManagedUser {
  id: number;
  email: string;
  name: string;
  role: string;
  active: boolean;
  created_at: string;
}

export interface RoleDef {
  key: string;
  label: string;
  description: string;
}

export interface ErrorReport {
  id: number;
  email?: string;
  message: string;
  page?: string;
  user_agent?: string;
  resolved: boolean;
  created_at: string;
  user_name?: string;
  user_role?: string;
}

export interface Metrics {
  role: string;
  scope: 'own' | 'global';
  total: number;
  stageCounts: Record<string, number>;
  statusCounts: Record<string, number>;
  recentActivity: Array<{
    id: number;
    stage: string;
    action: string;
    created_at: string;
    application_id: number;
    project_name: string;
    actor?: string;
  }>;
  focus: Record<string, any>;
}
