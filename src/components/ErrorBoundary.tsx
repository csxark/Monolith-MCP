import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'An unexpected rendering error occurred.' };
  }

  componentDidCatch(error: Error): void {
    console.error('Monolith MCP ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F1EBE0] p-6 text-[#111110]">
          <div className="max-w-md border border-[#D9CFC0] bg-[#FAF7F2] p-6">
            <p className="text-xs font-medium text-[#8A7A63]">Workspace Recovery</p>
            <h1 className="mt-1 text-xl font-semibold">Something went wrong</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5C574F]">{this.state.message}</p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="bg-[#111110] px-4 py-2 text-xs font-medium text-[#FAF7F2] cursor-pointer"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="border border-[#D9CFC0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111110] cursor-pointer"
              >
                Reload Studio
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
