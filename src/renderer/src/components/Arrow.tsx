import { useEffect, useState } from 'react'
import type { Chat } from '../../../shared/types'
import BasketLogo, { MapGlyph } from '../assets/BasketLogo'

const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

export default function Arrow(): JSX.Element {
  const [chats, setChats] = useState<Chat[]>([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    window.api.store.get().then((s) => setChats(s.chats))
    return window.api.store.onChange((s) => setChats(s.chats))
  }, [])

  // Size the window to exactly its content (so it isn't a transparent click trap).
  useEffect(() => {
    window.api.arrowResize(open ? { width: 64, height: 64 + chats.length * 50 + 10 } : { width: 64, height: 64 })
  }, [open, chats.length])

  return (
    <div
      className="flex h-screen w-full flex-col items-center gap-2 pt-2"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        title="Open the map"
        onClick={() => {
          window.api.openMap()
          setOpen(false)
        }}
        style={noDrag}
        className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-black/55 shadow-xl backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-black/75"
      >
        <span
          className={`absolute transition-all duration-200 ${open ? 'scale-50 opacity-0' : 'scale-100 opacity-100'}`}
        >
          <BasketLogo size={26} glow />
        </span>
        <span
          className={`absolute transition-all duration-200 ${open ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`}
        >
          <MapGlyph size={24} />
        </span>
      </button>

      <div
        className={`flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto transition-opacity duration-200 ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {chats.map((c) => (
          <button
            key={c.id}
            title={c.title}
            onClick={() => {
              window.api.focusChat(c.id)
              setOpen(false)
            }}
            style={{ borderColor: c.color, background: 'rgba(0,0,0,0.62)', ...noDrag }}
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition-transform hover:scale-110"
          >
            {c.title.slice(0, 1).toUpperCase()}
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-black/40 ${
                c.status === 'running' ? 'bg-emerald-400' : 'bg-rose-400'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
