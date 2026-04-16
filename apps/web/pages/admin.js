import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';

const API = '/backend';

const STATUS_LABELS = {
  pending:  'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

// ── Auth gate ─────────────────────────────────────────────────────────────────

function useAdminAuth() {
  const [secret, setSecret]         = useState('');
  const [authed, setAuthed]         = useState(false);
  const [authError, setAuthError]   = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [input, setInput]           = useState('');

  async function login(e) {
    e.preventDefault();
    if (!input.trim()) { setAuthError('Enter the admin secret.'); return; }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch(`${API}/admin/submissions`, {
        headers: { Authorization: `Bearer ${input.trim()}` },
      });
      if (res.status === 401 || res.status === 403) {
        setAuthError('Invalid admin secret.');
        return;
      }
      if (!res.ok) {
        setAuthError('Unable to verify. Try again.');
        return;
      }
      setSecret(input.trim());
      setAuthed(true);
    } catch {
      setAuthError('Network error. Try again.');
    } finally {
      setAuthLoading(false);
    }
  }

  function logout() {
    setSecret('');
    setAuthed(false);
    setInput('');
  }

  return { authed, secret, input, setInput, authError, authLoading, login, logout };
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

            <button type="submit" disabled={auth.authLoading} className="btn-primary w-full">
              {auth.authLoading ? 'Verifying…' : 'Authenticate'}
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
  const [activeTab, setActiveTab] = useState('bloodwork'); // 'bloodwork' | 'biohacker' | 'access' | 'waitlist'

  const headers = { Authorization: `Bearer ${secret}` };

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
          <button onClick={onLogout} className="btn-ghost py-1.5 px-3 text-[9px]">
            Logout
          </button>
        </header>

        {/* ── Tabs ────────────────────────────────────────────────────────── */}
        <div className="border-b border-border px-4 md:px-6">
          <div className="flex gap-0 max-w-6xl mx-auto">
            {[
              { key: 'bloodwork', label: 'Baseline Scans' },
              { key: 'biohacker', label: 'Deep Decode' },
              { key: 'waitlist',  label: 'Waitlist' },
              { key: 'access',    label: 'Access Control' },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={[
                  'font-mono text-[9.5px] font-bold tracking-[0.13em] uppercase px-5 py-3 border-b-2 transition-colors',
                  activeTab === key
                    ? 'border-accent text-text'
                    : 'border-transparent text-faint hover:text-muted',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-10">
          {activeTab === 'bloodwork' && (
            <BloodworkSection headers={headers} secret={secret} />
          )}
          {activeTab === 'biohacker' && (
            <BiohackerSection headers={headers} />
          )}
          {activeTab === 'access' && (
            <AccessSection headers={headers} />
          )}
          {activeTab === 'waitlist' && (
            <WaitlistSection headers={headers} />
          )}
        </div>
      </div>
    </>
  );
}

// ── Bloodwork section ─────────────────────────────────────────────────────────

function BloodworkSection({ headers, secret }) {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [selected, setSelected]       = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [filter, setFilter]           = useState('all');
  const [toast, setToast]             = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [checked, setChecked]         = useState(new Set());
  const [deleting, setDeleting]       = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${API}/admin/submissions`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load submissions');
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
      {/* Stats + toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="grid grid-cols-4 gap-3">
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
        <div className="flex gap-2">
          <button onClick={load} className="btn-ghost py-1.5 px-3 text-[9px]" disabled={loading}>
            {loading ? '…' : 'Refresh'}
          </button>
          <button
            onClick={handleDownloadAll}
            disabled={downloading || loading}
            className="btn-ghost py-1.5 px-3 text-[9px] disabled:opacity-40"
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
        </div>
      </div>

      {error && (
        <div className="font-mono text-xs text-red-400 bg-[#1a0a0a] border border-red-900/40 rounded-sm px-4 py-3 mb-6">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center justify-between">
          <p className="section-label">Baseline Scans {filter !== 'all' && `· ${filter}`}</p>
          <p className="font-mono text-[9px] text-faint">{filtered.length} records</p>
        </div>

        {loading ? (
          <div className="px-5 py-10 text-center text-faint font-mono text-xs">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-10 text-center text-faint font-mono text-xs">No submissions found.</div>
        ) : (
          <>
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
                      />
                    </th>
                    {['Discord ID', 'File', 'Status', 'Stack', 'Submitted', 'Actions'].map((h) => (
                      <th key={h} className="px-5 py-3 text-left section-label font-bold">{h}</th>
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
                        <input type="checkbox" className="accent-red-500 cursor-pointer" checked={checked.has(sub.id)} onChange={() => toggleCheck(sub.id)} />
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-muted">{sub.discord_id}</td>
                      <td className="px-5 py-3">
                        <button onClick={() => openFile(sub)} className="font-mono text-xs text-accent hover:underline truncate max-w-[160px] block" title={sub.file_name}>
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

            <div className="md:hidden divide-y divide-border">
              {filtered.map((sub) => (
                <div key={sub.id} className={`px-4 py-4 space-y-3 ${checked.has(sub.id) ? 'bg-red-900/10' : ''}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" className="accent-red-500 cursor-pointer" checked={checked.has(sub.id)} onChange={() => toggleCheck(sub.id)} />
                      <span className={`badge badge-${sub.status}`}>{STATUS_LABELS[sub.status]}</span>
                    </div>
                    <span className="font-mono text-[10px] text-faint">{fmt(sub.created_at)}</span>
                  </div>
                  <p className="font-mono text-xs text-muted truncate">{sub.discord_id}</p>
                  <button onClick={() => openFile(sub)} className="font-mono text-xs text-accent hover:underline truncate block max-w-full text-left">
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

      {toast && <Toast toast={toast} />}
    </>
  );
}

// ── Biohacker section ─────────────────────────────────────────────────────────

function BiohackerSection({ headers }) {
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [checked, setChecked]   = useState(new Set());
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast]       = useState(null);
  const [urlLoading, setUrlLoading] = useState(null); // { id, type }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${API}/admin/biohacker`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load analyses');
      setAnalyses(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headers]);

  useEffect(() => { load(); }, [load]);

  async function openUrl(id, type) {
    setUrlLoading({ id, type });
    try {
      const endpoint = type === 'input'
        ? `${API}/admin/biohacker/${id}/input-url`
        : `${API}/admin/biohacker/${id}/pdf-url`;
      const res  = await fetch(endpoint, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(`Could not open file: ${err.message}`, 'error');
    } finally {
      setUrlLoading(null);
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
    if (checked.size === analyses.length) {
      setChecked(new Set());
    } else {
      setChecked(new Set(analyses.map(a => a.id)));
    }
  }

  async function handleDelete() {
    if (checked.size === 0) return;
    if (!confirm(`Permanently delete ${checked.size} biohacker analysis record(s) and their files? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const res  = await fetch(`${API}/admin/biohacker/delete`, {
        method:  'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ids: [...checked] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      showToast(`Deleted ${data.deleted} record(s).`, 'ok');
      setChecked(new Set());
      setAnalyses(prev => prev.filter(a => !checked.has(a.id)));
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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="grid grid-cols-1 gap-3">
          <div className="card px-4 py-3">
            <p className="section-label mb-1">Total</p>
            <p className="font-mono text-2xl font-bold text-text">{analyses.length}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="btn-ghost py-1.5 px-3 text-[9px]" disabled={loading}>
            {loading ? '…' : 'Refresh'}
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
        </div>
      </div>

      {error && (
        <div className="font-mono text-xs text-red-400 bg-[#1a0a0a] border border-red-900/40 rounded-sm px-4 py-3 mb-6">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center justify-between">
          <p className="section-label">Deep Decode Analyses</p>
          <p className="font-mono text-[9px] text-faint">{analyses.length} records</p>
        </div>

        {loading ? (
          <div className="px-5 py-10 text-center text-faint font-mono text-xs">Loading…</div>
        ) : analyses.length === 0 ? (
          <div className="px-5 py-10 text-center text-faint font-mono text-xs">No analyses yet.</div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="px-5 py-3 w-8">
                      <input
                        type="checkbox"
                        className="accent-red-500 cursor-pointer"
                        checked={analyses.length > 0 && checked.size === analyses.length}
                        onChange={toggleAll}
                      />
                    </th>
                    {['Date', 'Discord ID', 'Email', 'Score', 'Bio Age', 'Input File', 'PDF Report', ''].map((h) => (
                      <th key={h} className="px-5 py-3 text-left section-label font-bold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {analyses.map((row) => (
                    <tr
                      key={row.id}
                      className={`border-b border-border last:border-0 hover:bg-surface/50 transition-colors ${checked.has(row.id) ? 'bg-red-900/10' : ''}`}
                    >
                      <td className="px-5 py-3 w-8">
                        <input type="checkbox" className="accent-red-500 cursor-pointer" checked={checked.has(row.id)} onChange={() => toggleCheck(row.id)} />
                      </td>
                      <td className="px-5 py-3 text-xs text-muted whitespace-nowrap">{fmt(row.created_at)}</td>
                      <td className="px-5 py-3 font-mono text-xs text-muted">{row.discord_id || <span className="text-faint">—</span>}</td>
                      <td className="px-5 py-3 font-mono text-xs text-muted">{row.email || <span className="text-faint">—</span>}</td>
                      <td className="px-5 py-3">
                        {row.health_score != null ? (
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1 bg-surface rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${row.health_score >= 75 ? 'bg-green-400' : row.health_score >= 50 ? 'bg-yellow-400' : 'bg-red-400'}`}
                                style={{ width: `${row.health_score}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs text-text">{row.health_score}</span>
                          </div>
                        ) : <span className="text-faint text-[9px]">—</span>}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-muted">
                        {row.biological_age_estimate != null ? row.biological_age_estimate : <span className="text-faint">—</span>}
                      </td>
                      <td className="px-5 py-3">
                        {row.input_file_path ? (
                          <button
                            onClick={() => openUrl(row.id, 'input')}
                            disabled={urlLoading?.id === row.id && urlLoading?.type === 'input'}
                            className="font-mono text-[9px] font-bold tracking-widest uppercase px-2.5 py-1 rounded-sm bg-surface text-accent border border-border hover:border-accent disabled:opacity-40 transition-colors"
                          >
                            {urlLoading?.id === row.id && urlLoading?.type === 'input' ? '…' : 'Open ↗'}
                          </button>
                        ) : <span className="font-mono text-[9px] text-faint">—</span>}
                      </td>
                      <td className="px-5 py-3">
                        {row.pdf_file_path ? (
                          <button
                            onClick={() => openUrl(row.id, 'pdf')}
                            disabled={urlLoading?.id === row.id && urlLoading?.type === 'pdf'}
                            className="font-mono text-[9px] font-bold tracking-widest uppercase px-2.5 py-1 rounded-sm bg-surface text-blue-400 border border-blue-900/30 hover:border-blue-500 disabled:opacity-40 transition-colors"
                          >
                            {urlLoading?.id === row.id && urlLoading?.type === 'pdf' ? '…' : 'PDF ↗'}
                          </button>
                        ) : <span className="font-mono text-[9px] text-faint">—</span>}
                      </td>
                      <td className="px-5 py-3 font-mono text-[9px] text-faint">{row.id.slice(0, 8)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile */}
            <div className="md:hidden divide-y divide-border">
              {analyses.map((row) => (
                <div key={row.id} className={`px-4 py-4 space-y-3 ${checked.has(row.id) ? 'bg-red-900/10' : ''}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" className="accent-red-500 cursor-pointer" checked={checked.has(row.id)} onChange={() => toggleCheck(row.id)} />
                      <span className="font-mono text-[10px] text-faint">{fmt(row.created_at)}</span>
                    </div>
                    {row.health_score != null && (
                      <span className="font-mono text-xs font-bold text-text">Score {row.health_score}</span>
                    )}
                  </div>
                  {row.discord_id && <p className="font-mono text-xs text-muted">Discord: {row.discord_id}</p>}
                  {row.email && <p className="font-mono text-xs text-muted">{row.email}</p>}
                  {row.biological_age_estimate != null && (
                    <p className="font-mono text-xs text-muted">Bio age: {row.biological_age_estimate}</p>
                  )}
                  <div className="flex gap-2 pt-1">
                    {row.input_file_path && (
                      <button onClick={() => openUrl(row.id, 'input')} disabled={urlLoading?.id === row.id && urlLoading?.type === 'input'}
                        className="font-mono text-[9px] font-bold tracking-widest uppercase px-2.5 py-1 rounded-sm bg-surface text-accent border border-border hover:border-accent disabled:opacity-40 transition-colors">
                        Input ↗
                      </button>
                    )}
                    {row.pdf_file_path && (
                      <button onClick={() => openUrl(row.id, 'pdf')} disabled={urlLoading?.id === row.id && urlLoading?.type === 'pdf'}
                        className="font-mono text-[9px] font-bold tracking-widest uppercase px-2.5 py-1 rounded-sm bg-surface text-blue-400 border border-blue-900/30 hover:border-blue-500 disabled:opacity-40 transition-colors">
                        PDF ↗
                      </button>
                    )}
                    {!row.input_file_path && !row.pdf_file_path && (
                      <span className="font-mono text-[9px] text-faint">No files stored</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {toast && <Toast toast={toast} />}
    </>
  );
}

// ── File modal ────────────────────────────────────────────────────────────────

function FileModal({ submission, viewUrl, onClose, onApprove, onReject, actionLoading }) {
  const isImage = /\.(jpg|jpeg|png)$/i.test(submission.file_name);
  const isPdf   = /\.pdf$/i.test(submission.file_name);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="card w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-border flex-shrink-0">
          <div>
            <p className="section-label mb-0.5">Bloodwork File</p>
            <p className="font-mono text-xs text-muted">{submission.discord_id}</p>
          </div>
          <button onClick={onClose} className="text-faint hover:text-text text-lg leading-none">✕</button>
        </div>

        <div className="flex-1 overflow-auto bg-black/30 min-h-0">
          {isImage && <img src={viewUrl} alt="Bloodwork" className="max-w-full mx-auto" />}
          {isPdf && <iframe src={viewUrl} className="w-full h-[60vh]" title="Bloodwork PDF" />}
          {!isImage && !isPdf && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <p className="font-mono text-xs text-muted">Preview not available for this file type.</p>
              <a href={viewUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1.5 px-4">Open File ↗</a>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 px-5 py-3 border-t border-border flex-shrink-0">
          <span className={`badge badge-${submission.status}`}>{STATUS_LABELS[submission.status]}</span>
          <div className="flex-1" />
          {submission.status === 'pending' && (
            <>
              <button onClick={onApprove} disabled={actionLoading}
                className="font-mono text-[9px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-sm bg-green-900/30 text-green-400 border border-green-900/40 hover:bg-green-900/50 disabled:opacity-40 transition-colors">
                {actionLoading ? '…' : 'Approve'}
              </button>
              <button onClick={onReject} disabled={actionLoading}
                className="font-mono text-[9px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-sm bg-red-900/30 text-red-400 border border-red-900/40 hover:bg-red-900/50 disabled:opacity-40 transition-colors">
                {actionLoading ? '…' : 'Reject'}
              </button>
            </>
          )}
          <a href={viewUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1.5 px-3 text-[9px]">
            Open ↗
          </a>
        </div>
      </div>
    </div>
  );
}

// ── Access Control section ────────────────────────────────────────────────────

function AccessSection({ headers }) {
  const [payments, setPayments]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [email, setEmail]         = useState('');
  const [granting, setGranting]   = useState(false);
  const [toast, setToast]         = useState(null);

  function showToast(msg, type = 'ok') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function load() {
    setLoading(true);
    try {
      const r = await fetch(`${API}/admin/payments`, { headers });
      if (!r.ok) throw new Error('Failed to load');
      setPayments(await r.json());
    } catch { showToast('Failed to load payments', 'error'); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function handleGrant(e) {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;
    setGranting(true);
    try {
      const r = await fetch(`${API}/admin/grant-access`, {
        method:  'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email: trimmed }),
      });
      const data = await r.json();
      if (!r.ok) { showToast(data.error || 'Failed', 'error'); return; }
      showToast(`Access granted to ${trimmed}`, 'ok');
      setEmail('');
      await load();
    } catch { showToast('Network error', 'error'); }
    finally { setGranting(false); }
  }

  async function handleRevoke(id, emailLabel) {
    if (!confirm(`Revoke access for ${emailLabel}?`)) return;
    try {
      const r = await fetch(`${API}/admin/revoke-access`, {
        method:  'DELETE',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id }),
      });
      const data = await r.json();
      if (!r.ok) { showToast(data.error || 'Failed', 'error'); return; }
      showToast('Access revoked', 'ok');
      await load();
    } catch { showToast('Network error', 'error'); }
  }

  const manualGrants = payments.filter(p => p.chain === 'manual');
  const cryptoPays   = payments.filter(p => p.chain !== 'manual');

  return (
    <div className="space-y-8">
      {toast && <Toast toast={toast} />}

      {/* ── Grant form ──────────────────────────────────────────────────── */}
      <div className="card px-6 py-6">
        <p className="section-label mb-4">Grant Access by Email</p>
        <form onSubmit={handleGrant} className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="block font-mono text-[9px] uppercase tracking-widest text-faint mb-1.5">
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="user@example.com"
              required
              className="w-full bg-[#0f0f12] border border-border rounded-sm px-3 py-2 text-sm text-text font-mono placeholder:text-faint focus:outline-none focus:border-accent"
            />
          </div>
          <button
            type="submit"
            disabled={granting || !email.trim()}
            className="btn-primary py-2 px-5 text-xs disabled:opacity-40"
          >
            {granting ? 'Granting…' : 'Grant Access'}
          </button>
        </form>
      </div>

      {/* ── Manual grants list ───────────────────────────────────────────── */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <p className="section-label">Manual Grants ({manualGrants.length})</p>
          <button onClick={load} className="btn-ghost py-1 px-3 text-[9px]">Refresh</button>
        </div>
        {loading ? (
          <p className="px-6 py-8 text-faint text-sm">Loading…</p>
        ) : manualGrants.length === 0 ? (
          <p className="px-6 py-8 text-faint text-sm">No manual grants yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {['Email', 'Granted', ''].map(h => (
                  <th key={h} className="px-5 py-3 text-left section-label font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {manualGrants.map(p => (
                <tr key={p.id} className="border-b border-border last:border-0 hover:bg-white/[0.02]">
                  <td className="px-5 py-3 font-mono text-xs">{p.email || '—'}</td>
                  <td className="px-5 py-3 text-faint text-xs">{fmt(p.created_at)}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => handleRevoke(p.id, p.email)}
                      className="font-mono text-[9px] uppercase tracking-widest text-red-400 hover:text-red-300 transition-colors"
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Crypto payments list ─────────────────────────────────────────── */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <p className="section-label">Crypto Payments ({cryptoPays.length})</p>
        </div>
        {loading ? (
          <p className="px-6 py-8 text-faint text-sm">Loading…</p>
        ) : cryptoPays.length === 0 ? (
          <p className="px-6 py-8 text-faint text-sm">No crypto payments yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {['Email / Discord', 'Chain', 'Token', 'Amount', 'Date'].map(h => (
                  <th key={h} className="px-5 py-3 text-left section-label font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cryptoPays.map(p => (
                <tr key={p.id} className="border-b border-border last:border-0 hover:bg-white/[0.02]">
                  <td className="px-5 py-3 font-mono text-xs max-w-[200px] truncate">{p.email || p.discord_id || '—'}</td>
                  <td className="px-5 py-3 font-mono text-xs uppercase">{p.chain}</td>
                  <td className="px-5 py-3 font-mono text-xs uppercase">{p.token}</td>
                  <td className="px-5 py-3 font-mono text-xs">${Number(p.amount_usd).toFixed(2)}</td>
                  <td className="px-5 py-3 text-faint text-xs">{fmt(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Toast ─────────────────────────────────────────────────────────────────────

function Toast({ toast }) {
  return (
    <div className={[
      'fixed bottom-6 right-6 z-50 font-mono text-xs px-4 py-3 rounded-sm border max-w-sm',
      toast.type === 'ok'    && 'bg-[#0a1a0a] text-green-400 border-green-900/40',
      toast.type === 'warn'  && 'bg-[#1a1a0a] text-yellow-400 border-yellow-900/40',
      toast.type === 'error' && 'bg-[#1a0a0a] text-red-400 border-red-900/40',
    ].filter(Boolean).join(' ')}>
      {toast.msg}
    </div>
  );
}

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' });
}

// ── Bloodwork view button (used in waitlist rows) ─────────────────────────────

function ViewBloodworkButton({ submissionId, fileName, headers }) {
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  async function open() {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${API}/admin/submission/${submissionId}/view-url`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get URL');
      window.open(data.url, '_blank', 'noopener');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <span className="flex items-center gap-2">
      <button
        onClick={open}
        disabled={loading}
        className="font-mono text-[10px] text-accent hover:underline disabled:opacity-40 flex items-center gap-1"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M2 1h4.5L8 2.5V9H2V1z" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" opacity=".7"/>
        </svg>
        {loading ? 'Loading…' : (fileName || 'View bloodwork')}
      </button>
      {error && <span className="font-mono text-[9px] text-red-400">{error}</span>}
    </span>
  );
}

// ── Waitlist section ──────────────────────────────────────────────────────────

function WaitlistSection({ headers }) {
  const [entries,  setEntries]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const [filter,   setFilter]   = useState('all');
  const [acting,   setActing]   = useState(null);
  const [toast,    setToast]    = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${API}/admin/waitlist`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load waitlist');
      setEntries(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [headers]);

  useEffect(() => { load(); }, [load]);

  function showToast(msg, type = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function action(id, verb) {
    setActing(id);
    try {
      const res  = await fetch(`${API}/admin/waitlist/${id}/${verb}`, { method: 'POST', headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to ${verb}`);
      showToast(verb === 'approve' ? 'Approved — access granted & email sent.' : 'Rejected.');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActing(null);
    }
  }

  const STATUS_COLOR = {
    pending:  { dot: '#f59e0b', bg: 'rgba(245,158,11,0.08)',  border: 'rgba(245,158,11,0.2)',  text: '#f59e0b' },
    approved: { dot: '#34c759', bg: 'rgba(52,199,89,0.08)',   border: 'rgba(52,199,89,0.2)',   text: '#34c759' },
    rejected: { dot: '#ef4444', bg: 'rgba(239,68,68,0.08)',   border: 'rgba(239,68,68,0.2)',   text: '#ef4444' },
  };

  const filtered = filter === 'all' ? entries : entries.filter(e => e.status === filter);
  const counts   = { all: entries.length, pending: 0, approved: 0, rejected: 0 };
  entries.forEach(e => { if (counts[e.status] !== undefined) counts[e.status]++; });

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded text-sm font-mono font-bold ${
          toast.type === 'error' ? 'bg-red-900 text-red-200' : 'bg-green-900 text-green-200'
        }`}>
          {toast.msg}
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-[15px] font-bold text-text tracking-tight">Waitlist</h2>
          <p className="text-faint text-[11px] mt-0.5">{counts.pending} pending review</p>
        </div>
        <button onClick={load} className="btn-ghost py-1.5 px-3 text-[9px]">Refresh</button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-5">
        {['all', 'pending', 'approved', 'rejected'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`font-mono text-[9px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-sm border transition-colors ${
              filter === f
                ? 'bg-white/10 border-white/25 text-text'
                : 'border-border text-faint hover:text-muted'
            }`}
          >
            {f} ({counts[f] ?? 0})
          </button>
        ))}
      </div>

      {loading && <p className="text-faint text-sm">Loading…</p>}
      {error   && <p className="text-red-400 text-sm">{error}</p>}

      {!loading && !error && filtered.length === 0 && (
        <p className="text-faint text-sm">No entries{filter !== 'all' ? ` with status "${filter}"` : ''}.</p>
      )}

      {!loading && filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map(entry => {
            const sc = STATUS_COLOR[entry.status] || STATUS_COLOR.pending;
            const isActing = acting === entry.id;
            return (
              <div key={entry.id} className="card px-5 py-4">
                <div className="flex items-start gap-4">
                  {/* Status dot */}
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: sc.dot, flexShrink: 0, marginTop: 5 }} />

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3 mb-1">
                      <span className="text-[13px] font-semibold text-text">
                        {entry.name || <span className="text-faint italic">No name</span>}
                      </span>
                      <span className="font-mono text-[10px] text-faint">{entry.email || entry.user_id}</span>
                      <span style={{
                        fontSize: 9, padding: '1px 7px', borderRadius: 10,
                        background: sc.bg, border: `1px solid ${sc.border}`, color: sc.text,
                        fontFamily: 'monospace', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
                      }}>
                        {entry.status}
                      </span>
                    </div>

                    {entry.note && (
                      <p className="text-[12px] text-muted leading-relaxed mb-2 max-w-2xl">
                        &ldquo;{entry.note}&rdquo;
                      </p>
                    )}

                    <div className="flex flex-wrap gap-4 items-center">
                      <p className="font-mono text-[10px] text-faint">
                        Applied {new Date(entry.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                      {entry.submission_id ? (
                        <ViewBloodworkButton submissionId={entry.submission_id} fileName={entry.submission_file_name} headers={headers} />
                      ) : (
                        <span className="font-mono text-[10px] text-red-500/60">No bloodwork attached</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  {entry.status === 'pending' && (
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        onClick={() => action(entry.id, 'approve')}
                        disabled={isActing}
                        className="btn-primary py-1.5 px-3 text-[9px] disabled:opacity-40"
                      >
                        {isActing ? '…' : 'Approve'}
                      </button>
                      <button
                        onClick={() => action(entry.id, 'reject')}
                        disabled={isActing}
                        className="btn-ghost py-1.5 px-3 text-[9px] disabled:opacity-40"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  {entry.status === 'approved' && (
                    <span className="font-mono text-[9px] text-green-500 flex-shrink-0 mt-1">Access granted</span>
                  )}
                  {entry.status === 'rejected' && (
                    <button
                      onClick={() => action(entry.id, 'approve')}
                      disabled={isActing}
                      className="btn-ghost py-1.5 px-3 text-[9px] flex-shrink-0 disabled:opacity-40"
                    >
                      {isActing ? '…' : 'Approve anyway'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
