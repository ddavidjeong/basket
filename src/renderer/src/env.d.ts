import type { ChatKind, OverlayCommand, Snapshot } from '../../shared/types'

declare global {
  interface Window {
    api: {
      toggleOverlay(): void
      hideOverlay(): void
      pickFolder(): Promise<string | null>
      openMap(): void
      focusChat(id: string): void
      arrowResize(size: { width: number; height: number }): void
      onCommand(cb: (c: OverlayCommand) => void): () => void
      store: {
        get(): Promise<Snapshot>
        onChange(cb: (s: Snapshot) => void): () => void
      }
      chat: {
        create(opts: { cwd: string; kind: ChatKind }): Promise<string>
        remove(id: string): void
        rename(id: string, title: string): void
        setGeometry(id: string, g: Partial<{ x: number; y: number; w: number; h: number }>): void
        addLink(from: string, to: string): void
        removeLink(id: string): void
      }
      pty: {
        attach(id: string): Promise<string>
        detach(id: string): void
        write(id: string, data: string): void
        resize(id: string, cols: number, rows: number): void
        onData(id: string, cb: (data: string) => void): () => void
        onExit(id: string, cb: (code: number) => void): () => void
      }
    }
  }
}

export {}
