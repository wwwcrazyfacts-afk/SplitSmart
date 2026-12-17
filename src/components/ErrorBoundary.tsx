import React from 'react';
import { IconAlert, IconRotateCcw } from './Icons';
import { formatUserError } from '../utils/errorMessages';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: formatUserError(
        error,
        'An unexpected error occurred while loading your workspace.'
      ),
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#18352D]">
              <IconAlert className="w-5 h-5 text-[#92600A] shrink-0" />
              <h2 className="text-lg font-semibold">Something went wrong</h2>
            </div>
            <p className="text-sm text-[#68756E] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg"
            >
              <IconRotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
