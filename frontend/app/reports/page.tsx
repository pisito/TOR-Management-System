'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Header from '../../components/Header';
import { stageBadge } from '../../components/StageBar';
import { api, getToken, getUser } from '../../lib/api';
import { Metrics } from '../../lib/types';

const STAGE_ORDER = [
  { key: 'interview', label: 'Interview' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'proposal', label: 'Proposal' },
  { key: 'finalized', label: 'Finalized' },
  { key: 'rejected', label: 'Rejected' },
];

function StatCard({ label, value, tone = 'slate' }: { label: string; value: number | string; tone?: string }) {
  const tones: Record<string, string> = {
    slate: 'text-slate-800',
    indigo: 'text-indigo-700',
    amber: 'text-amber-600',
    violet: 'text-violet-700',
    emerald: 'text-emerald-600',
    rose: 'text-rose-600',
  };
  return (
    <div className="card">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-2xl font-semibold ${tones[tone]}`}>{value}</p>
    </div>
  );
}

function Funnel({ counts, total }: { counts: Record<string, number>; total: number }) {
  const max = Math.max(1, ...STAGE_ORDER.map((s) => counts[s.key] || 0));
  return (
    <div className="card">
      <h3 className="font-semibold mb-3">Stage funnel</h3>
      <div className="space-y-2">
        {STAGE_ORDER.map((s) => {
          const n = counts[s.key] || 0;
          return (
            <div key={s.key} className="flex items-center gap-3">
              <span className="w-28 text-xs text-slate-500">{s.label}</span>
              <div className="flex-1 bg-slate-100 rounded h-5 overflow-hidden">
                <div className="h-5 bg-indigo-500 rounded" style={{ width: `${(n / max) * 100}%` }} />
              </div>
              <span className="w-8 text-right text-sm font-medium">{n}</span>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-slate-400 mt-3">Total applications: {total}</p>
    </div>
  );
}

export default function ReportsPage() {
  const router = useRouter();
  const [m, setM] = useState<Metrics | null>(null);
  const [error, setError] = useState('');
  const user = typeof window !== 'undefined' ? getUser() : null;

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    api<Metrics>('/api/dashboard/metrics')
      .then(setM)
      .catch((e) => setError(e.message));
  }, [router]);

  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-xl font-semibold">Progress Dashboard</h1>
          <span className="badge bg-slate-100 text-slate-600">
            {m ? `${m.role} · ${m.scope === 'own' ? 'your applications' : 'all applications'}` : ''}
          </span>
        </div>
        <p className="text-sm text-slate-500 mb-5">
          Role-centric view of the TOR pipeline.
        </p>

        {error && <p className="text-rose-600">{error}</p>}
        {!m && !error && <p className="text-slate-500">Loading…</p>}

        {m && (
          <div className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Funnel counts={m.stageCounts} total={m.total} />
              <RoleFocus metrics={m} />
            </div>

            <div className="card">
              <h3 className="font-semibold mb-3">Recent activity</h3>
              {m.recentActivity.length === 0 && (
                <p className="text-xs text-slate-400">No stage transitions yet.</p>
              )}
              <div className="space-y-2">
                {m.recentActivity.map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className={`badge ${stageBadge(a.stage)}`}>{a.stage}</span>
                      <Link href={`/applications/${a.application_id}`}
                        className="text-indigo-600 hover:underline">
                        {a.project_name}
                      </Link>
                      <span className="text-slate-400 text-xs">· {a.actor}</span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(a.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function RoleFocus({ metrics }: { metrics: Metrics }) {
  const f = metrics.focus;

  if (metrics.role === 'sales') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Drafts (interview)" value={f.drafts ?? 0} tone="slate" />
          <StatCard label="Awaiting board" value={f.awaitingBoard ?? 0} tone="amber" />
          <StatCard label="Won (finalized)" value={f.won ?? 0} tone="emerald" />
        </div>
        <div className="card">
          <h3 className="font-semibold mb-3">Needs your attention</h3>
          {(!f.needsAttention || f.needsAttention.length === 0) && (
            <p className="text-xs text-slate-400">Nothing flagged. 🎉</p>
          )}
          <div className="space-y-2">
            {f.needsAttention?.map((a: any) => (
              <Link key={a.id} href={`/applications/${a.id}`}
                className="block text-sm border-l-2 border-rose-300 pl-2 hover:bg-slate-50">
                <span className="badge bg-rose-100 text-rose-700">{a.decision}</span>{' '}
                <span className="text-slate-700">{a.project_name}</span>
                {a.comments && <p className="text-xs text-slate-500">{a.comments}</p>}
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (metrics.role === 'reviewer') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Awaiting review" value={f.awaitingReview ?? 0} tone="amber" />
          <StatCard label="In proposal" value={f.inProposal ?? 0} tone="violet" />
          <StatCard label="Finalized" value={f.finalized ?? 0} tone="emerald" />
        </div>
        <div className="card">
          <h3 className="font-semibold mb-3">Review queue (oldest first)</h3>
          {(!f.queue || f.queue.length === 0) && (
            <p className="text-xs text-slate-400">Queue is empty.</p>
          )}
          <div className="space-y-2">
            {f.queue?.map((a: any) => (
              <Link key={a.id} href={`/applications/${a.id}`}
                className="flex items-center justify-between text-sm hover:bg-slate-50 px-1 py-0.5 rounded">
                <span className="text-slate-700">{a.project_name}
                  <span className="text-slate-400 text-xs"> · {a.customer_org}</span>
                </span>
                <span className={`badge ${stageBadge(a.current_stage)}`}>{a.current_stage}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // admin / superadmin
  return (
    <div className="space-y-4">
      <div className="card">
        <h3 className="font-semibold mb-3">Throughput by owner</h3>
        {(!f.perSales || f.perSales.length === 0) && (
          <p className="text-xs text-slate-400">No applications yet.</p>
        )}
        <table className="w-full text-sm">
          {f.perSales?.length > 0 && (
            <thead>
              <tr className="text-left text-xs text-slate-400">
                <th className="py-1">Owner</th><th>Total</th><th>Active</th>
                <th>Finalized</th><th>Rejected</th>
              </tr>
            </thead>
          )}
          <tbody>
            {f.perSales?.map((r: any) => (
              <tr key={r.name} className="border-t border-slate-100">
                <td className="py-1">{r.name}</td>
                <td>{r.total}</td>
                <td>{r.active}</td>
                <td className="text-emerald-600">{r.finalized}</td>
                <td className="text-rose-600">{r.rejected}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {metrics.role === 'superadmin' && f.usersByRole && (
        <div className="card">
          <h3 className="font-semibold mb-3">Accounts by role</h3>
          <div className="grid grid-cols-2 gap-2">
            {f.usersByRole.map((r: any) => (
              <div key={r.role} className="flex justify-between text-sm border-b border-slate-100 py-1">
                <span className="text-slate-600">{r.role}</span>
                <span>{r.active}/{r.n} active</span>
              </div>
            ))}
          </div>
          <Link href="/admin/users" className="btn-secondary mt-3 inline-flex">Manage accounts →</Link>
        </div>
      )}
    </div>
  );
}
