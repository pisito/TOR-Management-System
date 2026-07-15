'use client';

const FLOW = [
  { key: 'interview', label: 'Interview' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Review' },
  { key: 'proposal', label: 'Proposal' },
  { key: 'finalized', label: 'Finalized' },
];

export function StageBar({ current }: { current: string }) {
  const isRejected = current === 'rejected';
  const currentIdx = FLOW.findIndex((s) => s.key === current);

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {FLOW.map((s, i) => {
        const done = !isRejected && i < currentIdx;
        const active = !isRejected && i === currentIdx;
        return (
          <div key={s.key} className="flex items-center">
            <span
              className={`badge ${
                active
                  ? 'bg-indigo-600 text-white'
                  : done
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {s.label}
            </span>
            {i < FLOW.length - 1 && <span className="mx-1 text-slate-300">→</span>}
          </div>
        );
      })}
      {isRejected && <span className="badge bg-rose-100 text-rose-700 ml-2">Rejected</span>}
    </div>
  );
}

export function stageBadge(stage: string) {
  const map: Record<string, string> = {
    interview: 'bg-slate-100 text-slate-600',
    submitted: 'bg-blue-100 text-blue-700',
    under_review: 'bg-amber-100 text-amber-700',
    proposal: 'bg-violet-100 text-violet-700',
    finalized: 'bg-emerald-100 text-emerald-700',
    rejected: 'bg-rose-100 text-rose-700',
  };
  return map[stage] || 'bg-slate-100 text-slate-600';
}
