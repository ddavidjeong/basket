import { useMemo, useState } from 'react'
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  Position,
  type Edge,
  type Node,
  type NodeProps
} from '@xyflow/react'
import type { Chat, Link } from '../../../shared/types'
import { neighbors } from '../lib/graph'
import { MapGlyph } from '../assets/BasketLogo'

interface Props {
  chats: Chat[]
  links: Link[]
  search: string
  onFocusChat: (id: string) => void
}

// Hidden, centered handles so straight edges read as clean mind-map spokes.
const hiddenHandle: React.CSSProperties = {
  left: '50%',
  top: '50%',
  transform: 'translate(-50%,-50%)',
  opacity: 0,
  pointerEvents: 'none',
  border: 'none',
  background: 'transparent'
}
function Spokes(): JSX.Element {
  return (
    <>
      <Handle type="target" position={Position.Top} style={hiddenHandle} />
      <Handle type="source" position={Position.Top} id="s" style={hiddenHandle} />
    </>
  )
}

function RootNode({ data }: NodeProps): JSX.Element {
  const d = data as { dim?: boolean }
  return (
    <div
      style={{ opacity: d.dim ? 0.3 : 1 }}
      className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white shadow-xl backdrop-blur-md"
    >
      <Spokes />
      🖥️ This Mac
    </div>
  )
}

function FolderNode({ data }: NodeProps): JSX.Element {
  const d = data as { id: string; cwd: string; count: number; dim?: boolean; hovered?: boolean; onHover: (id: string | null) => void }
  const name = d.cwd.split('/').filter(Boolean).pop() || d.cwd
  return (
    <div
      onMouseEnter={() => d.onHover(d.id)}
      onMouseLeave={() => d.onHover(null)}
      title={d.cwd}
      style={{ opacity: d.dim ? 0.3 : 1, borderColor: d.hovered ? '#cbd5e1' : 'rgba(255,255,255,0.12)' }}
      className="flex w-[140px] flex-col items-center gap-1 rounded-2xl border bg-white/[0.06] px-3 py-2 text-center shadow-lg backdrop-blur-md transition-all"
    >
      <Spokes />
      <div className="text-xl">📁</div>
      <div className="w-full truncate text-xs font-semibold text-white/90">{name}</div>
      <div className="text-[10px] text-white/40">
        {d.count} chat{d.count === 1 ? '' : 's'}
      </div>
    </div>
  )
}

function MapChatNode({ data }: NodeProps): JSX.Element {
  const d = data as { chat: Chat; dim?: boolean; hovered?: boolean; onHover: (id: string | null) => void; onFocus: (id: string) => void }
  const c = d.chat
  return (
    <div
      onMouseEnter={() => d.onHover(c.id)}
      onMouseLeave={() => d.onHover(null)}
      onClick={() => d.onFocus(c.id)}
      title={`${c.title} — open on canvas`}
      style={{
        opacity: d.dim ? 0.3 : 1,
        borderColor: d.hovered ? c.color : 'rgba(255,255,255,0.12)',
        boxShadow: d.hovered ? `0 0 0 1px ${c.color}, 0 0 20px ${c.color}66` : '0 8px 24px rgba(0,0,0,0.4)'
      }}
      className="flex w-[152px] cursor-pointer items-center gap-2 rounded-2xl border bg-black/45 px-2.5 py-2 shadow-lg backdrop-blur-md transition-all hover:scale-[1.04]"
    >
      <Spokes />
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-black"
        style={{ background: c.color, boxShadow: `0 0 12px ${c.color}99` }}
      >
        {c.title.slice(0, 1).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-semibold text-white/90">{c.title}</div>
        <div className="mt-0.5 flex flex-wrap gap-1">
          <span className="rounded bg-white/10 px-1 py-px text-[9px] uppercase text-white/55">{c.kind}</span>
          {c.gitBranch && <span className="rounded bg-white/10 px-1 py-px text-[9px] text-white/45">{c.gitBranch}</span>}
          {c.hasClaudeMd && <span className="rounded bg-sky-400/20 px-1 py-px text-[9px] text-sky-200">CLAUDE.md</span>}
          <span
            className={`rounded px-1 py-px text-[9px] ${
              c.status === 'running' ? 'bg-emerald-400/20 text-emerald-200' : 'bg-rose-400/20 text-rose-200'
            }`}
          >
            {c.status}
          </span>
        </div>
      </div>
    </div>
  )
}

export default function MapView({ chats, links, search, onFocusChat }: Props): JSX.Element {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const nodeTypes = useMemo(() => ({ mroot: RootNode, mfolder: FolderNode, mchat: MapChatNode }), [])

  const layout = useMemo(() => {
    const folders = Array.from(new Set(chats.map((c) => c.cwd)))
    const fR = Math.max(360, folders.length * 96)
    const nodes: Node[] = [
      { id: 'root', type: 'mroot', position: { x: 0, y: 0 }, data: {}, draggable: false, selectable: false }
    ]
    const edges: Edge[] = []
    folders.forEach((cwd, i) => {
      const fa = folders.length ? (i / folders.length) * Math.PI * 2 : 0
      const fx = Math.cos(fa) * fR
      const fy = Math.sin(fa) * fR
      const fid = 'folder:' + cwd
      const fchats = chats.filter((c) => c.cwd === cwd)
      nodes.push({
        id: fid,
        type: 'mfolder',
        position: { x: fx, y: fy },
        data: { id: fid, cwd, count: fchats.length },
        draggable: false
      })
      edges.push({ id: 'e-root-' + fid, source: 'root', target: fid, type: 'straight', data: { kind: 'struct' } })
      // Orbit radius grows with chat count; angular step keeps ~card-width spacing,
      // but the total fan is capped so many chats never wrap past ~290° and overlap.
      const cR = Math.max(165, fchats.length * 30)
      const ideal = 2 * Math.asin(Math.min(0.92, 168 / (2 * cR)))
      const maxArc = Math.PI * 1.6
      const step = fchats.length > 1 ? Math.min(ideal, maxArc / (fchats.length - 1)) : 0
      const spread = (fchats.length - 1) / 2
      fchats.forEach((c, j) => {
        const ca = fa + (j - spread) * step
        nodes.push({
          id: c.id,
          type: 'mchat',
          position: { x: fx + Math.cos(ca) * cR, y: fy + Math.sin(ca) * cR },
          data: { chat: c },
          draggable: false
        })
        edges.push({
          id: 'e-' + fid + '-' + c.id,
          source: fid,
          target: c.id,
          type: 'straight',
          data: { kind: 'belong', color: c.color }
        })
      })
    })
    links.forEach((l) =>
      edges.push({ id: 'ml-' + l.id, source: l.from, target: l.to, type: 'straight', data: { kind: 'link' } })
    )
    return { nodes, edges }
  }, [chats, links])

  const edgePairs = useMemo(
    () => layout.edges.map((e) => ({ source: e.source as string, target: e.target as string })),
    [layout]
  )
  const active = useMemo(() => {
    if (hoveredId) return neighbors(hoveredId, edgePairs)
    const q = search.trim().toLowerCase()
    if (q) {
      const s = new Set<string>()
      for (const c of chats) {
        if (c.title.toLowerCase().includes(q) || c.cwd.toLowerCase().includes(q)) {
          s.add(c.id)
          s.add('folder:' + c.cwd)
        }
      }
      return s.size ? s : null
    }
    return null
  }, [hoveredId, search, chats, edgePairs])

  const rfNodes = useMemo(
    () =>
      layout.nodes.map((n) => ({
        ...n,
        data: {
          ...n.data,
          dim: active ? !active.has(n.id) : false,
          hovered: hoveredId === n.id,
          onHover: setHoveredId,
          onFocus: onFocusChat
        }
      })),
    [layout, active, hoveredId, onFocusChat]
  )

  const rfEdges = useMemo(
    () =>
      layout.edges.map((e) => {
        const kind = (e.data as { kind: string }).kind
        const dim = active ? !(active.has(e.source as string) && active.has(e.target as string)) : false
        let stroke = '#94a3b8'
        let width = 1.5
        let base = 0.22
        if (kind === 'belong') {
          stroke = (e.data as { color: string }).color
          width = 2
          base = 0.45
        }
        if (kind === 'link') {
          stroke = '#7dd3fc'
          width = 2.5
          base = 0.95
        }
        return {
          ...e,
          animated: kind === 'link' && !dim,
          style: {
            stroke,
            strokeWidth: width,
            opacity: dim ? 0.07 : base,
            filter: kind === 'link' && !dim ? 'drop-shadow(0 0 5px rgba(125,211,252,0.8))' : undefined
          }
        } as Edge
      }),
    [layout, active]
  )

  return (
    <ReactFlow
      nodes={rfNodes}
      edges={rfEdges}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.25, maxZoom: 1.1 }}
      proOptions={{ hideAttribution: true }}
      minZoom={0.15}
      maxZoom={1.6}
      deleteKeyCode={null}
      nodesDraggable={false}
      nodesConnectable={false}
    >
      <Background variant={BackgroundVariant.Dots} gap={30} size={1.4} color="rgba(255,255,255,0.10)" />
      <MiniMap
        pannable
        zoomable
        className="!bg-black/40"
        maskColor="rgba(0,0,0,0.55)"
        nodeColor={(n) => ((n.data as { chat?: Chat })?.chat?.color) || '#64748b'}
        nodeStrokeColor="transparent"
      />
      <Controls className="!bg-black/40" />
      {chats.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-center">
          <MapGlyph size={46} />
          <div className="text-sm text-white/70">No chats to map yet</div>
          <div className="text-xs text-white/40">Create a chat and it’ll appear here, linked to its folder</div>
        </div>
      )}
    </ReactFlow>
  )
}
