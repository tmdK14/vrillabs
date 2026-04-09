import { useState } from 'react';
import Layout from '../components/Layout';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const STATUS_LABELS = {
  pending:  'Pending Review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export default function CheckPage() {
  const [submissionId, setSubmissionId] = useState('');
  const [loading, setLoading]           = useState(false);
  const [submission, setSubmission]     = useState(null);
  const [error, setError]               = useState(null);

  async function handleCheck(e) {
    e.preventDefault();
    setError(null);
    setSubmission(null);

    const id = submissionId.trim();
    if (!id) { setError('Submission ID is required.'); return; }

    setLoading(true);
    try {
      const res  = await fetch(`${API}/submission-status/${encodeURIComponent(id)}`);
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); }
      catch { throw new Error(`API unreachable — check backend URL`); }
      if (!res.ok) throw new Error(data.error || 'Not found');
      setSubmission(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout title="Check Status">
      <div className="mb-10">
        <p className="section-label mb-3">Submission Status</p>
        <h1 className="font-mono text-2xl font-bold tracking-tight text-text mb-3">
          Check Your Status
        </h1>
        <p className="text-muted text-sm max-w-lg">
          Enter the submission ID you received when you uploaded your bloodwork.
        </p>
      </div>

      <form onSubmit={handleCheck} className="space-y-4 max-w-lg">
        <div>
          <label className="section-label block mb-2" htmlFor="sub-id">
            Submission ID
          </label>
          <input
            id="sub-id"
            type="text"
            className="input-field font-mono text-xs"
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            value={submissionId}
            onChange={(e) => setSubmissionId(e.target.value)}
            disabled={loading}
            autoComplete="off"
          />
        </div>

        {error && (
          <p className="font-mono text-xs text-red-400 bg-[#1a0a0a] border border-red-900/40 rounded-sm px-3 py-2">
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? 'Looking up…' : 'Check Status'}
        </button>
      </form>

      {submission && (
        <div className="card px-5 py-5 mt-8 max-w-lg space-y-4">
          <div className="flex items-center justify-between">
            <p className="section-label">Result</p>
            <span className={`badge badge-${submission.status}`}>
              {STATUS_LABELS[submission.status] || submission.status}
            </span>
          </div>

          <div className="space-y-2 text-sm">
            <Row label="ID"          value={submission.id} mono />
            <Row label="Submitted"   value={fmt(submission.created_at)} />
            {submission.reviewed_at && (
              <Row label="Reviewed"  value={fmt(submission.reviewed_at)} />
            )}
          </div>

          {submission.status === 'approved' && (
            <div className="bg-[#0a1a0a] border border-green-900/40 rounded-sm px-3 py-2">
              <p className="font-mono text-xs text-green-400">
                Your Discord role has been assigned. Welcome to VRIL.
              </p>
            </div>
          )}
          {submission.status === 'rejected' && (
            <div className="bg-[#1a0a0a] border border-red-900/40 rounded-sm px-3 py-2">
              <p className="font-mono text-xs text-red-400">
                Your submission was not approved. You may resubmit with updated bloodwork.
              </p>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}

function Row({ label, value, mono = false }) {
  return (
    <div className="flex gap-3">
      <span className="text-faint w-24 flex-shrink-0 text-xs">{label}</span>
      <span className={`text-text text-xs break-all ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  );
}

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
