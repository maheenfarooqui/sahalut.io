import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("UI error:", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="grid min-h-screen place-items-center bg-mist-100 p-6 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-extrabold text-navy-900">Something went wrong</h1>
          <p className="mt-2 text-muted">The page hit an unexpected error. Reload to try again.</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 rounded-md bg-brand-500 px-5 py-2.5 text-sm font-semibold text-navy-950 hover:bg-brand-600"
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
