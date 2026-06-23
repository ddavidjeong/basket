import os from 'os'
import { join } from 'path'
import { existsSync } from 'fs'
import { execFile } from 'child_process'
import type { Chat, ChatKind, ChatStatus, Snapshot } from '../shared/types'

type Send = (channel: string, payload: unknown) => void

const PALETTE = [
  '#38bdf8', // sky
  '#a78bfa', // violet
  '#34d399', // emerald
  '#fbbf24', // amber
  '#fb7185', // rose
  '#22d3ee', // cyan
  '#f472b6', // pink
  '#4ade80' // green
]

let chats: Chat[] = []
let links: { id: string; from: string; to: string }[] = []

interface PtyRec {
  proc: import('node-pty').IPty
  buffer: string
  attachers: number // refcount: how many renderer consumers are attached
}
const ptys = new Map<string, PtyRec>()

let counter = 0
let colorIdx = 0

let broadcastAll: Send = () => {}
let sendOverlay: Send = () => {}

export function wire(opts: { broadcastAll: Send; sendOverlay: Send }): void {
  broadcastAll = opts.broadcastAll
  sendOverlay = opts.sendOverlay
}

// Lazy-load node-pty so the app still boots if the native module is missing.
let ptyMod: typeof import('node-pty') | null = null
function getPty(): typeof import('node-pty') {
  if (!ptyMod) ptyMod = require('node-pty')
  return ptyMod!
}

export function snapshot(): Snapshot {
  return { chats, links }
}

function emit(): void {
  broadcastAll('store:changed', snapshot())
}

function setStatus(id: string, status: ChatStatus): void {
  chats = chats.map((c) => (c.id === id ? { ...c, status } : c))
  emit()
}

// Resolve the git branch asynchronously so chat creation never blocks the main loop.
function refreshGitBranch(id: string, cwd: string): void {
  execFile('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd, timeout: 4000 }, (err, stdout) => {
    if (err) return
    const branch = stdout.toString().trim()
    if (!branch) return
    if (!chats.some((c) => c.id === id)) return
    chats = chats.map((c) => (c.id === id ? { ...c, gitBranch: branch } : c))
    emit()
  })
}

export function createChat({ cwd, kind }: { cwd: string; kind: ChatKind }): string {
  const id = `chat_${++counter}`
  const shell = process.env.SHELL || '/bin/zsh'
  const args = kind === 'claude' ? ['-lic', 'exec claude'] : ['-il']

  // Spawn FIRST (fallible) so a failure never leaves a zombie chat in the store.
  let proc: import('node-pty').IPty
  try {
    proc = getPty().spawn(shell, args, {
      name: 'xterm-256color',
      cwd: cwd || os.homedir(),
      cols: 80,
      rows: 24,
      env: { ...process.env, TERM: 'xterm-256color' } as { [key: string]: string }
    })
  } catch (e) {
    throw new Error('failed to start terminal: ' + ((e as Error)?.message ?? String(e)))
  }

  const chat: Chat = {
    id,
    title: cwd.split('/').filter(Boolean).pop() || cwd,
    cwd,
    kind,
    color: PALETTE[colorIdx++ % PALETTE.length],
    status: 'running',
    gitBranch: undefined,
    hasClaudeMd: existsSync(join(cwd || os.homedir(), 'CLAUDE.md')),
    x: 140 + (counter % 5) * 52,
    y: 110 + (counter % 5) * 52,
    w: 560,
    h: 380,
    createdAt: Date.now()
  }

  const rec: PtyRec = { proc, buffer: '', attachers: 0 }
  ptys.set(id, rec)
  proc.onData((d) => {
    rec.buffer += d
    if (rec.buffer.length > 200_000) rec.buffer = rec.buffer.slice(-200_000)
    if (rec.attachers > 0) sendOverlay(`chat:data:${id}`, d)
  })
  proc.onExit(({ exitCode }) => {
    if (rec.attachers > 0) sendOverlay(`chat:exit:${id}`, exitCode)
    setStatus(id, 'exited')
  })

  chats = [...chats, chat]
  emit()
  refreshGitBranch(id, cwd)
  return id
}

/** Marks a pty attached (refcounted) and returns buffered scrollback for replay. */
export function attach(id: string): string {
  const rec = ptys.get(id)
  if (!rec) return ''
  rec.attachers++
  return rec.buffer
}

export function detach(id: string): void {
  const rec = ptys.get(id)
  if (rec) rec.attachers = Math.max(0, rec.attachers - 1)
}

export function input(id: string, data: string): void {
  try {
    ptys.get(id)?.proc.write(data)
  } catch {
    /* pty may have exited */
  }
}

export function resize(id: string, cols: number, rows: number): void {
  if (!Number.isFinite(cols) || !Number.isFinite(rows) || cols <= 0 || rows <= 0) return
  try {
    ptys.get(id)?.proc.resize(cols, rows)
  } catch {
    /* terminal may have exited */
  }
}

export function removeChat(id: string): void {
  const rec = ptys.get(id)
  if (rec) {
    try {
      rec.proc.kill()
    } catch {
      /* ignore */
    }
    ptys.delete(id)
  }
  chats = chats.filter((c) => c.id !== id)
  links = links.filter((l) => l.from !== id && l.to !== id)
  emit()
}

export function renameChat(id: string, title: string): void {
  const clean = title.trim()
  if (!clean) return
  chats = chats.map((c) => (c.id === id ? { ...c, title: clean } : c))
  emit()
}

/** Persist geometry without a broadcast, to avoid disturbing an in-progress drag. */
export function setGeometry(id: string, g: Partial<Pick<Chat, 'x' | 'y' | 'w' | 'h'>>): void {
  chats = chats.map((c) => (c.id === id ? { ...c, ...g } : c))
}

export function addLink(from: string, to: string): void {
  if (from === to) return
  if (links.some((l) => (l.from === from && l.to === to) || (l.from === to && l.to === from))) return
  links = [...links, { id: `link_${++counter}`, from, to }]
  emit()
}

export function removeLink(id: string): void {
  links = links.filter((l) => l.id !== id)
  emit()
}

export function killAll(): void {
  ptys.forEach((r) => {
    try {
      r.proc.kill()
    } catch {
      /* ignore */
    }
  })
}
