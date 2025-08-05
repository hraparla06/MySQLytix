"use client";

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

class ErrorBoundaryClass extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log error to monitoring service
    console.error('Error Boundary caught an error:', error, errorInfo);
    
    // Call custom error handler if provided
    this.props.onError?.(error, errorInfo);
    
    // TODO: Send error to logging service (e.g., Sentry, CloudWatch)
  }

  handleReset = () => {
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        const FallbackComponent = this.props.fallback;
        return <FallbackComponent error={this.state.error!} resetError={this.handleReset} />;
      }

      return (
        <Card className="p-6 border-red-200 bg-red-50">
          <div className="flex flex-col items-center text-center space-y-4">
            <AlertTriangle className="h-12 w-12 text-red-500" />
            <div>
              <h3 className="text-lg font-semibold text-red-900 mb-2">
                Something went wrong
              </h3>
              <p className="text-sm text-red-700 mb-4">
                An error occurred while loading this component. Please try refreshing the page.
              </p>
            </div>
            <Button 
              onClick={this.handleReset}
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-100"
            >
              Try Again
            </Button>
          </div>
        </Card>
      );
    }

    return this.props.children;
  }
}

// Wrapper component for easier usage
export function ErrorBoundary({ children, ...props }: ErrorBoundaryProps) {
  return (
    <ErrorBoundaryClass {...props}>
      {children}
    </ErrorBoundaryClass>
  );
}

// Specialized error fallback for metrics components
export function MetricsErrorFallback({ error, resetError }: { error: Error; resetError: () => void }) {
  return (
    <Card className="p-6 border-red-200 bg-red-50">
      <div className="flex flex-col items-center text-center space-y-4">
        <AlertTriangle className="h-10 w-10 text-red-500" />
        <div>
          <h3 className="text-lg font-semibold text-red-900 mb-2">
            Failed to load metrics
          </h3>
          <p className="text-sm text-red-700 mb-4">
            Unable to fetch data from AWS CloudWatch or RDS. Please check your connection and try again.
          </p>
          <details className="text-xs text-red-600 mt-2">
            <summary className="cursor-pointer">Error details</summary>
            <pre className="mt-2 text-left bg-red-100 p-2 rounded">
              {error.message}
            </pre>
          </details>
        </div>
        <Button 
          onClick={resetError}
          variant="outline"
          className="border-red-300 text-red-700 hover:bg-red-100"
        >
          Retry
        </Button>
      </div>
    </Card>
  );
}
