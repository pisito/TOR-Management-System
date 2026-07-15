'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Header from '../../components/Header';
import { stageBadge } from '../../components/StageBar';
import { api, getToken, getUser } from '../../lib/api';
import { Application } from '../../lib/types';

export default function DashboardPage() {
  const router = useRouter();
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const user = typeof window !== 'undefined' ? getUser() : null;

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    api<{ applications: Application[] }>('/api/applications')
      .then((r) => setApps(r.applications))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [router]);

  const canCreate = user?.role === 'sales' || user?.role === 'admin';

  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-5">
          <h1 className="text-xl font-semibold">Applications</h1>
          {canCreate && (
            <Link href="/applications/new" className="btn-primary">
              + New Application
            </Link>
          )}
        </div>

        {loading && <p className="text-slate-500">Loading…</p>}
        {error && <p className="text-rose-600">{error}</p>}

        {!loading && apps.length === 0 && (
          <div className="card text-center text-slate-500">No applications yet.</div>
        )}

        <div className="grid gap-3">
          {apps.map((a) => (
            <Link key={a.id} href={`/applications/${a.id}`}
              className="card hover:border-indigo-300 transition-colors block">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-slate-800">{a.project_name}</p>
                  <p className="text-sm text-slate-500">{a.customer_org}</p>
                </div>
                <div className="text-right">
                  <span className={`badge ${stageBadge(a.current_stage)}`}>{a.current_stage}</span>
                  <p className="text-xs text-slate-400 mt-1">
                    by {a.created_by_name} · #{a.id}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
