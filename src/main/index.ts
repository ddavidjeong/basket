import { app, BrowserWindow, screen, globalShortcut, Tray, Menu, nativeImage, ipcMain, dialog } from 'electron'
import { join } from 'path'
import os from 'os'
import * as state from './state'
import type { ChatKind, OverlayCommand } from '../shared/types'

function isOverlayCommand(p: unknown): p is OverlayCommand {
  if (!p || typeof p !== 'object') return false
  const t = (p as { type?: unknown }).type
  if (t === 'map' || t === 'canvas') return true
  return t === 'focus' && typeof (p as { id?: unknown }).id === 'string'
}

const isDev = !!process.env['ELECTRON_RENDERER_URL']
const preload = join(__dirname, '../preload/index.js')

let overlay: BrowserWindow | null = null
let arrow: BrowserWindow | null = null
let tray: Tray | null = null

state.wire({
  broadcastAll: (channel, payload) => {
    for (const w of [overlay, arrow]) {
      if (w && !w.isDestroyed()) w.webContents.send(channel, payload)
    }
  },
  sendOverlay: (channel, payload) => {
    if (overlay && !overlay.isDestroyed()) overlay.webContents.send(channel, payload)
  }
})

function attachDiagnostics(win: BrowserWindow, label: string): void {
  win.webContents.on('did-fail-load', (_e, code, desc) =>
    console.error(`[basket][${label}] did-fail-load ${code} ${desc}`)
  )
  win.webContents.on('render-process-gone', (_e, details) =>
    console.error(`[basket][${label}] render-process-gone`, details)
  )
  win.webContents.on('console-message', (_e, level, message) => {
    if (level >= 2) console.error(`[basket][${label}][renderer] ${message}`)
  })
  // Security hardening: never open new windows or navigate away from the app.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
}

function load(win: BrowserWindow, hash = ''): void {
  if (isDev) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'] + (hash ? `#${hash}` : ''))
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), hash ? { hash } : undefined)
  }
}

function createOverlay(): void {
  const { workArea } = screen.getPrimaryDisplay()
  const width = Math.min(1320, workArea.width - 100)
  const height = Math.min(840, workArea.height - 140)
  overlay = new BrowserWindow({
    width,
    height,
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: Math.round(workArea.y + (workArea.height - height) / 2),
    show: false,
    frame: false,
    transparent: true,
    vibrancy: 'under-window',
    visualEffectState: 'active',
    backgroundColor: '#00000000',
    hasShadow: true,
    roundedCorners: true,
    alwaysOnTop: true,
    webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: false }
  })
  overlay.setAlwaysOnTop(true, 'floating')
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  overlay.on('closed', () => {
    overlay = null
  })
  attachDiagnostics(overlay, 'overlay')
  load(overlay)
}

function createArrow(): void {
  const { workArea } = screen.getPrimaryDisplay()
  arrow = new BrowserWindow({
    width: 64,
    height: 64,
    x: workArea.x + workArea.width - 64 - 12,
    y: workArea.y + 12,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: false }
  })
  arrow.setAlwaysOnTop(true, 'screen-saver')
  arrow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  arrow.on('closed', () => {
    arrow = null
  })
  attachDiagnostics(arrow, 'arrow')
  load(arrow, 'arrow')
}

function showOverlay(): void {
  if (!overlay) createOverlay()
  // Follow the active screen on multi-monitor setups.
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  const b = overlay!.getBounds()
  // Clamp to the target display so a primary-sized overlay can't overflow a smaller one.
  const w = Math.min(b.width, wa.width - 100)
  const h = Math.min(b.height, wa.height - 140)
  overlay!.setBounds({
    x: Math.round(wa.x + (wa.width - w) / 2),
    y: Math.round(wa.y + (wa.height - h) / 2),
    width: w,
    height: h
  })
  overlay!.show()
  overlay!.focus()
}
function hideOverlay(): void {
  overlay?.hide()
}
function toggleOverlay(): void {
  if (overlay && overlay.isVisible()) overlay.hide()
  else showOverlay()
}

function createTray(): void {
  tray = new Tray(nativeImage.createEmpty())
  tray.setTitle('🧺')
  tray.setToolTip('basket')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Show / Hide basket', accelerator: 'Control+Command+B', click: toggleOverlay },
      { type: 'separator' },
      { label: 'Quit basket', click: () => app.quit() }
    ])
  )
  tray.on('click', toggleOverlay)
}

/* ---------------- IPC ---------------- */

ipcMain.on('overlay:toggle', toggleOverlay)
ipcMain.on('overlay:hide', hideOverlay)

// Commands routed from the arrow window to the overlay renderer.
ipcMain.on('overlay:command', (_e, payload) => {
  if (!isOverlayCommand(payload)) return
  showOverlay()
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send('overlay:command:deliver', payload)
})

// Size the arrow window to exactly its visible content so it isn't a transparent
// click dead-zone; pin it to the right edge and clamp to the screen.
ipcMain.on('arrow:resize', (_e, size: { width: number; height: number }) => {
  if (!arrow || arrow.isDestroyed()) return
  const wa = screen.getDisplayMatching(arrow.getBounds()).workArea
  const w = Number.isFinite(size?.width) ? Math.max(56, Math.round(size.width)) : 64
  const h = Number.isFinite(size?.height)
    ? Math.min(Math.max(56, Math.round(size.height)), wa.height - 24)
    : 64
  arrow.setBounds({ x: wa.x + wa.width - w - 12, y: wa.y + 12, width: w, height: h })
})

ipcMain.handle('dialog:pickFolder', async () => {
  const opts: Electron.OpenDialogOptions = {
    title: 'Choose a folder for this chat',
    properties: ['openDirectory', 'createDirectory'],
    defaultPath: os.homedir()
  }
  const res = overlay ? await dialog.showOpenDialog(overlay, opts) : await dialog.showOpenDialog(opts)
  if (res.canceled || !res.filePaths[0]) return null
  return res.filePaths[0]
})

// Store
ipcMain.handle('store:get', () => state.snapshot())
ipcMain.handle('chat:create', (_e, opts: { cwd: string; kind: ChatKind }) => state.createChat(opts))
ipcMain.on('chat:remove', (_e, id: string) => state.removeChat(id))
ipcMain.on('chat:rename', (_e, { id, title }: { id: string; title: string }) => state.renameChat(id, title))
ipcMain.on('chat:setGeometry', (_e, { id, g }: { id: string; g: Record<string, number> }) =>
  state.setGeometry(id, g)
)
ipcMain.on('chat:addLink', (_e, { from, to }: { from: string; to: string }) => state.addLink(from, to))
ipcMain.on('chat:removeLink', (_e, id: string) => state.removeLink(id))

// PTY
ipcMain.handle('pty:attach', (_e, id: string) => state.attach(id))
ipcMain.on('pty:detach', (_e, id: string) => state.detach(id))
ipcMain.on('pty:input', (_e, { id, data }: { id: string; data: string }) => state.input(id, data))
ipcMain.on('pty:resize', (_e, { id, cols, rows }: { id: string; cols: number; rows: number }) =>
  state.resize(id, cols, rows)
)

/* ---------------- Lifecycle ---------------- */

app.whenReady().then(() => {
  createOverlay()
  createArrow()
  createTray()
  globalShortcut.register('Control+Command+B', toggleOverlay)
  showOverlay()
  console.log('[basket] ready — overlay shown. Toggle with ⌃⌘B, the menu-bar 🧺, or the arrow.')

  if (process.env.BASKET_SELFTEST && overlay) {
    const wc = overlay.webContents
    const home = JSON.stringify(os.homedir())
    const tmp = JSON.stringify(os.tmpdir())
    const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
    wc.once('did-finish-load', async () => {
      try {
        // two chats in DIFFERENT folders so the map exercises multi-folder layout
        const id1 = await wc.executeJavaScript(`window.api.chat.create({ cwd: ${home}, kind: 'shell' })`)
        const id2 = await wc.executeJavaScript(`window.api.chat.create({ cwd: ${tmp}, kind: 'shell' })`)
        // measure real bytes for id1 through the full renderer→IPC→pty→renderer pipeline
        const realBytes = await wc.executeJavaScript(
          `new Promise((res) => {
             let n = 0
             const off = window.api.pty.onData('${id1}', (d) => (n += d.length))
             window.api.pty.attach('${id1}').then((b) => { n += (b || '').length; setTimeout(() => { off(); res(n) }, 1500) })
           })`
        )
        console.log('[selftest] bytes over IPC =', realBytes)
        // draw a web link, then render the constellation with 2 folders + 1 link-arc
        await wc.executeJavaScript(`window.api.chat.addLink('${id1}', '${id2}')`)
        wc.send('overlay:command:deliver', { type: 'map' })
        await wait(900)
        console.log('[selftest] map rendered (2 folders, 1 link)')
        wc.send('overlay:command:deliver', { type: 'canvas' })
        await wait(300)
        await wc.executeJavaScript(`window.api.chat.remove('${id1}'); window.api.chat.remove('${id2}')`)
        console.log('[selftest] done')
      } catch (e) {
        console.error('[selftest] failed', e)
      }
    })
  }

  app.on('activate', () => {
    if (!overlay) createOverlay()
    if (!arrow) createArrow()
    showOverlay()
  })
})

app.on('window-all-closed', () => {
  /* tray app: keep running */
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  state.killAll()
})

process.on('uncaughtException', (err) => {
  console.error('[basket] uncaughtException:', err)
})
