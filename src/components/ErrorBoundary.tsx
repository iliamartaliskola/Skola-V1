import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendlyMsg = `${parsed.operationType?.toUpperCase() || 'OP'} (${parsed.path || ''}): ${parsed.error}`;
        }
      } catch {
        // Plain error message
      }

      return (
        <div className="min-h-screen bg-[#FBF9F5] text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5DDD0] rounded-xl p-8 shadow-sm">
            <h2 className="font-display text-2xl font-semibold text-[#8B1E24] mb-3">
              დაფიქსირდა ტექნიკური შეფერხება
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed mb-4">
              მონაცემების დამუშავებისას მოხდა შეცდომა. გთხოვთ განაახლოთ გვერდი ან სცადოთ ხელახლა.
            </p>
            <div className="bg-[#F3EDE2] rounded-lg p-3 text-xs font-mono text-[#1C1917] break-words mb-6">
              {friendlyMsg || 'Unknown error'}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#8B1E24] rounded-lg hover:bg-[#70161B] transition-colors cursor-pointer"
            >
              გვერდის განახლება
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
