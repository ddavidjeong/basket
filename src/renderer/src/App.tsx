import { useCallback, useEffect, useRef, useState } from 'react'
import type { Snapshot } from '../../shared/types'
import Toolbar, { type Mode } from './components/Toolbar'
import CanvasView from './components/CanvasView'
import MapView from './components/MapView'

export type FocusRequest = { id: string; nonce: number }

export default function App(): JSX.Element {
  const [snap, setSnap] = useState<Snapshot>({ chats: [], links: [] })
  const [mode, setMode] = useState<Mode>('canvas')
  const [search, setSearch] = useState('')
  const [focus, setFocus] = useState<FocusRequest | null>(null)
  const nonce = useRef(0)

  useEffect(() => {
    window.api.store.get().then(setSnap)
    const off = window.api.store.onChange(setSnap)
    const offCmd = window.api.onCommand((c) => {
      if (c.type === 'map') setMode('map')
      else if (c.type === 'canvas') setMode('canvas')
      else if (c.type === 'focus') {
        setMode('canvas')
        setFocus({ id: c.id, nonce: ++nonce.current })
      }
    })
    return () => {
      off()
      offCmd()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey && (e.key === 'f' || e.key === 'k')) {
        e.preventDefault()
        document.getElementById('basket-search')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const newChat = useCallback(async (kind: 'claude' | 'shell') => {
    const cwd = await window.api.pickFolder()
    if (!cwd) return
    try {
      const id = await window.api.chat.create({ cwd, kind })
      setMode('canvas')
      setFocus({ id, nonce: ++nonce.current })
    } catch (e) {
      console.error('[basket] failed to create chat:', e)
    }
  }, [])

  const focusChat = useCallback((id: string) => {
    setMode('canvas')
    setFocus({ id, nonce: ++nonce.current })
  }, [])

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-[#0a0d14]/75">
      <Toolbar
        mode={mode}
        setMode={setMode}
        search={search}
        setSearch={setSearch}
        chatCount={snap.chats.length}
        onNewClaude={() => newChat('claude')}
        onNewShell={() => newChat('shell')}
        onHide={() => window.api.hideOverlay()}
      />
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0" style={{ display: mode === 'canvas' ? 'block' : 'none' }}>
          <CanvasView chats={snap.chats} links={snap.links} search={search} focus={focus} />
        </div>
        {mode === 'map' && (
          <div className="absolute inset-0">
            <MapView chats={snap.chats} links={snap.links} search={search} onFocusChat={focusChat} />
          </div>
        )}
      </div>
    </div>
  )
}
