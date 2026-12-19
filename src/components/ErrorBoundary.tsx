import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function parseFriendlyMessage(rawError: string): string {
  try {
    const parsed = JSON.parse(rawError) as { error?: string; operationType?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Your account does not have permission to access that record. Please sign in with a verified Google account and try again.';
      }
      return `Unable to complete ${parsed.operationType || 'data'} request right now. Please check your connection and try again.`;
    }
  } catch {
    // plain error string
  }
  return 'Something interrupted your health workspace. Refreshing usually resolves this cleanly.';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: parseFriendlyMessage(error.message),
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Oculus ErrorBoundary caught error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] p-6">
          <div className="bento-card w-full max-w-md space-y-4 rounded-[26px] p-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#EF4444]">
              <AlertTriangle className="h-6 w-6" />
            </span>
            <h1 className="text-xl font-bold text-[#111827]">We hit a brief snag</h1>
            <p className="text-sm leading-relaxed text-[#4B5563]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mx-auto inline-flex items-center gap-2 rounded-full bg-[#14181F] px-5 py-2.5 text-xs font-bold text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
