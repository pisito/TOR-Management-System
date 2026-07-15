'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Header from '../../../components/Header';
import SurveyForm from '../../../components/SurveyForm';
import SurveyImport from '../../../components/SurveyImport';
import { StageBar, stageBadge } from '../../../components/StageBar';
import { api, getToken, getUser, downloadExport } from '../../../lib/api';
import {
  Application, Checkpoint, Review, Proposal, SurveySchema, StageDef,
} from '../../../lib/types';

interface DetailResponse {
  application: Application;
  checkpoints: Checkpoint[];
  reviews: Review[];
  proposals: Proposal[];
}

export default function ApplicationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const user = typeof window !== 'undefined' ? getUser() : null;

  const [schema, setSchema] = useState<SurveySchema | null>(null);
  const [stages, setStages] = useState<StageDef[]>([]);
  const [transitions, setTransitions] = useState<Record<string, string[]>>({});
  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [survey, setSurvey] = useState<Record<string, any>>({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const d = await api<DetailResponse>(`/api/applications/${id}`);
    setDetail(d);
    setSurvey(d.application.survey_data || {});
  }, [id]);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    api<{ schema: SurveySchema; stages: StageDef[]; transitions: Record<string, string[]> }>(
      '/api/survey-schema'
    ).then((r) => {
      setSchema(r.schema);
      setStages(r.stages);
      setTransitions(r.transitions);
    });
    load().catch((e) => setError(e.message));
  }, [id, load, router]);

  if (error) return <Shell><p className="text-rose-600">{error}</p></Shell>;
  if (!detail || !schema) return <Shell><p className="text-slate-500">Loading…</p></Shell>;

  const app = detail.application;
  const isEditor = user?.role === 'sales' || user?.role === 'admin';
  const isReviewer = user?.role === 'reviewer' || user?.role === 'admin';
  const canEditSurvey = isEditor && app.current_stage === 'interview';

  const nextStages = (transitions[app.current_stage] || []).map(
    (key) => stages.find((s) => s.key === key)!
  );
  const canAdvanceTo = (s: StageDef) => s.advanceRoles.includes(user?.role || '');

  async function saveSurvey() {
    setMsg('');
    try {
      await api(`/api/applications/${id}/survey`, {
        method: 'PUT',
        body: JSON.stringify({ survey_data: survey }),
      });
      setMsg('บันทึกแบบสำรวจแล้ว (saved)');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function advance(to: string, note?: string) {
    setMsg('');
    try {
      await api(`/api/applications/${id}/advance`, {
        method: 'POST',
        body: JSON.stringify({ to, note }),
      });
      setMsg(`Moved to ${to}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <Shell>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h1 className="text-xl font-semibold">{app.project_name}</h1>
          <p className="text-sm text-slate-500">{app.customer_org} · #{app.id}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => downloadExport(id, 'json')}>
            ⬇ JSON
          </button>
          <button className="btn-secondary" onClick={() => downloadExport(id, 'md')}>
            ⬇ Markdown
          </button>
        </div>
      </div>

      <div className="card mb-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <StageBar current={app.current_stage} />
          <span className={`badge ${stageBadge(app.current_stage)}`}>status: {app.status}</span>
        </div>
        {nextStages.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {nextStages.map((s) => (
              <button key={s.key}
                className={s.key === 'rejected' ? 'btn-danger' : 'btn-primary'}
                disabled={!canAdvanceTo(s)}
                title={canAdvanceTo(s) ? '' : `Requires role: ${s.advanceRoles.join('/')}`}
                onClick={() => advance(s.key)}>
                → {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {msg && <p className="text-sm text-emerald-600 mb-3">{msg}</p>}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">แบบสำรวจ (Survey)</h2>
            {canEditSurvey && (
              <button className="btn-primary" onClick={saveSurvey}>Save survey</button>
            )}
          </div>
          {!canEditSurvey && (
            <p className="text-xs text-slate-500">
              {app.current_stage === 'interview'
                ? 'อ่านอย่างเดียว (read-only for your role)'
                : 'แบบสำรวจถูกล็อกหลังส่งใบสมัคร (locked after submission)'}
            </p>
          )}
          {canEditSurvey && (
            <SurveyImport onImport={(s) => setSurvey((prev) => ({ ...prev, ...s }))} />
          )}
          <SurveyForm schema={schema} values={survey} onChange={setSurvey}
            disabled={!canEditSurvey} />
        </div>

        <div className="space-y-6">
          <ReviewPanel appId={id} reviews={detail.reviews} canReview={isReviewer} onDone={load} />
          <ProposalPanel appId={id} proposals={detail.proposals} canAdd={isReviewer} onDone={load} />
          <CheckpointPanel appId={id} checkpoints={detail.checkpoints} />
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}

function ReviewPanel({
  appId, reviews, canReview, onDone,
}: { appId: number; reviews: Review[]; canReview: boolean; onDone: () => void }) {
  const [decision, setDecision] = useState('approve');
  const [comments, setComments] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api(`/api/applications/${appId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ decision, comments }),
      });
      setComments('');
      await onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h3 className="font-semibold mb-3">Board / Stakeholder Reviews</h3>
      <div className="space-y-2 mb-3">
        {reviews.length === 0 && <p className="text-xs text-slate-400">No reviews yet.</p>}
        {reviews.map((r) => (
          <div key={r.id} className="text-sm border-l-2 border-slate-200 pl-2">
            <span className={`badge ${
              r.decision === 'approve' ? 'bg-emerald-100 text-emerald-700'
              : r.decision === 'reject' ? 'bg-rose-100 text-rose-700'
              : 'bg-amber-100 text-amber-700'}`}>{r.decision}</span>
            <span className="text-slate-500"> — {r.reviewer}</span>
            {r.comments && <p className="text-slate-600">{r.comments}</p>}
          </div>
        ))}
      </div>
      {canReview && (
        <div className="space-y-2 border-t pt-3">
          <select className="input" value={decision} onChange={(e) => setDecision(e.target.value)}>
            <option value="approve">approve</option>
            <option value="request_changes">request_changes</option>
            <option value="reject">reject</option>
          </select>
          <textarea className="input" placeholder="Comments" value={comments}
            onChange={(e) => setComments(e.target.value)} />
          <button className="btn-primary w-full" disabled={busy} onClick={submit}>
            Add review
          </button>
        </div>
      )}
    </div>
  );
}

function ProposalPanel({
  appId, proposals, canAdd, onDone,
}: { appId: number; proposals: Proposal[]; canAdd: boolean; onDone: () => void }) {
  const [summary, setSummary] = useState('');
  const [budget, setBudget] = useState('');
  const [timeline, setTimeline] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api(`/api/applications/${appId}/proposals`, {
        method: 'POST',
        body: JSON.stringify({
          summary,
          estimated_budget: budget ? Number(budget) : null,
          timeline_days: timeline ? Number(timeline) : null,
        }),
      });
      setSummary(''); setBudget(''); setTimeline('');
      await onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h3 className="font-semibold mb-3">Proposals</h3>
      <div className="space-y-2 mb-3">
        {proposals.length === 0 && <p className="text-xs text-slate-400">No proposals yet.</p>}
        {proposals.map((p) => (
          <div key={p.id} className="text-sm border-l-2 border-violet-200 pl-2">
            <p className="text-slate-700">{p.summary}</p>
            <p className="text-xs text-slate-500">
              {p.estimated_budget != null && <>฿{p.estimated_budget} · </>}
              {p.timeline_days != null && <>{p.timeline_days} days</>}
            </p>
          </div>
        ))}
      </div>
      {canAdd && (
        <div className="space-y-2 border-t pt-3">
          <textarea className="input" placeholder="Proposal summary" value={summary}
            onChange={(e) => setSummary(e.target.value)} />
          <input className="input" placeholder="Estimated budget (THB)" value={budget}
            onChange={(e) => setBudget(e.target.value)} />
          <input className="input" placeholder="Timeline (days)" value={timeline}
            onChange={(e) => setTimeline(e.target.value)} />
          <button className="btn-primary w-full" disabled={busy} onClick={submit}>
            Add proposal
          </button>
        </div>
      )}
    </div>
  );
}

function CheckpointPanel({
  appId, checkpoints,
}: { appId: number; checkpoints: Checkpoint[] }) {
  return (
    <div className="card">
      <h3 className="font-semibold mb-3">Stage Checkpoints</h3>
      {checkpoints.length === 0 && (
        <p className="text-xs text-slate-400">No checkpoints yet. Advancing a stage creates one.</p>
      )}
      <div className="space-y-3">
        {checkpoints.map((c) => (
          <div key={c.id} className="text-sm border-l-2 border-indigo-200 pl-2">
            <div className="flex items-center justify-between">
              <span className={`badge ${stageBadge(c.stage)}`}>{c.stage}</span>
              <span className="text-xs text-slate-400">
                {new Date(c.created_at).toLocaleString()}
              </span>
            </div>
            <p className="text-xs text-slate-500">{c.action} · {c.actor}</p>
            {c.note && <p className="text-xs text-slate-600">{c.note}</p>}
            <div className="flex gap-2 mt-1">
              <button className="text-xs text-indigo-600 hover:underline"
                onClick={() => downloadExport(appId, 'json', c.id)}>JSON</button>
              <button className="text-xs text-indigo-600 hover:underline"
                onClick={() => downloadExport(appId, 'md', c.id)}>MD</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
