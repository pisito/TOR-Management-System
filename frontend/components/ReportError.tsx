'use client';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { api } from '../lib/api';

// Lightweight "report an error" trigger + modal. Usable logged-out (login page)
// or logged-in; posts to the public /api/error-reports endpoint.
export default function ReportError({ defaultEmail = '' }: { defaultEmail?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(defaultEmail);
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setState('sending');
    try {
      await api('/api/error-reports', {
        method: 'POST',
        body: JSON.stringify({ message, email, page: pathname }),
      });
      setState('sent');
      setMessage('');
    } catch (err: any) {
      setError(err.message);
      setState('idle');
    }
  }

  function close() {
    setOpen(false);
    setState('idle');
    setError('');
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-slate-400 hover:text-slate-600 underline underline-offset-2"
      >
        Report an error
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-4"
          onClick={close}
        >
          <div
            className="w-full sm:max-w-md card rounded-b-none sm:rounded-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Report an error</h3>
              <button onClick={close} className="text-slate-400 hover:text-slate-600 text-xl leading-none">
                &times;
              </button>
            </div>

            {state === 'sent' ? (
              <div className="space-y-4">
                <p className="text-sm text-emerald-600">
                  Thanks — your report was sent to the administrators.
                </p>
                <button className="btn-secondary w-full" onClick={close}>Close</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <p className="text-xs text-slate-500">
                  Describe what went wrong. An admin will review it.
                </p>
                <div>
                  <label className="label">Your email (optional)</label>
                  <input
                    className="input"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">What happened?</label>
                  <textarea
                    className="input min-h-[96px]"
                    required
                    minLength={5}
                    placeholder="Steps you took and what you expected…"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </div>
                {error && <p className="text-sm text-rose-600">{error}</p>}
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary flex-1" onClick={close}>Cancel</button>
                  <button className="btn-primary flex-1" disabled={state === 'sending'}>
                    {state === 'sending' ? 'Sending…' : 'Send report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
