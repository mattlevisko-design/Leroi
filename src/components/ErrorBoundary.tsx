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
    return { hasError: true, message: error.message || 'Une erreur inattendue est survenue.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen kg-bg text-[#F4F6FA] flex items-center justify-center p-6">
          <div className="max-w-lg w-full kg-panel rounded-2xl p-8 space-y-4">
            <p className="text-xs text-[#38BDF8] font-semibold">Système Leroi Store</p>
            <h2 className="font-display text-2xl font-bold text-[#F4F6FA]">
              Incident technique détecté
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Une erreur est survenue lors de la communication avec les services de Leroi Store.
            </p>
            <pre className="text-xs font-mono-num bg-[#0B0F1A] border border-slate-400/20 rounded-xl p-3 text-[#FF9500] overflow-x-auto">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="kg-btn-primary px-5 py-2.5 text-sm cursor-pointer"
            >
              Recharger la boutique
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
