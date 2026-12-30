import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (friendly.includes('permission-denied') || friendly.includes('Missing or insufficient permissions')) {
        friendly = 'Database permission check blocked an action. Try signing out and signing back in.';
      } else if (friendly.includes('Quota exceeded')) {
        friendly = 'Daily Firestore free-tier quota was reached. Quota resets at midnight Pacific time.';
      }

      return (
        <div className="min-h-screen w-full bg-[#07090E] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-4">
            <h1 className="font-display text-xl font-semibold text-slate-100">
              Flight Computer Interrupted
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-cyan-500 text-slate-950 rounded-md hover:bg-cyan-400 transition-colors"
            >
              Restart Flight Deck
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
