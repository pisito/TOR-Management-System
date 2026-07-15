'use client';
import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Header from '../../../components/Header';
import { api, getToken, getUser } from '../../../lib/api';
import { ErrorReport } from '../../../lib/types';

export default function AdminErrorsPage() {
  const router = useRouter();
  const me = typeof window !== 'undefined' ? getUser() : null;
  const [reports, setReports] = useState<ErrorReport[]>([]);
  const [error, setError] = useState('');
  const [showResolved, setShowResolved] = useState(false);

  const load = useCallback(async () => {
    const r = await api<{ reports: ErrorReport[] }>('/api/error-reports');
    setReports(r.reports);
  }, []);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    if (me && me.role !== 'admin' && me.role !== 'superadmin') {
      router.replace('/reports');
      return;
    }
    load().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function toggleResolved(id: number, resolved: boolean) {
    try {
      await api(`/api/error-reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ resolved }),
      });
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  const visible = reports.filter((r) => showResolved || !r.resolved);
  const openCount = reports.filter((r) => !r.resolved).length;

  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h1 className="text-xl font-semibold">Error Reports</h1>
          <label className="flex items-center gap-2 text-sm text-slate-500">
            <input type="checkbox" checked={showResolved}
              onChange={(e) => setShowResolved(e.target.checked)} />
            Show resolved
          </label>
        </div>
        <p className="text-sm text-slate-500 mb-5">
          {openCount} open · {reports.length} total. Submitted by users (or anonymous visitors).
        </p>

        {error && <p className="text-sm text-rose-600 mb-3">{error}</p>}

        <div className="space-y-3">
          {visible.length === 0 && (
            <div className="card text-sm text-slate-500">No reports to show.</div>
          )}
          {visible.map((r) => (
            <div key={r.id} className={`card ${r.resolved ? 'opacity-60' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">{r.message}</p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                    <span>{new Date(r.created_at).toLocaleString()}</span>
                    {r.user_name ? (
                      <span>{r.user_name} ({r.user_role})</span>
                    ) : (
                      <span>anonymous</span>
                    )}
                    {r.email && <span>{r.email}</span>}
                    {r.page && <span>page: {r.page}</span>}
                  </div>
                </div>
                <button
                  className={`badge shrink-0 ${r.resolved ? 'bg-slate-200 text-slate-500' : 'bg-emerald-100 text-emerald-700'}`}
                  onClick={() => toggleResolved(r.id, !r.resolved)}
                  title="Toggle resolved">
                  {r.resolved ? 'resolved' : 'mark resolved'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
