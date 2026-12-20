import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('Application boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) friendly = `${parsed.error} (${parsed.operationType || ''} ${parsed.path || ''})`;
      } catch {
        // plain string message
      }
      return (
        <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5E2DC] p-8">
            <h1 className="font-display-agency text-2xl text-[#0F2038] mb-3">
              Brahim Machet
            </h1>
            <p className="text-sm text-[#3E4C61] mb-4 leading-relaxed">
              The interface encountered a recoverable error while communicating with the database.
            </p>
            <div className="bg-[#F2F0EB] border border-[#E5E2DC] p-4 font-mono text-xs text-[#0F2038] break-words mb-6">
              {friendly}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#0F2038] text-white text-sm font-medium hover:bg-[#1B3152] transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
