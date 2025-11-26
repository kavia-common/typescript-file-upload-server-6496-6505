import React, { useCallback, useMemo, useRef, useState } from 'react';
import './App.css';

/**
 * Get the API base URL from env, with precedence:
 * - REACT_APP_API_BASE
 * - REACT_APP_BACKEND_URL
 * Fallback to current origin if nothing set.
 */
function useApiBase() {
  const apiBase = useMemo(() => {
    const a = process.env.REACT_APP_API_BASE?.trim();
    const b = process.env.REACT_APP_BACKEND_URL?.trim();
    return a || b || window.location.origin;
  }, []);
  return apiBase;
}

/**
 * Hook to manage selected files and drag-over state with .ts validation
 */
function useFilePicker() {
  const [files, setFiles] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  const validate = useCallback((list) => {
    // Only .ts files accepted
    const accepted = [];
    const rejected = [];
    Array.from(list).forEach((f) => {
      if (f.name?.toLowerCase().endsWith('.ts')) {
        accepted.push(f);
      } else {
        rejected.push(f.name);
      }
    });
    if (rejected.length) {
      setError(`Only .ts files are allowed. Rejected: ${rejected.join(', ')}`);
    } else {
      setError('');
    }
    return accepted;
  }, []);

  const addFiles = useCallback((list) => {
    const accepted = validate(list);
    setFiles((prev) => [...prev, ...accepted]);
  }, [validate]);

  const clear = useCallback(() => {
    setFiles([]);
    setError('');
  }, []);

  return {
    files,
    addFiles,
    clear,
    dragOver, setDragOver,
    error
  };
}

/**
 * Upload a list of files to /api/upload with progress callback.
 * Uses XHR to get reliable per-request progress events.
 */
// PUBLIC_INTERFACE
async function uploadFiles({ apiBase, files, onProgress, signal }) {
  /** Upload .ts files to the backend.
   * Parameters:
   * - apiBase: string - Base URL for backend API
   * - files: File[] - Files to upload
   * - onProgress: (percent:number) => void - progress callback
   * - signal: AbortSignal - to cancel upload
   * Returns: Promise<{ok:boolean, status:number, body?:any, error?:string}>
   */
  return new Promise((resolve) => {
    if (!files?.length) {
      resolve({ ok: false, status: 400, error: 'No files to upload' });
      return;
    }
    const url = `${apiBase.replace(/\/$/, '')}/api/upload`;

    const form = new FormData();
    files.forEach((f) => form.append('files', f, f.name));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.round((evt.loaded / evt.total) * 100);
        onProgress(pct);
      }
    };

    xhr.onreadystatechange = () => {
      if (xhr.readyState === 4) {
        const status = xhr.status;
        const isOk = status >= 200 && status < 300;
        let body = undefined;
        try { body = xhr.responseText ? JSON.parse(xhr.responseText) : undefined; } catch (_e) {}
        resolve({ ok: isOk, status, body, error: isOk ? undefined : (body?.error || xhr.statusText) });
      }
    };

    xhr.onerror = () => {
      resolve({ ok: false, status: xhr.status || 0, error: 'Network error during upload' });
    };

    if (signal) {
      signal.addEventListener('abort', () => {
        try { xhr.abort(); } catch (_e) {}
        resolve({ ok: false, status: 0, error: 'Upload aborted' });
      }, { once: true });
    }

    xhr.send(form);
  });
}

function bytesReadable(n) {
  if (n == null || Number.isNaN(n)) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let u = 0;
  let num = n;
  while (num >= 1024 && u < units.length - 1) {
    num /= 1024;
    u++;
  }
  return `${num.toFixed(1)} ${units[u]}`;
}

function EnvInfo() {
  const rows = [
    ['API Base', process.env.REACT_APP_API_BASE || '(unset)'],
    ['Backend URL', process.env.REACT_APP_BACKEND_URL || '(unset)'],
    ['Frontend URL', process.env.REACT_APP_FRONTEND_URL || window.location.origin],
    ['WS URL', process.env.REACT_APP_WS_URL || '(unset)'],
    ['Node Env', process.env.REACT_APP_NODE_ENV || process.env.NODE_ENV],
    ['Port', process.env.REACT_APP_PORT || '3000'],
    ['Log Level', process.env.REACT_APP_LOG_LEVEL || 'info'],
    ['Health Path', process.env.REACT_APP_HEALTHCHECK_PATH || '/health'],
    ['Feature Flags', process.env.REACT_APP_FEATURE_FLAGS || '(none)'],
    ['Experiments', process.env.REACT_APP_EXPERIMENTS_ENABLED || 'false'],
  ];
  return (
    <aside className="env-card" aria-label="Environment information">
      <div className="env-title">
        Environment
        <span className="badge">Ocean Professional</span>
      </div>
      <div className="env-grid">
        {rows.map(([k, v]) => (
          <div className="kv" key={k}>
            <div className="k">{k}</div>
            <div className="v" title={String(v)}>{String(v)}</div>
          </div>
        ))}
      </div>
    </aside>
  );
}

function UploadCard() {
  const apiBase = useApiBase();
  const { files, addFiles, clear, dragOver, setDragOver, error } = useFilePicker();
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState({ type: 'idle', message: '' });
  const [uploading, setUploading] = useState(false);
  const abortRef = useRef(null);

  const onSelectClick = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const onInputChange = useCallback((e) => {
    if (e.target?.files?.length) {
      addFiles(e.target.files);
      e.target.value = '';
    }
  }, [addFiles]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    if (e.dataTransfer?.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  }, [addFiles, setDragOver]);

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  }, [setDragOver]);

  const onDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, [setDragOver]);

  const startUpload = useCallback(async () => {
    if (!files.length) {
      setStatus({ type: 'error', message: 'Please select at least one .ts file.' });
      return;
    }
    setProgress(0);
    setStatus({ type: 'info', message: 'Uploading...' });
    setUploading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const res = await uploadFiles({
      apiBase,
      files,
      onProgress: setProgress,
      signal: controller.signal
    });

    setUploading(false);
    abortRef.current = null;

    if (res.ok) {
      setStatus({ type: 'success', message: 'Upload complete.' });
      // Optionally clear files after a success:
      // clear();
    } else {
      setStatus({ type: 'error', message: res.error || `Upload failed with status ${res.status}` });
    }
  }, [apiBase, files]);

  const cancelUpload = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
  }, []);

  const totalSize = useMemo(
    () => files.reduce((acc, f) => acc + (f.size || 0), 0),
    [files]
  );

  return (
    <section className="card" aria-label="Upload TypeScript files">
      <div className="card-header">
        <div>
          <div className="title">TypeScript Upload</div>
          <div className="subtitle">Upload .ts files to the server. Only .ts files are accepted.</div>
        </div>
        <div>
          <button className="btn btn-ghost" onClick={clear} disabled={uploading} aria-disabled={uploading}>
            Clear
          </button>
        </div>
      </div>

      <div
        className={`dropzone ${dragOver ? 'dragover' : ''}`}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        role="button"
        aria-label="Drag and drop .ts files here"
        tabIndex={0}
      >
        <p>Drag & drop .ts files here, or</p>
        <div className="actions" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={onSelectClick} disabled={uploading} aria-disabled={uploading}>
            Browse files
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".ts"
            multiple
            onChange={onInputChange}
            style={{ display: 'none' }}
            aria-hidden="true"
          />
          <button className="btn btn-primary" onClick={startUpload} disabled={uploading || files.length === 0}>
            {uploading ? 'Uploading…' : 'Upload'}
          </button>
          {uploading && (
            <button className="btn" onClick={cancelUpload}>
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="file-list" aria-live="polite">
        {files.map((f, i) => (
          <div className="file-item" key={`${f.name}-${i}`}>
            <div className="file-name" title={f.name}>{f.name}</div>
            <div className="file-meta">{bytesReadable(f.size)}</div>
          </div>
        ))}
        {!files.length && <div className="file-meta">No files selected.</div>}
      </div>

      <div className="progress-wrap">
        <label htmlFor="upload-progress" style={{ display: 'block', marginBottom: 6, color: '#4b5563', fontSize: 13 }}>
          Upload progress
        </label>
        <progress id="upload-progress" className="progress" max="100" value={progress} />
      </div>

      {error && <div className="status error" role="alert">{error}</div>}
      {status.type !== 'idle' && !error && (
        <div
          className={`status ${status.type === 'success' ? 'success' : status.type === 'error' ? 'error' : ''}`}
          role={status.type === 'error' ? 'alert' : 'status'}
        >
          {status.message}
        </div>
      )}
    </section>
  );
}

// PUBLIC_INTERFACE
function App() {
  /** Main entry: renders UploadCard and EnvInfo with Ocean Professional styling. */
  return (
    <div className="App">
      <main className="container">
        <UploadCard />
        <EnvInfo />
      </main>
    </div>
  );
}

export default App;
