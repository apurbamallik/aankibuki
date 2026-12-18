import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(err: Error): BoundaryState {
    return { hasError: true, message: err?.message || 'Unexpected UI error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Aankibuki ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="alpona-bg flex min-h-[100dvh] flex-col items-center justify-center p-6 text-center text-ink">
          <div className="panel max-w-md space-y-3 p-6">
            <h1 className="font-display text-3xl font-extrabold">Oops! Aankibuki paused</h1>
            <p className="text-sm font-semibold text-muted">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-gold w-full py-3 text-lg"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
