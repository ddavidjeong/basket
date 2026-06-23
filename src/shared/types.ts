export type ChatStatus = 'running' | 'exited'
export type ChatKind = 'claude' | 'shell'

export interface Chat {
  id: string
  title: string
  cwd: string
  kind: ChatKind
  color: string
  status: ChatStatus
  gitBranch?: string
  hasClaudeMd: boolean
  /** canvas geometry */
  x: number
  y: number
  w: number
  h: number
  createdAt: number
}

export interface Link {
  id: string
  from: string
  to: string
}

export interface Snapshot {
  chats: Chat[]
  links: Link[]
}

export type OverlayCommand = { type: 'map' } | { type: 'canvas' } | { type: 'focus'; id: string }
