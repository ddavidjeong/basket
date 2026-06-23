import { useEffect, useRef, useState } from 'react'
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import type { Chat } from '../../../shared/types'

interface Data {
  chat: Chat
  dim: boolean
  hovered: boolean
  onHover: (id: string | null) => void
  onClose: () => void
  onRename: (t: string) => void
}

export default function ChatNode({ data, selected }: NodeProps): JSX.Element {
  const { chat, dim, hovered, onHover, onClose, onRename } = data as unknown as Data
  const bodyRef = useRef<HTMLDivElement>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(chat.title)

  // Attach to the (main-process) pty for this chat. Survives view switches.
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    const term = new Terminal({
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace',
      fontSize: 12.5,
      lineHeight: 1.15,
      cursorBlink: true,
      allowTransparency: true,
      allowProposedApi: true,
      theme: {
        background: 'rgba(0,0,0,0)',
        foreground: '#e8eaed',
        cursor: '#7dd3fc',
        selectionBackground: 'rgba(125,211,252,0.30)'
      }
    })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(el)

    let disposed = false
    let inputSub: { dispose(): void } | null = null
    const refit = (): void => {
      const node = bodyRef.current
      // Skip while hidden (display:none -> 0x0) so we never fit/resize to zero.
      if (!node || !node.clientWidth || !node.clientHeight) return
      try {
        fit.fit()
        window.api.pty.resize(chat.id, term.cols, term.rows)
      } catch {
        /* ignore */
      }
    }

    const off = window.api.pty.onData(chat.id, (d) => term.write(d))
    const offExit = window.api.pty.onExit(chat.id, () => {})
    ;(async () => {
      const buf = await window.api.pty.attach(chat.id)
      if (disposed) return
      if (buf) term.write(buf)
      requestAnimationFrame(refit)
      inputSub = term.onData((s) => window.api.pty.write(chat.id, s))
    })()

    const ro = new ResizeObserver(() => refit())
    ro.observe(el)

    return () => {
      disposed = true
      ro.disconnect()
      off()
      offExit()
      inputSub?.dispose()
      window.api.pty.detach(chat.id)
      term.dispose()
    }
  }, [chat.id])

  const commitRename = (): void => {
    setEditing(false)
    const t = draft.trim()
    if (t && t !== chat.title) onRename(t)
    else setDraft(chat.title)
  }

  const accent = chat.color
  const lit = hovered || selected
  const statusDot = chat.status === 'running' ? 'bg-emerald-400' : 'bg-rose-400'

  return (
    <div
      onMouseEnter={() => onHover(chat.id)}
      onMouseLeave={() => onHover(null)}
      className="flex h-full w-full flex-col overflow-hidden rounded-xl border bg-black/40 shadow-2xl backdrop-blur-md transition-opacity"
      style={{
        opacity: dim ? 0.35 : 1,
        borderColor: lit ? accent : 'rgba(255,255,255,0.10)',
        boxShadow: lit
          ? `0 0 0 1px ${accent}88, 0 24px 60px rgba(0,0,0,0.55)`
          : '0 16px 40px rgba(0,0,0,0.45)'
      }}
    >
      <NodeResizer
        minWidth={340}
        minHeight={220}
        isVisible={!!selected}
        lineClassName="!border-sky-400/30"
        handleClassName="!h-2 !w-2 !rounded-sm !border-0 !bg-sky-400"
        onResizeEnd={(_e, p) =>
          window.api.chat.setGeometry(chat.id, { x: p.x, y: p.y, w: p.width, h: p.height })
        }
      />
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !border-0" style={{ background: accent }} />
      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !border-0" style={{ background: accent }} />

      {/* header = drag handle */}
      <div
        className="card-drag-handle flex h-9 shrink-0 cursor-grab items-center gap-2 border-b border-white/10 bg-white/5 px-2.5 active:cursor-grabbing"
        style={{ boxShadow: `inset 3px 0 0 ${accent}` }}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${statusDot}`} />
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename()
              if (e.key === 'Escape') {
                setDraft(chat.title)
                setEditing(false)
              }
            }}
            className="nodrag min-w-0 flex-1 rounded bg-white/10 px-1 text-xs text-white outline-none"
          />
        ) : (
          <span
            className="min-w-0 flex-1 truncate text-xs font-medium text-white/90"
            onDoubleClick={() => {
              setDraft(chat.title)
              setEditing(true)
            }}
            title="Double-click to rename"
          >
            {chat.title}
          </span>
        )}
        <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-white/55">
          {chat.kind}
        </span>
        {chat.gitBranch && (
          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/45">
            {chat.gitBranch}
          </span>
        )}
        <button
          className="nodrag ml-1 shrink-0 rounded px-1.5 text-white/40 transition hover:bg-white/10 hover:text-white/90"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
        >
          ✕
        </button>
      </div>

      {/* terminal */}
      <div
        ref={bodyRef}
        className="nodrag nowheel min-h-0 flex-1 overflow-hidden px-2 py-1.5"
        onMouseDown={(e) => e.stopPropagation()}
      />
    </div>
  )
}
