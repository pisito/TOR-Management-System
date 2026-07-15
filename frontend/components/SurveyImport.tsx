'use client';
import { useRef, useState } from 'react';
import { api, downloadSurveyTemplate } from '../lib/api';

interface ParseResult {
  survey: Record<string, any>;
  warnings: string[];
  filledCount: number;
}

// Lets a sales officer download a fill-in Markdown template, complete it offline,
// then import it to prefill the survey form (they review, then Save survey).
export default function SurveyImport({
  onImport,
}: {
  onImport: (survey: Record<string, any>) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg('');
    setError('');
    setWarnings([]);
    try {
      const text = await file.text();
      const r = await api<ParseResult>('/api/survey-template/parse', {
        method: 'POST',
        body: JSON.stringify({ markdown: text }),
      });
      onImport(r.survey);
      setMsg(
        r.filledCount > 0
          ? `นำเข้า ${r.filledCount} คำตอบแล้ว — ตรวจสอบด้านล่างแล้วกด “Save survey”`
          : 'ไม่พบคำตอบในไฟล์ (ตรวจสอบว่ากรอกและติ๊ก [x] แล้ว)'
      );
      setWarnings(r.warnings);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="card bg-slate-50 border-dashed space-y-2">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="font-medium text-sm">Prefill from a file (Markdown template)</p>
          <p className="text-xs text-slate-500">
            ดาวน์โหลดเทมเพลต กรอกในไฟล์ (ข้อความ/ติ๊ก [x]) แล้วนำเข้าเพื่อกรอกฟอร์มอัตโนมัติ
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button type="button" className="btn-secondary py-1"
            onClick={() => downloadSurveyTemplate().catch((e) => setError(e.message))}>
            ⬇ Template
          </button>
          <button type="button" className="btn-primary py-1" disabled={busy}
            onClick={() => inputRef.current?.click()}>
            {busy ? 'Importing…' : '⬆ Import .md'}
          </button>
          <input ref={inputRef} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain"
            className="hidden" onChange={onFile} />
        </div>
      </div>
      {msg && <p className="text-xs text-emerald-700">{msg}</p>}
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {warnings.length > 0 && (
        <ul className="text-xs text-amber-600 list-disc list-inside">
          {warnings.map((w, i) => <li key={i}>{w}</li>)}
        </ul>
      )}
    </div>
  );
}
