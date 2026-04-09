import { useState, useRef } from 'react';
import Layout from '../components/Layout';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const ACCEPTED = '.pdf,.jpg,.jpeg,.png';
const MAX_MB   = 10;

export default function UploadPage() {
  const [discordId, setDiscordId]   = useState('');
  const [file, setFile]             = useState(null);
  const [dragOver, setDragOver]     = useState(false);
  const [loading, setLoading]       = useState(false);
  const [result, setResult]         = useState(null); // { submission_id, status, message }
  const [error, setError]           = useState(null);
  const fileInputRef                = useRef(null);

  function handleFile(f) {
    if (!f) return;
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedTypes.includes(f.type)) {
      setError('Invalid file type. Please upload a PDF, JPG, or PNG.');
      return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`File exceeds the ${MAX_MB} MB limit.`);
      return;
    }
    setError(null);
    setFile(f);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    handleFile(f);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!discordId.trim()) {
      setError('Discord ID is required.');
      return;
    }
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }

    setLoading(true);
    try {
      const body = new FormData();
      body.append('discord_id', discordId.trim());
      body.append('file', file);

      const res  = await fetch(`${API}/upload-bloodwork`, { method: 'POST', body });
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); }
      catch { throw new Error(`API unreachable — check backend URL (got: ${text.slice(0, 60)})`); }

      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setResult(data);
      setFile(null);
      setDiscordId('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout title="Submit Bloodwork">
      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <div className="mb-10">
        <p className="section-label mb-3">Bloodwork Portal</p>
        <h1 className="font-mono text-2xl font-bold tracking-tight text-text mb-3">
          Submit Your Bloodwork
        </h1>
        <p className="text-muted text-sm max-w-lg">
          Upload your bloodwork results to gain access to the VRIL community tier.
          Your file will be reviewed by an admin and your Discord role will be assigned
          upon approval.
        </p>
      </div>

      {/* ── Disclaimer ────────────────────────────────────────────────────── */}
      <div className="card px-4 py-3 mb-8 border-l-2 border-l-accent">
        <p className="font-mono text-[10px] font-bold tracking-widest uppercase text-faint mb-1">
          Disclaimer
        </p>
        <p className="text-xs text-muted leading-relaxed">
          This platform does not provide medical advice.
          Upload at your own discretion.
        </p>
      </div>

      {/* ── Success state ─────────────────────────────────────────────────── */}
      {result && (
        <div className="card px-5 py-5 mb-8 border-green-900/40">
          <p className="section-label text-green-400 mb-2">Submission Received</p>
          <p className="text-sm text-text mb-3">{result.message}</p>
          <div className="bg-tag-bg border border-border rounded-sm px-3 py-2 font-mono text-xs text-muted break-all">
            <span className="text-faint">ID  </span>{result.submission_id}
          </div>
          <p className="text-xs text-faint mt-3">
            Save this ID to check your submission status.
          </p>
        </div>
      )}

      {/* ── Form ──────────────────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Discord ID */}
        <div>
          <label className="section-label block mb-2" htmlFor="discord-id">
            Discord User ID
          </label>
          <input
            id="discord-id"
            type="text"
            className="input-field"
            placeholder="e.g. 123456789012345678"
            value={discordId}
            onChange={(e) => setDiscordId(e.target.value)}
            disabled={loading}
            autoComplete="off"
          />
          <p className="text-[11px] text-faint mt-1.5">
            Enable Developer Mode in Discord › copy your User ID (not username).
          </p>
        </div>

        {/* File drop zone */}
        <div>
          <label className="section-label block mb-2">Bloodwork File</label>
          <div
            className={[
              'border border-dashed rounded-sm px-6 py-10 text-center cursor-pointer transition-colors duration-150',
              dragOver
                ? 'border-accent bg-glow'
                : file
                  ? 'border-accent/50 bg-surface'
                  : 'border-border bg-surface hover:border-accent/50',
            ].join(' ')}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
          >
            {file ? (
              <div>
                <p className="font-mono text-xs font-bold text-accent mb-1">{file.name}</p>
                <p className="text-[11px] text-faint">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                <button
                  type="button"
                  className="mt-3 text-[11px] text-faint hover:text-text underline"
                  onClick={(e) => { e.stopPropagation(); setFile(null); }}
                >
                  Remove
                </button>
              </div>
            ) : (
              <div>
                <div className="text-faint text-2xl mb-3">↑</div>
                <p className="font-mono text-xs text-muted mb-1">
                  Drop file here or click to browse
                </p>
                <p className="text-[11px] text-faint">PDF, JPG, PNG · max {MAX_MB} MB</p>
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED}
            className="absolute opacity-0 w-0 h-0 pointer-events-none"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>

        {/* Error */}
        {error && (
          <p className="font-mono text-xs text-red-400 bg-[#1a0a0a] border border-red-900/40 rounded-sm px-3 py-2">
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? 'Uploading…' : 'Submit Bloodwork'}
        </button>
      </form>

      {/* ── Data privacy ──────────────────────────────────────────────────── */}
      <PrivacyNote />
    </Layout>
  );
}

function PrivacyNote() {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-10 border-t border-border pt-6">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 font-mono text-[9px] tracking-widest uppercase text-faint hover:text-muted transition-colors duration-150"
      >
        <span
          className="inline-block border border-faint/40 rounded-sm w-3 h-3 flex items-center justify-center text-[8px] leading-none flex-shrink-0"
          aria-hidden
        >
          {open ? '−' : '+'}
        </span>
        Data Privacy
      </button>
      {open && (
        <p className="mt-3 text-[11px] text-faint leading-relaxed max-w-md">
          Once the samples are uploaded, we have very little insight into who owns which blood
          sample and generally treat the submitted samples as unassigned. Discord is used to
          distribute the earned rewards to the correct uploaders. We value data privacy and
          security.
        </p>
      )}
    </div>
  );
}
