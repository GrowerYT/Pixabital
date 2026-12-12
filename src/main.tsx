import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const PRELOAD_RELOAD_KEY = 'alteria_preload_reloaded';

// Automatically recover once if a stale lazy-loaded chunk hash fails after a rebuild/redeploy
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      if (!sessionStorage.getItem(PRELOAD_RELOAD_KEY)) {
        sessionStorage.setItem(PRELOAD_RELOAD_KEY, '1');
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      try {
        sessionStorage.removeItem(PRELOAD_RELOAD_KEY);
      } catch {
        // ignore storage restrictions
      }
    }, 5000);
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'An unexpected interface error occurred.';
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown) {
    // Recover seamlessly once if a lazy chunk import failed or pulled a mismatched Vite dev ?v= React copy
    const msg = error instanceof Error ? error.message : String(error ?? '');
    if (
      /dynamically imported module|ChunkLoadError|Loading chunk|Invalid hook call|reading '(?:useState|useEffect|useMemo|useRef|useCallback|useContext)'/i.test(
        msg
      ) &&
      typeof window !== 'undefined'
    ) {
      try {
        if (!sessionStorage.getItem(PRELOAD_RELOAD_KEY)) {
          sessionStorage.setItem(PRELOAD_RELOAD_KEY, '1');
          window.location.reload();
        }
      } catch {
        // ignore storage restrictions
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#070e1e',
            color: '#ecf6ff',
            padding: '24px',
            fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '420px',
              width: '100%',
              background: 'linear-gradient(180deg, rgba(16,32,60,0.96), rgba(8,16,34,0.98))',
              border: '2px solid #38bdf8',
              borderRadius: '14px',
              padding: '24px',
              textAlign: 'center',
              boxShadow: '0 18px 48px rgba(0, 0, 0, 0.7)',
            }}
          >
            <h1
              style={{
                margin: 0,
                fontSize: '18px',
                fontWeight: 700,
                color: '#7dd3fc',
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
              }}
            >
              Alteria Recovery
            </h1>
            <p
              style={{
                margin: '12px 0 18px',
                fontSize: '13px',
                lineHeight: 1.5,
                color: '#cbdcf0',
              }}
            >
              {this.state.message || 'The game interface encountered a temporary glitch.'}
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.removeItem(PRELOAD_RELOAD_KEY);
                } catch {
                  // ignore
                }
                window.location.reload();
              }}
              style={{
                cursor: 'pointer',
                padding: '10px 18px',
                borderRadius: '8px',
                border: '1.5px solid #38bdf8',
                background: 'linear-gradient(180deg, #0ea5e9, #0284c7)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '13px',
              }}
            >
              Reload Alteria
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
