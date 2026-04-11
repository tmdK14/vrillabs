import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const STATUS_LABELS = {
  pending:  'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

// ── Auth gate ─────────────────────────────────────────────────────────────────

function useAdminAuth() {
  const [secret, setSecret]       = useState('');
  const [authed, setAuthed]       = useState(false);
  const [authError, setAuthError] = useState(null);
  const [input, setInput]         = useState('');

  function login(e) {
    e.preventDefault();
    if (!input.trim()) { setAuthError('Enter the admin secret.'); return; }
    setSecret(input.trim());
    setAuthed(true);
    setAuthError(null);
  }

  function logout() {
    setSecret('');
    setAuthed(false);
    setInput('');
  }

  return { authed, secret, input, setInput, authError, login, logout };
}

// ── Admin dashboard ───────────────────────────────────────────────────────────

export default function AdminPage() {
  const auth = useAdminAuth();

  if (!auth.authed) {
    return <LoginScreen auth={auth} />;
  }
  return <Dashboard secret={auth.secret} onLogout={auth.logout} />;
}

// ── Login screen ──────────────────────────────────────────────────────────────

function LoginScreen({ auth }) {
  return (
    <>
      <Head><title>Admin — VRIL</title><link rel="icon" type="image/png" href="/logo.png" /></Head>
      <div className="min-h-screen bg-bg flex items-center justify-center px-4">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <p className="font-mono text-[9.5px] font-bold tracking-[0.16em] uppercase text-faint mb-2">
              Admin Portal
            </p>
            <h1 className="font-mono text-xl font-bold text-text">VRIL Dashboard</h1>
          </div>

          <form onSubmit={auth.login} className="card px-6 py-6 space-y-4">
            <div>
              <label className="font-mono text-[9.5px] font-bold tracking-[0.16em] uppercase text-faint block mb-2"
                     htmlFor="admin-secret">
                Admin Secret
              </label>
              <input
                id="admin-secret"
                type="password"
                className="input-field"
                placeholder="Enter admin secret"
                value={auth.input}
                onChange={(e) => auth.setInput(e.target.value)}
                autoFocus
              />
            </div>

            {auth.authError && (
              <p className="font-mono text-xs text-red-400">{auth.authError}</p>
            )}

            <button type="submit" className="btn-primary w-full">
              Authenticate
            </button>
          </form>

          <p className="text-center font-mono text-[9px] text-faint mt-6 tracking-widest uppercase">
            VRIL — Transcend the Threshold
          </p>
        </div>
      </div>
    </>
  );
}

// ── Main dashboard ────────────────────────────────────────────────────────────

function Dashboard({ secret, onLogout }) {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [selected, setSelected]       = useState(null); // { submission, viewUrl }
  const [actionLoading, setActionLoading] = useState(null); // submission id
  const [filter, setFilter]           = useState('all');
  const [toast, setToast]             = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [checked, setChecked]         = useState(new Set()); // selected submission ids
  const [deleting, setDeleting]       = useState(false);

  const headers = { Authorization: `Bearer ${secret}` };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${API}/admin/submissions`, { headers });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) { onLogout(); return; }
        throw new Error(data.error || 'Failed to load submissions');
      }
      setSubmissions(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secret]);

  useEffect(() => { load(); }, [load]);

  async function openFile(submission) {
    try {
      const res  = await fetch(`${API}/admin/submission/${submission.id}/view-url`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSelected({ submission, viewUrl: data.url });
    } catch (err) {
      showToast(`Could not fetch file URL: ${err.message}`, 'error');
    }
  }

  async function action(id, endpoint) {
    setActionLoading(id);
    try {
      const res  = await fetch(`${API}/admin/${endpoint}/${id}`, { method: 'POST', headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (data.discord_warning) {
        showToast(`Done — but: ${data.discord_warning}`, 'warn');
      } else {
        showToast(
          endpoint === 'approve' ? 'Approved & Discord role assigned.' : 'Submission rejected.',
          'ok'
        );
      }

      setSubmissions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: data.status, reviewed_at: data.reviewed_at } : s))
      );
      if (selected?.submission.id === id) {
        setSelected((prev) => ({ ...prev, submission: { ...prev.submission, status: data.status } }));
      }
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    } finally {
      setActionLoading(null);
    }
  }

  async function handleDownloadAll() {
    setDownloading(true);
    try {
      const res = await fetch(`${API}/admin/download-all`, { headers });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Download failed');
      }
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `vril-bloodwork-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(`Download failed: ${err.message}`, 'error');
    } finally {
      setDownloading(false);
    }
  }

  function toggleCheck(id) {
    setChecked(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (checked.size === filtered.length) {
      setChecked(new Set());
    } else {
      setChecked(new Set(filtered.map(s => s.id)));
    }
  }

  async function handleDelete() {
    if (checked.size === 0) return;
    if (!confirm(`Permanently delete ${checked.size} submission(s) and their files? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const res  = await fetch(`${API}/admin/delete`, {
        method:  'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ids: [...checked] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      showToast(`Deleted ${data.deleted} submission(s).`, 'ok');
      setChecked(new Set());
      setSubmissions(prev => prev.filter(s => !checked.has(s.id)));
    } catch (err) {
      showToast(`Delete failed: ${err.message}`, 'error');
    } finally {
      setDeleting(false);
    }
  }

  function showToast(msg, type = 'ok') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }

  const filtered = filter === 'all'
    ? submissions
    : submissions.filter((s) => s.status === filter);

  const counts = {
    all:      submissions.length,
    pending:  submissions.filter((s) => s.status === 'pending').length,
    approved: submissions.filter((s) => s.status === 'approved').length,
    rejected: submissions.filter((s) => s.status === 'rejected').length,
  };

  return (
    <>
      <Head><title>Admin Dashboard — VRIL</title><link rel="icon" type="image/png" href="/logo.png" /><link rel="apple-touch-icon" href="/logo.png" /></Head>

      <div className="min-h-screen bg-bg text-text">
        {/* ── Top bar ─────────────────────────────────────────────────────── */}
        <header className="sticky top-0 z-40 bg-bg border-b border-border px-4 md:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="VRIL" className="w-7 h-7 object-contain" />
            <span className="font-mono text-[10.5px] font-bold tracking-[0.14em] uppercase">VRIL</span>
            <span className="text-border hidden sm:inline">│</span>
            <span className="font-mono text-[9.5px] tracking-widest uppercase text-faint hidden sm:inline">Admin</span>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            <button onClick={load} className="btn-ghost py-1.5 px-3 text-[9px]" disabled={loading}>
              {loading ? '…' : 'Refresh'}
            </button>
            <button
              onClick={handleDownloadAll}
              disabled={downloading || loading}
              className="btn-ghost py-1.5 px-3 text-[9px] disabled:opacity-40"
              title="Download all bloodwork files as ZIP"
            >
              {downloading ? 'Zipping…' : '↓ Download All'}
            </button>
            {checked.size > 0 && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="py-1.5 px-3 text-[9px] font-mono font-bold tracking-widest uppercase rounded-sm bg-red-900/30 text-red-400 border border-red-900/40 hover:bg-red-900/50 disabled:opacity-40 transition-colors"
              >
                {deleting ? 'Deleting…' : `✕ Delete (${checked.size})`}
              </button>
            )}
            <button onClick={onLogout} className="btn-ghost py-1.5 px-3 text-[9px]">
              Logout
            </button>
          </div>
        </header>

        <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-10">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6 md:mb-8">
            {['all', 'pending', 'approved', 'rejected'].map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={[
                  'card px-4 py-3 text-left transition-colors duration-150 cursor-pointer',
                  filter === s ? 'border-accent' : 'hover:border-border-dk',
                ].join(' ')}
              >
                <p className="section-label mb-1">{s}</p>
                <p className="font-mono text-2xl font-bold text-text">{counts[s]}</p>
              </button>
            ))}
          </div>

          {error && (
            <div className="font-mono text-xs text-red-400 bg-[#1a0a0a] border border-red-900/40 rounded-sm px-4 py-3 mb-6">
              {error}
            </div>
          )}

          {/* Table */}
          <div className="card overflow-hidden">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between">
              <p className="section-label">
                Submissions {filter !== 'all' && `· ${filter}`}
              </p>
              <p className="font-mono text-[9px] text-faint">{filtered.length} records</p>
            </div>

            {loading ? (
              <div className="px-5 py-10 text-center text-faint font-mono text-xs">Loading…</div>
            ) : filtered.length === 0 ? (
              <div className="px-5 py-10 text-center text-faint font-mono text-xs">
                No submissions found.
              </div>
            ) : (
              <>
                {/* ── Desktop table (md+) ─────────────────────────────────── */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="px-5 py-3 w-8">
                          <input
                            type="checkbox"
                            className="accent-red-500 cursor-pointer"
                            checked={filtered.length > 0 && checked.size === filtered.length}
                            onChange={toggleAll}
                            title="Select all"
                          />
                        </th>
                        {['Discord ID', 'File', 'Status', 'Stack', 'Submitted', 'Actions'].map((h) => (
                          <th key={h} className="px-5 py-3 text-left section-label font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((sub) => (
                        <tr
                          key={sub.id}
                          className={`border-b border-border last:border-0 hover:bg-surface/50 transition-colors ${checked.has(sub.id) ? 'bg-red-900/10' : ''}`}
                        >
                          <td className="px-5 py-3 w-8">
                            <input
                              type="checkbox"
                              className="accent-red-500 cursor-pointer"
                              checked={checked.has(sub.id)}
                              onChange={() => toggleCheck(sub.id)}
                            />
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-muted">{sub.discord_id}</td>
                          <td className="px-5 py-3">
                            <button
                              onClick={() => openFile(sub)}
                              className="font-mono text-xs text-accent hover:underline truncate max-w-[160px] block"
                              title={sub.file_name}
                            >
                              {sub.file_name}
                            </button>
                          </td>
                          <td className="px-5 py-3">
                            <span className={`badge badge-${sub.status}`}>{STATUS_LABELS[sub.status]}</span>
                          </td>
                          <td className="px-5 py-3">
                            {sub.peptide_stack_interest
                              ? <span className="badge bg-[#0d1a2a] text-blue-400 border border-blue-900/40">Yes</span>
                              : <span className="font-mono text-[9px] text-faint">—</span>}
                          </td>
                          <td className="px-5 py-3 text-xs text-muted whitespace-nowrap">{fmt(sub.created_at)}</td>
                          <td className="px-5 py-3">
                            {sub.status === 'pending' ? (
                              <div className="flex gap-2">
                                <button onClick={() => action(sub.id, 'approve')} disabled={actionLoading === sub.id}
                                  className="font-mono text-[9px] font-bold tracking-widest uppercase px-2.5 py-1 rounded-sm bg-green-900/30 text-green-400 border border-green-900/40 hover:bg-green-900/50 disabled:opacity-40 transition-colors">
                                  {actionLoading === sub.id ? '…' : 'Approve'}
                                </button>
                                <button onClick={() => action(sub.id, 'reject')} disabled={actionLoading === sub.id}
                                  className="font-mono text-[9px] font-bold tracking-widest uppercase px-2.5 py-1 rounded-sm bg-red-900/30 text-red-400 border border-red-900/40 hover:bg-red-900/50 disabled:opacity-40 transition-colors">
                                  {actionLoading === sub.id ? '…' : 'Reject'}
                                </button>
                              </div>
                            ) : (
                              <span className="font-mono text-[9px] text-faint uppercase tracking-widest">
                                {sub.reviewed_at ? fmt(sub.reviewed_at) : '—'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* ── Mobile cards (< md) ─────────────────────────────────── */}
                <div className="md:hidden divide-y divide-border">
                  {filtered.map((sub) => (
                    <div key={sub.id} className={`px-4 py-4 space-y-3 ${checked.has(sub.id) ? 'bg-red-900/10' : ''}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            className="accent-red-500 cursor-pointer"
                            checked={checked.has(sub.id)}
                            onChange={() => toggleCheck(sub.id)}
                          />
                          <span className={`badge badge-${sub.status}`}>{STATUS_LABELS[sub.status]}</span>
                        </div>
                        <span className="font-mono text-[10px] text-faint">{fmt(sub.created_at)}</span>
                      </div>
                      <p className="font-mono text-xs text-muted truncate">{sub.discord_id}</p>
                      {sub.peptide_stack_interest && (
                        <span className="badge bg-[#0d1a2a] text-blue-400 border border-blue-900/40">
                          Peptide Stack Interest
                        </span>
                      )}
                      <button
                        onClick={() => openFile(sub)}
                        className="font-mono text-xs text-accent hover:underline truncate block max-w-full text-left"
                        title={sub.file_name}
                      >
                        {sub.file_name}
                      </button>
                      {sub.status === 'pending' && (
                        <div className="flex gap-2 pt-1">
                          <button onClick={() => action(sub.id, 'approve')} disabled={actionLoading === sub.id}
                            className="flex-1 font-mono text-[9px] font-bold tracking-widest uppercase py-2 rounded-sm bg-green-900/30 text-green-400 border border-green-900/40 hover:bg-green-900/50 disabled:opacity-40 transition-colors">
                            {actionLoading === sub.id ? '…' : 'Approve'}
                          </button>
                          <button onClick={() => action(sub.id, 'reject')} disabled={actionLoading === sub.id}
                            className="flex-1 font-mono text-[9px] font-bold tracking-widest uppercase py-2 rounded-sm bg-red-900/30 text-red-400 border border-red-900/40 hover:bg-red-900/50 disabled:opacity-40 transition-colors">
                            {actionLoading === sub.id ? '…' : 'Reject'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── File viewer modal ────────────────────────────────────────────── */}
      {selected && (
        <FileModal
          submission={selected.submission}
          viewUrl={selected.viewUrl}
          onClose={() => setSelected(null)}
          onApprove={() => action(selected.submission.id, 'approve')}
          onReject={() => action(selected.submission.id, 'reject')}
          actionLoading={actionLoading === selected.submission.id}
        />
      )}

      {/* ── Toast ────────────────────────────────────────────────────────── */}
      {toast && (
        <div
          className={[
            'fixed bottom-6 right-6 z-50 font-mono text-xs px-4 py-3 rounded-sm border max-w-sm',
            toast.type === 'ok'    && 'bg-[#0a1a0a] text-green-400 border-green-900/40',
            toast.type === 'warn'  && 'bg-[#1a1a0a] text-yellow-400 border-yellow-900/40',
            toast.type === 'error' && 'bg-[#1a0a0a] text-red-400 border-red-900/40',
          ].filter(Boolean).join(' ')}
        >
          {toast.msg}
        </div>
      )}
    </>
  );
}

// ── File modal ────────────────────────────────────────────────────────────────

function FileModal({ submission, viewUrl, onClose, onApprove, onReject, actionLoading }) {
  const isImage = /\.(jpg|jpeg|png)$/i.test(submission.file_name);
  const isPdf   = /\.pdf$/i.test(submission.file_name);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="card w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border flex-shrink-0">
          <div>
            <p className="section-label mb-0.5">Bloodwork File</p>
            <p className="font-mono text-xs text-muted">{submission.discord_id}</p>
          </div>
          <button onClick={onClose} className="text-faint hover:text-text text-lg leading-none">✕</button>
        </div>

        {/* File preview */}
        <div className="flex-1 overflow-auto bg-black/30 min-h-0">
          {isImage && (
            <img src={viewUrl} alt="Bloodwork" className="max-w-full mx-auto" />
          )}
          {isPdf && (
            <iframe src={viewUrl} className="w-full h-[60vh]" title="Bloodwork PDF" />
          )}
          {!isImage && !isPdf && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <p className="font-mono text-xs text-muted">Preview not available for this file type.</p>
              <a href={viewUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1.5 px-4">
                Open File ↗
              </a>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 px-5 py-3 border-t border-border flex-shrink-0">
          <span className={`badge badge-${submission.status}`}>
            {STATUS_LABELS[submission.status]}
          </span>
          <div className="flex-1" />
          {submission.status === 'pending' && (
            <>
              <button
                onClick={onApprove}
                disabled={actionLoading}
                className="font-mono text-[9px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-sm bg-green-900/30 text-green-400 border border-green-900/40 hover:bg-green-900/50 disabled:opacity-40 transition-colors"
              >
                {actionLoading ? '…' : 'Approve'}
              </button>
              <button
                onClick={onReject}
                disabled={actionLoading}
                className="font-mono text-[9px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-sm bg-red-900/30 text-red-400 border border-red-900/40 hover:bg-red-900/50 disabled:opacity-40 transition-colors"
              >
                {actionLoading ? '…' : 'Reject'}
              </button>
            </>
          )}
          <a
            href={viewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost py-1.5 px-3 text-[9px]"
          >
            Open ↗
          </a>
        </div>
      </div>
    </div>
  );
}

const STATUS_LABELS_MODAL = STATUS_LABELS; // re-use same object (suppress lint)
void STATUS_LABELS_MODAL;

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' });
}
