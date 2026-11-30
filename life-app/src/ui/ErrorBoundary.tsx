import { Component, type ReactNode } from 'react';

/** If a screen ever throws, show a way back instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="screen" aria-label="Something went wrong">
        <div className="screen__inner">
          <h1 className="title">Oops</h1>
          <p className="lede">Something went wrong on this screen. Sorry about that.</p>
          <button className="btn" onClick={() => location.reload()}>Start again</button>
        </div>
      </main>
    );
  }
}
