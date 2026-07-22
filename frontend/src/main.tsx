import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

// Error boundary to catch rendering errors
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: string | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error: error.message + '\n' + error.stack };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 40, color: 'red', background: '#1e293b', minHeight: '100vh', fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
          <h1>Rendering Error</h1>
          <pre>{this.state.error}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

async function initializeApp() {
  try {
    const { default: App } = await import('./App.tsx');
    const root = document.getElementById('root');
    if (root) {
      createRoot(root).render(
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      );
    }
  } catch (e: any) {
    console.error('[main] Failed to load app:', e);
    const root = document.getElementById('root');
    if (root) {
      root.innerHTML = `<div style="padding:40px;color:red;background:#1e293b;min-height:100vh;font-family:monospace;white-space:pre-wrap;">
        <h1>Load Error</h1>
        <pre>${e?.message || e}\n\n${e?.stack || ''}</pre>
      </div>`;
    }
  }
}

initializeApp();