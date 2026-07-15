// Fill-in Markdown template for the pre-survey questionnaire.
//
// buildTemplate()  -> a human-friendly .md a sales officer fills offline.
// parseTemplate()  -> reads a filled .md back into the survey_data map.
//
// Parsing anchors on hidden HTML comments (<!--f:id-->, <!--o:value-->) rather
// than the visible Thai labels, so it stays reliable even if the labels are edited.

import { surveySchema, Field } from './surveySchema';

export const TEMPLATE_FILENAME = 'tor-survey-template.md';

const OTHER_TOKEN = '__other__';
const ANSWER_MARKER = 'ตอบ:'; // "Answer:"

const FIELD_RE = /<!--\s*f:([a-zA-Z0-9_]+)\s*-->/;
const OPT_RE = /<!--\s*o:([a-zA-Z0-9_]+)\s*-->/;
const TICKED_RE = /^\s*[-*]\s*\[\s*[xX✓✔]\s*\]/;

function typeHint(field: Field): string {
  switch (field.type) {
    case 'single_choice':
      return 'เลือก 1 ข้อ — ใส่ x ในวงเล็บ (single choice)';
    case 'multi_choice':
      return 'เลือกได้หลายข้อ — ใส่ x ในวงเล็บ (multiple choice)';
    case 'number':
      return `ตัวเลข (number)${field.unit ? ' — หน่วย: ' + field.unit : ''}`;
    case 'textarea':
      return 'ข้อความยาว (paragraph)';
    default:
      return 'ข้อความ (text)';
  }
}

export function buildTemplate(): string {
  const L: string[] = [];
  L.push(`# ${surveySchema.title}`);
  L.push('');
  L.push(`> ${surveySchema.subtitle}`);
  L.push('');
  L.push('<!-- ===== วิธีกรอกแบบฟอร์ม (HOW TO FILL) =====');
  L.push('  - คำถามปลายเปิด: พิมพ์คำตอบต่อจาก "ตอบ:" (ลบเส้นใต้ออกได้)');
  L.push('  - เลือก 1 ข้อ / เลือกได้หลายข้อ: เปลี่ยน "- [ ]" เป็น "- [x]"');
  L.push('  - ตัวเลือก "อื่นๆ": ติ๊ก [x] แล้วพิมพ์รายละเอียดต่อจาก ":"');
  L.push('  - ห้ามลบหรือแก้ข้อความในเครื่องหมาย <!-- ... --> (เป็นรหัสอ้างอิงของระบบ)');
  L.push('  - บันทึกไฟล์แล้วนำเข้า (Import) กลับเข้าระบบเพื่อกรอกแบบสำรวจอัตโนมัติ');
  L.push('===== -->');
  L.push('');

  for (const section of surveySchema.sections) {
    L.push(`## ${section.title}`);
    if (section.description) L.push(`_${section.description}_`);
    L.push('');
    for (const field of section.fields) {
      L.push(`### ${field.label}  <!-- f:${field.id} -->`);
      L.push(`_ประเภท: ${typeHint(field)}_`);
      if (field.type === 'single_choice' || field.type === 'multi_choice') {
        for (const o of field.options || []) {
          L.push(`- [ ] ${o.label}  <!-- o:${o.value} -->`);
        }
        if (field.allowOther) {
          L.push(`- [ ] อื่นๆ (โปรดระบุ): ____  <!-- o:${OTHER_TOKEN} -->`);
        }
      } else {
        L.push(`${ANSWER_MARKER} ____________________`);
      }
      L.push('');
    }
  }

  L.push('---');
  L.push(`_TOR-System survey template · schema ${surveySchema.version}_`);
  return L.join('\n');
}

export interface ParseResult {
  survey: Record<string, any>;
  warnings: string[];
  filledCount: number;
}

interface Block {
  id: string;
  lines: string[];
}

// Group the document into per-field blocks keyed by the <!--f:id--> anchor.
function splitBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  let current: Block | null = null;
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*###\s/.test(line)) {
      const m = line.match(FIELD_RE);
      current = m ? { id: m[1], lines: [] } : null;
      if (current) blocks.push(current);
      continue;
    }
    if (/^\s*##\s/.test(line)) {
      current = null; // a new section header ends the current field block
      continue;
    }
    if (current) current.lines.push(line);
  }
  return blocks;
}

function extractAnswer(lines: string[]): string {
  const out: string[] = [];
  let started = false;
  for (const ln of lines) {
    if (!started) {
      const idx = ln.indexOf(ANSWER_MARKER);
      if (idx >= 0) {
        started = true;
        out.push(ln.slice(idx + ANSWER_MARKER.length));
      }
      continue;
    }
    out.push(ln);
  }
  return out.join('\n').replace(/_{2,}/g, '').trim();
}

export function parseTemplate(md: string): ParseResult {
  const survey: Record<string, any> = {};
  const warnings: string[] = [];

  const fieldById = new Map<string, Field>();
  for (const s of surveySchema.sections) for (const f of s.fields) fieldById.set(f.id, f);

  for (const blk of splitBlocks(md)) {
    const field = fieldById.get(blk.id);
    if (!field) {
      warnings.push(`ไม่รู้จักฟิลด์ "${blk.id}" — ข้ามไป`);
      continue;
    }

    if (field.type === 'single_choice' || field.type === 'multi_choice') {
      const ticked: string[] = [];
      let otherText = '';
      for (const ln of blk.lines) {
        const om = ln.match(OPT_RE);
        if (!om || !TICKED_RE.test(ln)) continue;
        if (om[1] === OTHER_TOKEN) {
          const before = ln.split('<!--')[0];
          const idx = before.indexOf(':');
          otherText = idx >= 0 ? before.slice(idx + 1).replace(/_{2,}/g, '').trim() : '';
        } else {
          ticked.push(om[1]);
        }
      }
      const valid = ticked.filter((v) => field.options?.some((o) => o.value === v));
      const unknown = ticked.filter((v) => !valid.includes(v));
      if (unknown.length) warnings.push(`${field.id}: ตัวเลือกไม่ถูกต้อง (${unknown.join(', ')})`);

      if (field.type === 'single_choice') {
        if (valid.length > 1) warnings.push(`${field.id}: เลือกได้เพียง 1 ข้อ (ใช้ค่าแรก)`);
        if (valid.length) survey[field.id] = valid[0];
      } else if (valid.length || otherText) {
        survey[field.id] = { values: valid, other: otherText };
      }
    } else {
      const text = extractAnswer(blk.lines);
      if (text === '') continue;
      if (field.type === 'number') {
        const n = Number(text.replace(/,/g, ''));
        survey[field.id] = Number.isNaN(n) ? text : n;
      } else {
        survey[field.id] = text;
      }
    }
  }

  return { survey, warnings, filledCount: Object.keys(survey).length };
}
