import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = '應用程式發生未預期的錯誤，請重新整理頁面。';
    if (error.message.includes('Quota exceeded')) {
      readable =
        '資料庫今日免費配額已達上限，配額將於太平洋時間午夜重置，請稍後再試。';
    } else if (error.message.includes('Missing or insufficient permissions')) {
      readable = '存取權限不足，請確認您已使用已驗證的 Google 帳號登入。';
    }
    return {
      hasError: true,
      message: readable,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0C0E] text-[#F4F5F7] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-[#131519] border border-white/10 rounded-xl p-8 text-center">
            <h2 className="text-xl font-semibold text-[#F4F5F7] mb-3">
              暫時無法載入頁面
            </h2>
            <p className="text-sm text-[#A0A6B1] leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-5 py-2.5 text-sm font-medium bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
            >
              重新載入
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
