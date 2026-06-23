import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
  type ReactFlowInstance
} from '@xyflow/react'
import ChatNode from './ChatNode'
import type { Chat, Link } from '../../../shared/types'
import { canvasActive } from '../lib/graph'
import BasketLogo from '../assets/BasketLogo'
import type { FocusRequest } from '../App'

interface Props {
  chats: Chat[]
  links: Link[]
  search: string
  focus: FocusRequest | null
}

export default function CanvasView({ chats, links, search, focus }: Props): JSX.Element {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const knownLinks = useRef<Set<string>>(new Set())
  const mountedAt = useRef(Date.now())
  const rf = useRef<ReactFlowInstance | null>(null)

  // Detect freshly-created links and flash them for a beat (delight). Links that
  // arrive during initial hydration (e.g. restored on load) are seeded silently.
  useEffect(() => {
    const ids = new Set(links.map((l) => l.id))
    const fresh = links.filter((l) => !knownLinks.current.has(l.id)).map((l) => l.id)
    knownLinks.current = ids
    if (fresh.length && Date.now() - mountedAt.current > 1500) {
      setFlash(new Set(fresh))
      const t = setTimeout(() => setFlash(new Set()), 950)
      return () => clearTimeout(t)
    }
    return undefined
  }, [links])
  const nodeTypes = useMemo(() => ({ chat: ChatNode }), [])

  const edgePairs = useMemo(() => links.map((l) => ({ source: l.from, target: l.to })), [links])
  const active = useMemo(
    () => canvasActive(hoveredId, search, chats, edgePairs),
    [hoveredId, search, chats, edgePairs]
  )

  // Reconcile nodes from the store while keeping live drag positions.
  useEffect(() => {
    setNodes((prev) => {
      const byId = new Map(prev.map((n) => [n.id, n]))
      return chats.map((c) => {
        const data = {
          chat: c,
          dim: active ? !active.has(c.id) : false,
          hovered: hoveredId === c.id,
          onHover: setHoveredId,
          onClose: () => window.api.chat.remove(c.id),
          onRename: (t: string) => window.api.chat.rename(c.id, t)
        }
        const ex = byId.get(c.id)
        if (ex) return { ...ex, data } as Node
        return {
          id: c.id,
          type: 'chat',
          position: { x: c.x, y: c.y },
          style: { width: c.w, height: c.h },
          dragHandle: '.card-drag-handle',
          data
        } as Node
      })
    })
  }, [chats, active, hoveredId, setNodes])

  useEffect(() => {
    setEdges(
      links.map((l) => {
        const dimmed = active ? !(active.has(l.from) && active.has(l.to)) : false
        const isFlash = flash.has(l.id)
        return {
          id: l.id,
          source: l.from,
          target: l.to,
          animated: !dimmed,
          className: isFlash ? 'edge-flash' : undefined,
          style: {
            stroke: '#7dd3fc',
            strokeWidth: 2.5,
            opacity: dimmed ? 0.12 : 0.9,
            filter: dimmed ? undefined : 'drop-shadow(0 0 4px rgba(125,211,252,0.7))'
          }
        } as Edge
      })
    )
  }, [links, active, flash, setEdges])

  const onConnect = useCallback((c: Connection) => {
    if (c.source && c.target) window.api.chat.addLink(c.source, c.target)
  }, [])

  const onNodeDragStop = useCallback((_e: unknown, node: Node) => {
    window.api.chat.setGeometry(node.id, { x: node.position.x, y: node.position.y })
  }, [])

  // Double-click a web link to remove it (Delete-key is reserved so it can't nuke
  // a card while you're typing in a terminal).
  const onEdgeDoubleClick = useCallback((_e: unknown, edge: Edge) => {
    window.api.chat.removeLink(edge.id)
  }, [])

  // Focus / "fly to" a chat when requested (arrow circle, map click, new chat).
  // Small delay so a freshly-created node is mounted before we fitView to it.
  useEffect(() => {
    if (!focus) return undefined
    const t1 = setTimeout(() => {
      rf.current?.fitView({ nodes: [{ id: focus.id }], duration: 600, padding: 0.45, maxZoom: 1.1 })
      setHoveredId(focus.id)
    }, 90)
    const t2 = setTimeout(() => setHoveredId((h) => (h === focus.id ? null : h)), 1700)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [focus])

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onNodeDragStop={onNodeDragStop}
      onEdgeDoubleClick={onEdgeDoubleClick}
      nodeTypes={nodeTypes}
      onInit={(i) => {
        rf.current = i
      }}
      proOptions={{ hideAttribution: true }}
      minZoom={0.2}
      maxZoom={2}
      deleteKeyCode={null}
      defaultViewport={{ x: 0, y: 0, zoom: 1 }}
    >
      <Background variant={BackgroundVariant.Dots} gap={26} size={1.5} color="rgba(255,255,255,0.12)" />
      <MiniMap
        pannable
        zoomable
        className="!bg-black/40"
        maskColor="rgba(0,0,0,0.55)"
        nodeColor={(n) => ((n.data as { chat?: Chat })?.chat?.color) || '#38bdf8'}
        nodeStrokeColor="transparent"
      />
      <Controls className="!bg-black/40" />
      {chats.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-center">
          <BasketLogo size={46} glow />
          <div className="text-sm text-white/70">Your canvas is empty</div>
          <div className="text-xs text-white/40">
            Click <span className="text-white/70">“+ Claude chat”</span> to drop your first chat onto the canvas
          </div>
        </div>
      )}
    </ReactFlow>
  )
}
