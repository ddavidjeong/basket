# 🧺 basket

A spatial overlay for organizing Claude Code chats on macOS.

Hit a hotkey (or the floating arrow), a glass overlay slides in over your work, and your
Claude Code sessions live as **draggable cards on a canvas** — move them around, link
them into webs, and (soon) save & resume them instead of losing them on restart.

> **Status:** working concept. Glass overlay with two views — a **Canvas** of live
> Claude/shell chat cards, and a **Constellation map** of your folders ↔ agents ↔ links.
> Plus quick-access arrow circles, rename, search, and hover-to-highlight. See
> [`PLAN.md`](./PLAN.md) for the roadmap (on-disk persistence, context docs, deeper
> directory map).

## Quick start

```bash
npm install
# node-pty is a native module — build it against Electron's ABI:
npm install node-pty --ignore-scripts   # (already in package.json; safe to re-run)
npm run rebuild                          # electron-rebuild -w node-pty
npm run dev                              # launch with hot reload
```

If you only changed JS/TS, just `npm run dev`. Re-run `npm run rebuild` after upgrading
Electron or Node.

## Controls

**Open it**
- **⌃⌘B** (Control+Command+B), the **🧺 menu-bar icon**, or the **floating arrow** (top-right)
- Hover the arrow → it morphs to a 🕸️ map icon and a column of **chat circles** drops down.
  Click a circle to fly to that chat; click the icon to open the map.

**Canvas view**
- **+ Claude chat** / **+ Shell** — pick a folder, spawn a live session as a card
- Drag a card by its **header**; resize from the edges when selected
- Drag from a card's side dot to another to draw a **web** link
- **Double-click a card's title** to rename
- **Hover a card** to light up its links and dim the rest
- Pan/zoom; use the **minimap** to navigate

**Map view (Constellation)**
- Toggle **Canvas / Map** in the toolbar (or open via the arrow)
- Your folders are hubs; chats/agents orbit them with **context chips** (kind, branch,
  CLAUDE.md); links are luminous arcs
- **Hover** any node to light its whole web; **click a chat** to open it on the canvas

**Everywhere**
- **Search** (⌘F) highlights matching chats and dims the rest, in both views

## How it works

- **Electron main** is the single source of truth: a store of chats + links, and a
  `node-pty` per chat whose output is **buffered** so terminals keep running and replay
  cleanly when you switch between Canvas and Map. Windows, global hotkey, and tray live
  here too; everything reaches the renderer over a secure (contextIsolated) IPC bridge.
- **Renderer (React)** draws both views with [React Flow](https://reactflow.dev) and
  renders each terminal with [xterm.js](https://xtermjs.org). The arrow is its own tiny
  always-on-top window sharing the same store.
- Each chat carries real context from its folder: **git branch** and whether a
  **CLAUDE.md** is present. On-disk persistence will build on the transcripts Claude Code
  already writes to `~/.claude/projects/<folder>/<sessionId>.jsonl` — see `PLAN.md` §5.

## Dev notes

- `scripts/verify-pty.js` — headless check that `node-pty` + `claude` work under
  Electron's runtime: `ELECTRON_RUN_AS_NODE=1 ./node_modules/.bin/electron scripts/verify-pty.js`
