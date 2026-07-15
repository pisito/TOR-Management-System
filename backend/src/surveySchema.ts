// Structured definition of the Pre-Survey Questionnaire (แบบสำรวจความต้องการเบื้องต้น).
// Derived from Pre-survey-form-for-pui.md. Rendered dynamically by the frontend and
// used by the exporter to produce human-readable JSON / Markdown checkpoints.

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'single_choice'
  | 'multi_choice';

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
  allowOther?: boolean; // adds a free-text "other" companion answer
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

export const surveySchema: SurveySchema = {
  version: '1.0.0',
  title: 'แบบสำรวจความต้องการเบื้องต้นโครงการพัฒนาระบบ (Pre-Survey Questionnaire)',
  subtitle:
    'โครงการพัฒนาระบบ E-Catalog ประชาสัมพันธ์สินค้าประจำจังหวัด (Smart Digital Directory)',
  sections: [
    {
      id: 's1',
      title: 'ส่วนที่ 1: ข้อมูลพื้นฐานและวัตถุประสงค์โครงการ',
      description: 'Project Background & Objectives',
      fields: [
        {
          id: 'objectives',
          type: 'textarea',
          label: '1.1 วัตถุประสงค์หลักและเป้าหมายเชิงยุทธศาสตร์ของโครงการ',
          help: 'โปรดระบุเป้าหมายสำคัญที่หน่วยงานคาดหวังจากการพัฒนาระบบ',
          guideline:
            'เช่น สร้างย่านการค้าดิจิทัลส่งเสริม OTOP/วิสาหกิจชุมชน, กระตุ้นเศรษฐกิจฐานราก, สร้างแพลตฟอร์มรองรับการท่องเที่ยวเชิงวิถีชุมชน',
        },
        {
          id: 'legacy_status',
          type: 'single_choice',
          label: '1.2 ปัญหาหรือข้อจำกัดของระบบเดิม (Pain Points)',
          options: [
            { value: 'new', label: 'ยังไม่มีระบบเดิม (เริ่มพัฒนาใหม่ครั้งแรก)' },
            { value: 'replace', label: 'มีระบบเดิมแต่ต้องการพัฒนาใหม่/ทดแทน' },
          ],
        },
        {
          id: 'legacy_pain_points',
          type: 'multi_choice',
          label: 'ปัญหาของระบบเดิม (ถ้ามี, เลือกได้มากกว่า 1)',
          options: [
            { value: 'not_responsive', label: 'ระบบเดิมล้าสมัย ไม่รองรับมือถือ (Not Responsive)' },
            { value: 'no_analytics', label: 'ไม่สามารถเก็บสถิติ (Analytics) เพื่อรายงานผู้บริหาร' },
            { value: 'hard_update', label: 'ขั้นตอนอัปเดตข้อมูลยุ่งยาก พึ่งพาเจ้าหน้าที่ไอทีฝ่ายเดียว' },
            { value: 'no_search_map', label: 'ขาดระบบค้นหา/แผนที่เชื่อมโยงการท่องเที่ยว' },
          ],
          allowOther: true,
        },
        {
          id: 'legacy_notes',
          type: 'textarea',
          label: 'รายละเอียดปัญหาเพิ่มเติมที่ต้องการแก้ไขเป็นพิเศษ',
        },
        {
          id: 'target_audience',
          type: 'multi_choice',
          label: '1.3 กลุ่มผู้ใช้งานเป้าหมายหลัก (Target Audience)',
          options: [
            { value: 'tourists', label: 'นักท่องเที่ยวและประชาชนทั่วไป' },
            { value: 'b2b', label: 'ตัวแทนจำหน่าย/ผู้ประกอบการธุรกิจ (B2B Buyer)' },
            { value: 'gov_org', label: 'หน่วยงานภาครัฐและเอกชนต่างจังหวัด' },
          ],
          allowOther: true,
        },
      ],
    },
    {
      id: 's2',
      title: 'ส่วนที่ 2: ความพร้อมด้านข้อมูลและผู้ประกอบการ',
      description: 'Data & Vendor Readiness',
      fields: [
        {
          id: 'target_vendors',
          type: 'number',
          label: '2.1 จำนวนผู้ประกอบการ/ร้านค้าเป้าหมาย (Phase 1)',
          unit: 'ร้านค้า',
        },
        {
          id: 'target_products',
          type: 'number',
          label: 'จำนวนรายการสินค้าโดยรวม (Phase 1)',
          unit: 'รายการ',
        },
        {
          id: 'data_readiness',
          type: 'multi_choice',
          label: '2.2 สถานะและความพร้อมของฐานข้อมูลสินค้าในปัจจุบัน',
          options: [
            { value: 'digital_ready', label: 'มีข้อมูลดิจิทัลพร้อมใช้งานครบถ้วน (Excel/PDF/Drive)' },
            { value: 'partial', label: 'มีข้อมูลบางส่วน แต่รูปภาพ/รายละเอียดไม่ครบ' },
            { value: 'none', label: 'ยังไม่มีข้อมูลดิจิทัล ต้องลงพื้นที่เก็บใหม่' },
            { value: 'need_content_service', label: 'ต้องการบริการถ่ายภาพ/เขียนเนื้อหา (Content & Photography)' },
          ],
        },
        {
          id: 'data_notes',
          type: 'textarea',
          label: 'รายละเอียดเพิ่มเติมเกี่ยวกับสถานะข้อมูลและการนำเข้าข้อมูล',
        },
        {
          id: 'management_model',
          type: 'single_choice',
          label: '2.3 โมเดลการบริหารจัดการอัปเดตข้อมูล',
          options: [
            { value: 'self_service', label: 'โมเดล 1: ร้านค้าจัดการเอง + เจ้าหน้าที่อนุมัติ (Self-Service Vendor Portal)' },
            { value: 'admin_managed', label: 'โมเดล 2: เจ้าหน้าที่ราชการดูแลทั้งหมด (Admin-Managed)' },
            { value: 'hybrid', label: 'โมเดลผสม (Hybrid)' },
          ],
        },
        {
          id: 'training_needs',
          type: 'textarea',
          label: 'ความต้องการด้านการอบรม (Admin Training / Vendor Workshop) — ระบุจำนวนคน/วัน',
        },
      ],
    },
    {
      id: 's3',
      title: 'ส่วนที่ 3: ขอบเขตฟังก์ชันและการเชื่อมต่อระบบ',
      description: 'Functional & Technical Integration',
      fields: [
        {
          id: 'contact_channels',
          type: 'multi_choice',
          label: '3.1 ช่องทางการติดต่อ (Direct Contact Channels)',
          options: [
            { value: 'line', label: 'ปุ่มแชทผ่าน LINE (Deep Link / QR Code)' },
            { value: 'call', label: 'ปุ่มโทรสอบถามร้านค้า (Smart Click-to-Call)' },
            { value: 'marketplace', label: 'ลิงก์ไป Marketplace ภายนอก (Shopee/Lazada/TikTok Shop)' },
            { value: 'maps', label: 'แผนที่นำทาง (Google Maps Integration)' },
          ],
          allowOther: true,
        },
        {
          id: 'approval_workflow',
          type: 'single_choice',
          label: '3.2 โครงสร้างการตรวจสอบและอนุมัติข้อมูล (Approval Workflow)',
          options: [
            { value: 'single_tier', label: 'อนุมัติระดับเดียว (ร้านค้า → เจ้าหน้าที่จังหวัดอนุมัติ)' },
            { value: 'two_tier', label: 'อนุมัติ 2 ระดับ (ร้านค้า → อำเภอ → จังหวัด)' },
            { value: 'auto', label: 'อนุมัติอัตโนมัติ (ไม่แนะนำสำหรับภาครัฐ)' },
          ],
        },
        {
          id: 'approval_owner',
          type: 'text',
          label: 'ฝ่ายงาน/ตำแหน่งผู้รับผิดชอบในการดูแลอนุมัติข้อมูล',
        },
        {
          id: 'dashboard_kpi',
          type: 'multi_choice',
          label: '3.3 รายงานและสถิติสำหรับผู้บริหาร (Executive Dashboard & KPI)',
          options: [
            { value: 'total_visitors', label: 'สถิติผู้เข้าชมรวม (วัน/เดือน/ปี)' },
            { value: 'lead_gen', label: 'สถิติ Lead Generation (คลิกเบอร์โทร/แอด LINE/ไป Marketplace)' },
            { value: 'top_items', label: 'ร้านค้า/สินค้ายอดนิยม (Top 10 Most Viewed/Contacted)' },
            { value: 'top_keywords', label: 'คำค้นหายอดนิยม (Top Search Keywords)' },
            { value: 'by_district', label: 'สถิติแยกตามอำเภอ/หมวดหมู่' },
            { value: 'export_report', label: 'Export รายงานเป็น Excel/PDF' },
          ],
        },
        {
          id: 'dashboard_notes',
          type: 'textarea',
          label: 'ความต้องการพิเศษด้านสถิติและรายงาน',
        },
        {
          id: 'integration',
          type: 'multi_choice',
          label: '3.4 การเชื่อมต่อกับระบบภายนอก (System Integration)',
          options: [
            { value: 'standalone', label: 'ไม่ต้องเชื่อมต่อ เป็นระบบเอกเทศ (Standalone)' },
            { value: 'province_site', label: 'เชื่อมกับเว็บไซต์หลักของจังหวัด/เทศบาล (Widget)' },
            { value: 'other_system', label: 'เชื่อมกับระบบฐานข้อมูล/แอปพลิเคชันอื่น' },
          ],
        },
        {
          id: 'integration_notes',
          type: 'textarea',
          label: 'รายละเอียดระบบภายนอกที่ต้องการเชื่อมต่อ',
        },
      ],
    },
    {
      id: 's4',
      title: 'ส่วนที่ 4: มาตรฐานทางเทคนิคและความปลอดภัย',
      description: 'Security, Compliance & Infrastructure',
      fields: [
        {
          id: 'hosting',
          type: 'single_choice',
          label: '4.1 โครงสร้างพื้นฐานและเครื่องแม่ข่าย (Server & Hosting)',
          options: [
            { value: 'gdcc', label: 'คลาวด์ภาครัฐ (GDCC)' },
            { value: 'on_premise', label: 'เครื่องแม่ข่ายของหน่วยงานเอง (On-Premise)' },
            { value: 'public_cloud', label: 'คลาวด์เอกชน (AWS/GCP/Azure) — รวมค่าเช่าในงบ' },
          ],
        },
        {
          id: 'domain',
          type: 'text',
          label: 'โดเมนเนม (.go.th ที่มีอยู่ หรือ ต้องการให้จดใหม่)',
        },
        {
          id: 'security_standards',
          type: 'multi_choice',
          label: '4.2 มาตรฐานความปลอดภัยและการปฏิบัติตามกฎหมาย',
          options: [
            { value: 'pdpa', label: 'PDPA Compliance (Cookie Consent + Privacy Policy)' },
            { value: 'ssl', label: 'Web Security & SSL (HTTPS + OWASP Top 10)' },
            { value: 'audit_log', label: 'Audit Log (เก็บย้อนหลัง ≥ 90 วัน ตาม พ.ร.บ.คอมพิวเตอร์)' },
            { value: 'wcag', label: 'Web Accessibility (WCAG 2.1)' },
            { value: 'vapt', label: 'VA/PT — ทดสอบเจาะระบบพร้อมออกรายงานรับรอง' },
          ],
        },
        {
          id: 'security_notes',
          type: 'textarea',
          label: 'ข้อกำหนดด้านความปลอดภัย/มาตรฐานไอทีอื่นๆ ของหน่วยงาน',
        },
      ],
    },
    {
      id: 's5',
      title: 'ส่วนที่ 5: งบประมาณและแผนงานจัดซื้อจัดจ้าง',
      description: 'Budget & Procurement Timeline',
      fields: [
        {
          id: 'target_launch',
          type: 'text',
          label: '5.1 กำหนดการเปิดใช้งานจริง (Target Launch Date) — เดือน/พ.ศ.',
        },
        {
          id: 'dev_duration',
          type: 'text',
          label: 'กรอบระยะเวลาพัฒนาที่คาดหวัง (เช่น 60/90/120 วัน)',
        },
        {
          id: 'procurement_status',
          type: 'single_choice',
          label: '5.2 สถานะของงบประมาณและขั้นตอนจัดซื้อจัดจ้าง',
          options: [
            { value: 'survey', label: 'ระยะสำรวจ/สืบราคากลาง (ตั้งงบปีถัดไป)' },
            { value: 'approved', label: 'ได้รับอนุมัติงบแล้ว (จัดทำ TOR/สืบราคากลาง)' },
            { value: 'procuring', label: 'เตรียมเข้ากระบวนการจัดหา (e-Bidding/คัดเลือก/เฉพาะเจาะจง)' },
          ],
        },
        {
          id: 'budget_range',
          type: 'single_choice',
          label: 'กรอบงบประมาณโดยประมาณ',
          options: [
            { value: 'lt_500k', label: 'ไม่เกิน 500,000 บาท' },
            { value: '500k_1m', label: '500,000 – 1,000,000 บาท' },
            { value: '1m_2m', label: '1,000,000 – 2,000,000 บาท' },
            { value: 'gt_2m', label: 'มากกว่า 2,000,000 บาท' },
          ],
        },
      ],
    },
    {
      id: 's6',
      title: 'ส่วนที่ 6: ข้อมูลผู้ประสานงานของหน่วยงาน',
      description: 'Contact Information',
      fields: [
        { id: 'org_name', type: 'text', label: 'ชื่อหน่วยงาน' },
        { id: 'org_division', type: 'text', label: 'สำนัก / กอง / ฝ่าย' },
        { id: 'contact_name', type: 'text', label: 'ชื่อ-นามสกุล ผู้ประสานงานหลัก' },
        { id: 'contact_position', type: 'text', label: 'ตำแหน่ง' },
        { id: 'contact_phone', type: 'text', label: 'เบอร์โทรศัพท์ / มือถือ' },
        { id: 'contact_email', type: 'text', label: 'อีเมล (E-mail)' },
        { id: 'contact_line', type: 'text', label: 'LINE ID (ถ้าสะดวก)' },
        {
          id: 'presentation_pref',
          type: 'single_choice',
          label: 'รูปแบบการนัดนำเสนอโครงสร้างระบบ (Presentation)',
          options: [
            { value: 'onsite', label: 'เข้าพบที่สำนักงานหน่วยงาน' },
            { value: 'online', label: 'ประชุมออนไลน์ (Zoom / Microsoft Teams)' },
          ],
        },
      ],
    },
  ],
};

// Flatten helper for exporter/label lookups.
export function fieldLabel(sectionId: string, fieldId: string): string {
  const section = surveySchema.sections.find((s) => s.id === sectionId);
  const field = section?.fields.find((f) => f.id === fieldId);
  return field?.label ?? fieldId;
}
