import { Component, type ErrorInfo, type ReactNode } from 'react'

interface State {
  error: Error | null
}

/** Catches render errors so a thrown component never blanks the transparent overlay. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[basket] render error:', error, info.componentStack)
  }

  render(): ReactNode {
    const { error } = this.state
    if (error) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#0a0d14] p-6 text-center">
          <div className="text-sm font-semibold text-rose-300">basket hit a rendering error</div>
          <pre className="max-h-44 max-w-full overflow-auto rounded-lg bg-black/50 p-3 text-left text-[11px] text-white/60">
            {String(error.stack || error.message || error)}
          </pre>
          <button
            className="rounded-lg border border-white/15 bg-white/10 px-3 py-1 text-xs text-white transition hover:bg-white/20"
            onClick={() => location.reload()}
          >
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
