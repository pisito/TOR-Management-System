import { surveySchema, Field } from './surveySchema';
import { stageDef } from './workflow';

// A checkpoint snapshot captured at a stage transition (or the live state).
export interface Snapshot {
  application: {
    id: number;
    project_name: string;
    customer_org: string;
    current_stage: string;
    status: string;
    created_at?: string;
    updated_at?: string;
  };
  stage: string;
  survey: Record<string, any>;
  reviews?: Array<{ decision: string; comments?: string; reviewer?: string; created_at?: string }>;
  proposals?: Array<{
    summary?: string;
    estimated_budget?: number | string;
    timeline_days?: number;
    created_at?: string;
  }>;
  capturedAt?: string;
}

// Portable interchange envelope. `schema` embeds the questionnaire definition so a
// receiving system can interpret the answers without this codebase.
export interface Interchange {
  format: 'tor-system.checkpoint';
  formatVersion: '1.0';
  surveySchemaVersion: string;
  exportedAt: string;
  stage: string;
  data: Snapshot;
  schema: typeof surveySchema;
}

export function toInterchangeJson(snapshot: Snapshot): Interchange {
  return {
    format: 'tor-system.checkpoint',
    formatVersion: '1.0',
    surveySchemaVersion: surveySchema.version,
    exportedAt: new Date().toISOString(),
    stage: snapshot.stage,
    data: snapshot,
    schema: surveySchema,
  };
}

function renderAnswer(field: Field, raw: any): string {
  if (raw === undefined || raw === null || raw === '') return '_(ไม่ได้ระบุ / not provided)_';

  const optLabel = (v: string) =>
    field.options?.find((o) => o.value === v)?.label ?? v;

  switch (field.type) {
    case 'multi_choice': {
      const values: string[] = Array.isArray(raw?.values) ? raw.values : Array.isArray(raw) ? raw : [];
      const other = raw?.other ? ` + อื่นๆ: ${raw.other}` : '';
      if (values.length === 0 && !raw?.other) return '_(ไม่ได้ระบุ)_';
      return values.map(optLabel).join(', ') + other;
    }
    case 'single_choice':
      return optLabel(String(raw));
    case 'number':
      return `${raw}${field.unit ? ' ' + field.unit : ''}`;
    default:
      return String(raw);
  }
}

export function toMarkdown(snapshot: Snapshot): string {
  const { application, survey } = snapshot;
  const sd = stageDef(snapshot.stage as any);
  const lines: string[] = [];

  lines.push(`# ${surveySchema.title}`);
  lines.push('');
  lines.push(`> ${surveySchema.subtitle}`);
  lines.push('');
  lines.push('## Checkpoint Metadata');
  lines.push('');
  lines.push(`- **Application ID:** ${application.id}`);
  lines.push(`- **โครงการ (Project):** ${application.project_name}`);
  lines.push(`- **หน่วยงานลูกค้า (Customer):** ${application.customer_org}`);
  lines.push(`- **Stage:** ${sd ? `${sd.label} (${snapshot.stage})` : snapshot.stage}`);
  lines.push(`- **Status:** ${application.status}`);
  lines.push(`- **Captured At:** ${snapshot.capturedAt || new Date().toISOString()}`);
  lines.push(`- **Survey Schema Version:** ${surveySchema.version}`);
  lines.push('');

  for (const section of surveySchema.sections) {
    lines.push(`## ${section.title}`);
    if (section.description) lines.push(`_${section.description}_`);
    lines.push('');
    for (const field of section.fields) {
      lines.push(`### ${field.label}`);
      lines.push(renderAnswer(field, survey[field.id]));
      lines.push('');
    }
  }

  if (snapshot.reviews && snapshot.reviews.length) {
    lines.push('## Board / Stakeholder Reviews');
    lines.push('');
    for (const r of snapshot.reviews) {
      lines.push(`- **[${r.decision}]** ${r.reviewer ? `by ${r.reviewer} ` : ''}${r.created_at ? `(${r.created_at}) ` : ''}— ${r.comments || ''}`);
    }
    lines.push('');
  }

  if (snapshot.proposals && snapshot.proposals.length) {
    lines.push('## Proposals');
    lines.push('');
    for (const p of snapshot.proposals) {
      lines.push(`- **Summary:** ${p.summary || '-'}`);
      if (p.estimated_budget != null) lines.push(`  - Estimated Budget: ${p.estimated_budget}`);
      if (p.timeline_days != null) lines.push(`  - Timeline: ${p.timeline_days} days`);
    }
    lines.push('');
  }

  lines.push('---');
  lines.push(`_Exported from TOR-System at ${new Date().toISOString()}_`);
  return lines.join('\n');
}
