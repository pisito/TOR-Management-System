'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Header from '../../../components/Header';
import { api, getToken } from '../../../lib/api';
import { Application } from '../../../lib/types';

export default function NewApplicationPage() {
  const router = useRouter();
  const [projectName, setProjectName] = useState('');
  const [customerOrg, setCustomerOrg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!getToken()) router.replace('/login');
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api<{ application: Application }>('/api/applications', {
        method: 'POST',
        body: JSON.stringify({ project_name: projectName, customer_org: customerOrg }),
      });
      router.push(`/applications/${res.application.id}`);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-2xl mx-auto px-4 py-6">
        <h1 className="text-xl font-semibold mb-4">New Application</h1>
        <form onSubmit={submit} className="card space-y-4">
          <div>
            <label className="label">ชื่อโครงการ (Project name)</label>
            <input className="input" value={projectName} required
              onChange={(e) => setProjectName(e.target.value)} />
          </div>
          <div>
            <label className="label">หน่วยงานลูกค้า (Customer organization)</label>
            <input className="input" value={customerOrg} required
              onChange={(e) => setCustomerOrg(e.target.value)} />
          </div>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={loading}>
              {loading ? 'Creating…' : 'Create & fill survey'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => router.back()}>
              Cancel
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
