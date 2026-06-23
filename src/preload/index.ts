import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { ChatKind, OverlayCommand, Snapshot } from '../shared/types'

const api = {
  toggleOverlay: () => ipcRenderer.send('overlay:toggle'),
  hideOverlay: () => ipcRenderer.send('overlay:hide'),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:pickFolder'),

  // Quick-access commands sent from the arrow window.
  openMap: () => ipcRenderer.send('overlay:command', { type: 'map' } satisfies OverlayCommand),
  focusChat: (id: string) =>
    ipcRenderer.send('overlay:command', { type: 'focus', id } satisfies OverlayCommand),
  arrowResize: (size: { width: number; height: number }) => ipcRenderer.send('arrow:resize', size),

  // Overlay window receives routed commands here.
  onCommand: (cb: (c: OverlayCommand) => void) => {
    const l = (_e: IpcRendererEvent, c: OverlayCommand) => cb(c)
    ipcRenderer.on('overlay:command:deliver', l)
    return () => ipcRenderer.removeListener('overlay:command:deliver', l)
  },

  store: {
    get: (): Promise<Snapshot> => ipcRenderer.invoke('store:get'),
    onChange: (cb: (s: Snapshot) => void) => {
      const l = (_e: IpcRendererEvent, s: Snapshot) => cb(s)
      ipcRenderer.on('store:changed', l)
      return () => ipcRenderer.removeListener('store:changed', l)
    }
  },

  chat: {
    create: (opts: { cwd: string; kind: ChatKind }): Promise<string> =>
      ipcRenderer.invoke('chat:create', opts),
    remove: (id: string) => ipcRenderer.send('chat:remove', id),
    rename: (id: string, title: string) => ipcRenderer.send('chat:rename', { id, title }),
    setGeometry: (id: string, g: Partial<{ x: number; y: number; w: number; h: number }>) =>
      ipcRenderer.send('chat:setGeometry', { id, g }),
    addLink: (from: string, to: string) => ipcRenderer.send('chat:addLink', { from, to }),
    removeLink: (id: string) => ipcRenderer.send('chat:removeLink', id)
  },

  pty: {
    attach: (id: string): Promise<string> => ipcRenderer.invoke('pty:attach', id),
    detach: (id: string) => ipcRenderer.send('pty:detach', id),
    write: (id: string, data: string) => ipcRenderer.send('pty:input', { id, data }),
    resize: (id: string, cols: number, rows: number) =>
      ipcRenderer.send('pty:resize', { id, cols, rows }),
    onData: (id: string, cb: (data: string) => void) => {
      const ch = `chat:data:${id}`
      const l = (_e: IpcRendererEvent, data: string) => cb(data)
      ipcRenderer.on(ch, l)
      return () => ipcRenderer.removeListener(ch, l)
    },
    onExit: (id: string, cb: (code: number) => void) => {
      const ch = `chat:exit:${id}`
      const l = (_e: IpcRendererEvent, code: number) => cb(code)
      ipcRenderer.on(ch, l)
      return () => ipcRenderer.removeListener(ch, l)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
