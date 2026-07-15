'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { getUser, clearSession, User } from '../lib/api';
import Logo from './Logo';

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    setUser(getUser());
  }, []);

  function logout() {
    clearSession();
    router.push('/login');
  }

  const links: { href: string; label: string }[] = [
    { href: '/reports', label: 'Progress' },
    { href: '/dashboard', label: 'Applications' },
  ];
  if (user?.role === 'superadmin') {
    links.push({ href: '/admin/users', label: 'Users' });
  }
  if (user?.role === 'admin' || user?.role === 'superadmin') {
    links.push({ href: '/admin/errors', label: 'Error Reports' });
  }

  return (
    <header className="bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-3 sm:gap-6 min-w-0">
          <Link href="/reports" className="flex items-center gap-2 font-semibold text-indigo-700">
            <Logo size={26} />
            <span className="hidden sm:inline">TOR-System</span>
          </Link>
          <nav className="flex items-center gap-3 sm:gap-4 text-sm overflow-x-auto">
            {links.map((l) => (
              <Link key={l.href} href={l.href}
                className={
                  'whitespace-nowrap ' +
                  (pathname === l.href || pathname.startsWith(l.href + '/')
                    ? 'text-indigo-700 font-medium'
                    : 'text-slate-500 hover:text-slate-800')
                }>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 text-sm">
          {user && (
            <>
              <span className="text-slate-500 hidden sm:inline">
                {user.name} <span className="badge bg-slate-100 text-slate-600">{user.role}</span>
              </span>
              <span className="badge bg-slate-100 text-slate-600 sm:hidden">{user.role}</span>
              <button onClick={logout} className="btn-secondary py-1">
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
