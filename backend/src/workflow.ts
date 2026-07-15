// The TOR development flow. Each application moves through ordered stages.
// A "checkpoint" is snapshotted every time a stage transition happens, so the
// full state at each stage can be exported to JSON / Markdown.

export type Stage =
  | 'interview'
  | 'submitted'
  | 'under_review'
  | 'proposal'
  | 'finalized'
  | 'rejected';

export interface StageDef {
  key: Stage;
  label: string;
  description: string;
  // roles allowed to move an application INTO this stage
  advanceRoles: Array<'sales' | 'reviewer' | 'admin'>;
}

export const STAGES: StageDef[] = [
  {
    key: 'interview',
    label: 'Pre-Sale Interview',
    description: 'ฝ่ายขายกรอกแบบสำรวจความต้องการเบื้องต้นร่วมกับลูกค้า (draft).',
    advanceRoles: ['sales', 'admin'],
  },
  {
    key: 'submitted',
    label: 'Application Submitted',
    description: 'ฝ่ายขายส่งใบสมัคร/แบบสำรวจให้บอร์ดพิจารณา.',
    advanceRoles: ['sales', 'admin'],
  },
  {
    key: 'under_review',
    label: 'Board / Stakeholder Review',
    description: 'บอร์ด/ผู้มีส่วนได้ส่วนเสียตรวจสอบและให้ความเห็น.',
    advanceRoles: ['reviewer', 'admin'],
  },
  {
    key: 'proposal',
    label: 'Proposal & Follow-up',
    description: 'จัดทำและติดตามข้อเสนอโครงการ (Proposal) ต่อลูกค้า.',
    advanceRoles: ['reviewer', 'admin'],
  },
  {
    key: 'finalized',
    label: 'TOR Finalized',
    description: 'สรุปขอบเขตงาน (TOR) พร้อมนำไปใช้จัดซื้อจัดจ้าง.',
    advanceRoles: ['reviewer', 'admin'],
  },
  {
    key: 'rejected',
    label: 'Rejected',
    description: 'ไม่ผ่านการพิจารณา / ยุติโครงการ.',
    advanceRoles: ['reviewer', 'admin'],
  },
];

const ORDER: Stage[] = ['interview', 'submitted', 'under_review', 'proposal', 'finalized'];

// Allowed transitions from a given stage.
export const TRANSITIONS: Record<Stage, Stage[]> = {
  interview: ['submitted'],
  submitted: ['under_review'],
  under_review: ['proposal', 'rejected'],
  proposal: ['finalized', 'rejected'],
  finalized: [],
  rejected: [],
};

export function stageDef(stage: Stage): StageDef | undefined {
  return STAGES.find((s) => s.key === stage);
}

export function canTransition(from: Stage, to: Stage): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function stageIndex(stage: Stage): number {
  return ORDER.indexOf(stage);
}
