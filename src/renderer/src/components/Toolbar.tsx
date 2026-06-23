import BasketLogo from '../assets/BasketLogo'

export type Mode = 'canvas' | 'map'

interface Props {
  mode: Mode
  setMode: (m: Mode) => void
  search: string
  setSearch: (s: string) => void
  chatCount: number
  onNewClaude: () => void
  onNewShell: () => void
  onHide: () => void
}

const btn =
  'rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/85 ' +
  'transition hover:border-white/20 hover:bg-white/10 active:scale-95'

const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

export default function Toolbar(p: Props): JSX.Element {
  return (
    <div
      className="flex h-12 shrink-0 items-center gap-3 border-b border-white/10 px-3"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <span className="flex select-none items-center gap-1.5 text-sm font-semibold tracking-tight text-white">
        <BasketLogo size={17} /> basket
      </span>

      {/* segmented control */}
      <div className="flex rounded-lg bg-white/5 p-0.5 text-xs" style={noDrag}>
        {(['canvas', 'map'] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => p.setMode(m)}
            className={`rounded-md px-3 py-1 font-medium transition ${
              p.mode === m ? 'bg-white/15 text-white shadow' : 'text-white/55 hover:text-white/80'
            }`}
          >
            {m === 'canvas' ? 'Canvas' : 'Map'}
          </button>
        ))}
      </div>

      <input
        id="basket-search"
        value={p.search}
        onChange={(e) => p.setSearch(e.target.value)}
        placeholder="Search chats…  ⌘F"
        style={noDrag}
        className="w-56 rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-white placeholder-white/35 outline-none transition focus:border-sky-400/50 focus:bg-white/10"
      />

      <div className="ml-auto flex items-center gap-2" style={noDrag}>
        <span className="select-none text-[11px] text-white/35">
          {p.chatCount} chat{p.chatCount === 1 ? '' : 's'}
        </span>
        <button className={btn} onClick={p.onNewClaude}>
          + Claude chat
        </button>
        <button className={btn} onClick={p.onNewShell}>
          + Shell
        </button>
        <button className={btn} onClick={p.onHide}>
          Hide
        </button>
      </div>
    </div>
  )
}
