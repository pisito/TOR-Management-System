'use client';
import { Field, Section, SurveySchema } from '../lib/types';

type Values = Record<string, any>;

function FieldInput({
  field,
  value,
  onChange,
  disabled,
}: {
  field: Field;
  value: any;
  onChange: (v: any) => void;
  disabled?: boolean;
}) {
  if (field.type === 'text') {
    return (
      <input className="input" value={value ?? ''} disabled={disabled}
        onChange={(e) => onChange(e.target.value)} />
    );
  }
  if (field.type === 'textarea') {
    return (
      <textarea className="input min-h-[90px]" value={value ?? ''} disabled={disabled}
        onChange={(e) => onChange(e.target.value)} />
    );
  }
  if (field.type === 'number') {
    return (
      <div className="flex items-center gap-2">
        <input type="number" className="input max-w-[200px]" value={value ?? ''} disabled={disabled}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
        {field.unit && <span className="text-sm text-slate-500">{field.unit}</span>}
      </div>
    );
  }
  if (field.type === 'single_choice') {
    return (
      <div className="space-y-1.5">
        {field.options?.map((o) => (
          <label key={o.value} className="flex items-start gap-2 text-sm">
            <input type="radio" name={field.id} className="mt-1" disabled={disabled}
              checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    );
  }
  // multi_choice
  const cur = value && typeof value === 'object' ? value : { values: [], other: '' };
  const values: string[] = cur.values || [];
  const toggle = (v: string) => {
    const next = values.includes(v) ? values.filter((x) => x !== v) : [...values, v];
    onChange({ ...cur, values: next });
  };
  return (
    <div className="space-y-1.5">
      {field.options?.map((o) => (
        <label key={o.value} className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" disabled={disabled}
            checked={values.includes(o.value)} onChange={() => toggle(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
      {field.allowOther && (
        <input className="input mt-1" placeholder="อื่นๆ (โปรดระบุ)" disabled={disabled}
          value={cur.other ?? ''} onChange={(e) => onChange({ ...cur, other: e.target.value })} />
      )}
    </div>
  );
}

export default function SurveyForm({
  schema,
  values,
  onChange,
  disabled,
}: {
  schema: SurveySchema;
  values: Values;
  onChange: (values: Values) => void;
  disabled?: boolean;
}) {
  const set = (id: string, v: any) => onChange({ ...values, [id]: v });

  return (
    <div className="space-y-6">
      {schema.sections.map((section: Section) => (
        <div key={section.id} className="card">
          <h3 className="text-base font-semibold text-slate-800">{section.title}</h3>
          {section.description && (
            <p className="text-xs text-slate-500 mb-4">{section.description}</p>
          )}
          <div className="space-y-5">
            {section.fields.map((field) => (
              <div key={field.id}>
                <label className="label">{field.label}</label>
                {field.help && <p className="text-xs text-slate-500 mb-1">{field.help}</p>}
                <FieldInput field={field} value={values[field.id]} disabled={disabled}
                  onChange={(v) => set(field.id, v)} />
                {field.guideline && (
                  <p className="text-xs text-slate-400 mt-1">💡 {field.guideline}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
