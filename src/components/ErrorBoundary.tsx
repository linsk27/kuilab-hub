import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(err: unknown) {
    if (typeof console !== 'undefined') {
      console.error('[KuiLab ErrorBoundary]', err);
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const docLang =
      typeof document !== 'undefined' ? (document.documentElement.lang || 'zh').toLowerCase() : 'zh';
    const isZh = docLang.startsWith('zh');
    const isJa = docLang.startsWith('ja');
    const isFr = docLang.startsWith('fr');
    const desc = isZh
      ? '页面视图遇到临时状态冲突，点击下方按钮即可恢复。'
      : isJa
        ? '一時的な表示エラーが発生しました。下のボタンで復旧できます。'
        : isFr
          ? 'Un conflit temporaire est survenu. Cliquez ci-dessous pour recharger.'
          : 'A temporary view state error occurred. Click below to recover.';
    const btn = isZh ? '重新加载视图' : isJa ? 'ビューを再読み込み' : isFr ? 'Recharger la vue' : 'Reload View';
    return (
      <div className="mx-auto flex min-h-[40vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="font-mono-ui text-xs tracking-widest text-[var(--text-3)]">
          VIEW RECOVERY
        </p>
        <p className="text-sm text-[var(--text-2)]">{desc}</p>
        <button
          type="button"
          onClick={() => this.setState({ hasError: false })}
          className="cursor-pointer rounded-full bg-[var(--invert-bg)] px-4 py-1.5 text-xs font-medium text-[var(--invert-text)] transition hover:opacity-90"
        >
          {btn}
        </button>
      </div>
    );
  }
}
