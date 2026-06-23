import type { Chat } from '../../../shared/types'

export function neighbors(id: string, edges: { source: string; target: string }[]): Set<string> {
  const s = new Set<string>([id])
  for (const e of edges) {
    if (e.source === id) s.add(e.target)
    if (e.target === id) s.add(e.source)
  }
  return s
}

/** Which chat ids should be highlighted on the canvas, or null for "all normal". */
export function canvasActive(
  hoveredId: string | null,
  search: string,
  chats: Chat[],
  edges: { source: string; target: string }[]
): Set<string> | null {
  if (hoveredId) return neighbors(hoveredId, edges)
  const q = search.trim().toLowerCase()
  if (q) {
    const s = new Set<string>()
    for (const c of chats) {
      if (c.title.toLowerCase().includes(q) || c.cwd.toLowerCase().includes(q)) s.add(c.id)
    }
    return s.size ? s : null
  }
  return null
}
