'use client';
import Link from 'next/link';
import Logo from '../../components/Logo';

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center gap-2 mb-6">
          <Logo size={48} />
          <h1 className="text-xl font-bold text-indigo-700">Forgot your password?</h1>
        </div>
        <div className="card space-y-4 text-sm text-slate-600">
          <p>
            Passwords are managed by your organization&apos;s <strong>Super Admin</strong>. For
            security, this system does not send automated reset emails.
          </p>
          <p>To regain access:</p>
          <ol className="list-decimal list-inside space-y-1 text-slate-600">
            <li>Contact your Super Admin (system administrator).</li>
            <li>Ask them to reset your password from the <strong>Users</strong> management screen.</li>
            <li>Sign in with the new password they provide, then change it if needed.</li>
          </ol>
          <Link href="/login" className="btn-primary w-full">Back to sign in</Link>
        </div>
      </div>
    </div>
  );
}
