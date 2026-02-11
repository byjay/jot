
import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
        errorInfo: null
    };

    public static getDerivedStateFromError(error: Error): State {
        // Update state so the next render will show the fallback UI.
        return { hasError: true, error, errorInfo: null };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("Uncaught error:", error, errorInfo);
        this.setState({ errorInfo });
    }

    public render() {
        if (this.state.hasError) {
            return (
                <div className="fixed inset-0 flex items-center justify-center p-6 bg-red-50 text-red-900 font-mono text-sm overflow-auto">
                    <div className="max-w-2xl bg-white p-6 rounded-lg shadow-xl border border-red-200">
                        <h1 className="text-xl font-bold mb-4 flex items-center gap-2">
                            <span className="material-icons-round text-red-600">error_outline</span>
                            System Crash Detected (Agent KBJ2 Report)
                        </h1>
                        <p className="mb-4">
                            We encountered an unrecoverable rendering error. Please report this to the Supreme Commander.
                        </p>
                        <div className="bg-gray-100 p-4 rounded overflow-x-auto mb-4 border border-gray-200">
                            <p className="font-bold text-red-700">{this.state.error?.toString()}</p>
                            <pre className="text-xs text-gray-600 mt-2 whitespace-pre-wrap">
                                {this.state.errorInfo?.componentStack}
                            </pre>
                        </div>
                        <button
                            onClick={() => window.location.reload()}
                            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
                        >
                            Reload System
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
