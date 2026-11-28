import { Component, type ErrorInfo, type ReactNode } from 'react';
import { uiText } from '../lib/i18n.ts';

interface RouteErrorBoundaryProps {
  children: ReactNode;
}

interface RouteErrorBoundaryState {
  error: Error | null;
}

export default class RouteErrorBoundary extends Component<RouteErrorBoundaryProps, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Route failed to render', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <div className="page">
        <section className="card card-pad route-error" role="alert">
          <h1>{uiText('Không thể tải màn hình')}</h1>
          <p>{uiText('Màn hình này gặp lỗi khi hiển thị. Hãy tải lại ứng dụng hoặc quay về trang chủ.')}</p>
          <div className="row wrap">
            <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>{uiText('Tải lại ứng dụng')}</button>
            <a className="btn btn-secondary" href="#/">{uiText('Về trang chủ')}</a>
          </div>
        </section>
      </div>;
    }

    return this.props.children;
  }
}
