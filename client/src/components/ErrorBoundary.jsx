import { Component } from 'react';
import { ErrorState } from './ui/States.jsx';

// Error boundaries still have to be class components.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <ErrorState message="Something went wrong." onRetry={() => window.location.reload()} />;
  }
}
