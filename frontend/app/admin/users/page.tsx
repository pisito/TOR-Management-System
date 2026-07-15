'use client';
import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Header from '../../../components/Header';
import { api, getToken, getUser } from '../../../lib/api';
import { ManagedUser, RoleDef } from '../../../lib/types';

export default function AdminUsersPage() {
  const router = useRouter();
  const me = typeof window !== 'undefined' ? getUser() : null;
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  // create form
  const [nu, setNu] = useState({ name: '', email: '', role: 'sales', password: '' });

  const load = useCallback(async () => {
    const [u, r] = await Promise.all([
      api<{ users: ManagedUser[] }>('/api/users'),
      api<{ roles: RoleDef[] }>('/api/roles'),
    ]);
    setUsers(u.users);
    setRoles(r.roles);
  }, []);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    if (me && me.role !== 'superadmin') {
      router.replace('/reports');
      return;
    }
    load().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  function flash(text: string) {
    setMsg(text);
    setError('');
    setTimeout(() => setMsg(''), 2500);
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/api/users', { method: 'POST', body: JSON.stringify(nu) });
      setNu({ name: '', email: '', role: 'sales', password: '' });
      flash('User created');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function updateUser(id: number, patch: Record<string, any>) {
    try {
      await api(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      flash('Updated');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function resetPassword(id: number) {
    const pw = window.prompt('New password (min 6 chars):');
    if (!pw) return;
    try {
      await api(`/api/users/${id}/password`, { method: 'POST', body: JSON.stringify({ password: pw }) });
      flash('Password reset');
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function removeUser(id: number, name: string) {
    if (!window.confirm(`Delete account "${name}"? This cannot be undone.`)) return;
    try {
      await api(`/api/users/${id}`, { method: 'DELETE' });
      flash('Deleted');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-6xl mx-auto px-4 py-6">
        <h1 className="text-xl font-semibold mb-1">Account &amp; Role Management</h1>
        <p className="text-sm text-slate-500 mb-5">Super admin only — create accounts and assign roles.</p>

        {msg && <p className="text-sm text-emerald-600 mb-3">{msg}</p>}
        {error && <p className="text-sm text-rose-600 mb-3">{error}</p>}

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 card overflow-x-auto">
            <h3 className="font-semibold mb-3">Accounts ({users.length})</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400">
                  <th className="py-2">Name / Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-slate-100 align-top">
                    <td className="py-2">
                      <p className="font-medium text-slate-700">{u.name}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-2">
                      <select className="input py-1 text-xs max-w-[140px]" value={u.role}
                        onChange={(e) => updateUser(u.id, { role: e.target.value })}>
                        {roles.map((r) => (
                          <option key={r.key} value={r.key}>{r.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2">
                      <button
                        className={`badge ${u.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}
                        onClick={() => updateUser(u.id, { active: !u.active })}
                        title="Toggle active">
                        {u.active ? 'active' : 'disabled'}
                      </button>
                    </td>
                    <td className="py-2">
                      <div className="flex gap-2 justify-end">
                        <button className="text-xs text-indigo-600 hover:underline"
                          onClick={() => resetPassword(u.id)}>reset pw</button>
                        {me?.id !== u.id && (
                          <button className="text-xs text-rose-600 hover:underline"
                            onClick={() => removeUser(u.id, u.name)}>delete</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-6">
            <form onSubmit={createUser} className="card space-y-3">
              <h3 className="font-semibold">Create account</h3>
              <input className="input" placeholder="Full name" value={nu.name} required
                onChange={(e) => setNu({ ...nu, name: e.target.value })} />
              <input className="input" type="email" placeholder="Email" value={nu.email} required
                onChange={(e) => setNu({ ...nu, email: e.target.value })} />
              <select className="input" value={nu.role}
                onChange={(e) => setNu({ ...nu, role: e.target.value })}>
                {roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
              </select>
              <input className="input" type="password" placeholder="Password (min 6)" value={nu.password}
                required minLength={6} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
              <button className="btn-primary w-full">Create</button>
            </form>

            <div className="card">
              <h3 className="font-semibold mb-2">Role definitions</h3>
              <div className="space-y-2">
                {roles.map((r) => (
                  <div key={r.key} className="text-sm">
                    <span className="badge bg-indigo-100 text-indigo-700">{r.label}</span>
                    <p className="text-xs text-slate-500 mt-0.5">{r.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
