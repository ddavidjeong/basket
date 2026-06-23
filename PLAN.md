# basket — Project Plan

> A native-feeling macOS overlay that turns Claude Code sessions from static,
> throwaway terminal tabs into **persistent, spatial, organized chats**.

Status: **Planning complete — ready to scaffold.**
Last updated: 2026-06-22

---

## 1. North Star

For so long terminals have been static: hard to structure, mostly gone on restart,
crammed into one window of near-identical tabs. **basket fixes that for the age of
agentic coding.**

You're coding on one screen. You click a floating arrow in the top-right (or hit a
hotkey) and a beautiful glass overlay slides in over your work. Your Claude Code
sessions live there as **cards on a canvas** — you drag them around, **link them into
webs**, file them into **folders**, and **save and resume** them instead of losing
them when you restart. A **map** shows every chat and agent and how each one connects
to a real folder on your machine.

**The core (must nail):** organize, save, and structure the *movement* of chats; cure
restart-amnesia.
**The differentiator (the wow):** the spatial, web-like canvas where chats and agents
connect and you move through them effortlessly.

---

## 2. Product Principles

1. **Effortless motion.** Everything is one gesture or one key away. Dragging a chat,
   linking two, jumping across the map — all should feel weightless.
2. **Beautiful by default.** Glass/vibrancy, spring animation, real typography. This is
   a product people *want* on screen, not a utility they tolerate.
3. **Never lose a chat.** Persistence is sacred. Quit, restart, power-off — your canvas
   and your chats come back (resumeable), every time.
4. **Claude-first, shell-capable.** The unit is a Claude Code chat, but every card is a
   real PTY, so anything you can do in a terminal you can do here.
5. **Grounded in truth.** We build on the data Claude Code already writes to disk
   rather than inventing a parallel universe. basket *augments*, it doesn't replace.
6. **Quiet until needed.** It stays out of the way and surfaces a chat only when an
   agent needs you.

---

## 3. Decisions Locked

| Decision | Choice | Why |
|---|---|---|
| Window model | **basket hosts its own terminals** (embedded emulator running `claude`) | Cards-on-a-canvas with custom chrome + connecting webs is impossible with windows owned by Terminal.app/iTerm. Also shrinks permissions to ~just a global hotkey. |
| Stack | **Electron + React + TypeScript** | Batteries-included: `node-pty` + `xterm.js` terminal embedding "just work," largest ecosystem, fastest to generate & iterate (build is mostly AI-driven). |
| Chat scope | **Claude-first, real shells underneath** | The product's identity is "chats," but each card is a true PTY so any command runs. |
| v1 target | **The full vision**, sequenced into shippable milestones | Build incrementally (M0→M7) but ship nothing called "v1" until the whole experience is there. |

---

## 4. Key Concepts (Domain Model)

- **Chat** — one Claude Code session (a `claude` process in a PTY) *or* a plain shell.
  Backed by a `sessionId` and a transcript file on disk.
- **Card** — the visual representation of a Chat on the canvas: position, size, title,
  color, status, folder.
- **Canvas** — the infinite, pan/zoom spatial surface where cards live.
- **Web / Link** — an edge between cards (and docs). Some are **manual** (you drew it),
  some are **derived** (fork, sub-agent, same-folder).
- **Folder / Collection** — a tree for organizing chats (basket's own, independent of
  the filesystem).
- **Project** — a real directory on your machine (`cwd`). Chats map to Projects.
- **Map** — the navigable overview (minimap + graph) of all chats, agents, and their
  Project connections.
- **Context Doc** — a markdown note attached to chats/folders, droppable into a prompt.
- **Agent / Sub-agent** — a Claude sub-agent run (`isSidechain: true`); shown as a
  linked node off its parent chat.

---

## 5. The Claude Code Integration (the unlock)

Claude Code already persists everything we need. **Verified on this machine:**

**On disk:**
```
~/.claude/projects/<encoded-folder>/<sessionId>.jsonl
```
- One directory per project folder; one `.jsonl` per session; each line is one event.
- ⚠️ **The directory name is lossy** — `/Users/david.jeong/...` encodes to
  `-Users-david-jeong-...` (both `/` and `.` become `-`). **Never decode the dir name.**

**Each transcript line carries (verified fields):**
```
cwd, sessionId, uuid, parentUuid, isSidechain, forkedFrom,
gitBranch, timestamp, type, message, version, entrypoint,
permissionMode, userType, promptId
```

This maps almost 1:1 onto our features:

| basket feature | Source of truth |
|---|---|
| Map of chats ↔ real folders | `cwd` (authoritative — use this, not the dir name) |
| Resume a chat after restart | `sessionId` + `claude --resume <id>` |
| Message thread inside a chat | `uuid` / `parentUuid` chain |
| Sub-agent nodes (webs) | `isSidechain` |
| Forked-from links (webs) | `forkedFrom` |
| Branch badge on a card | `gitBranch` |
| Chat history when not live | replay `message` events from the `.jsonl` |

**Honest persistence model:** a *running process* can't survive a power-off. What we
persist is the **canvas + metadata + transcript**, and we **resume** a chat on demand
(`claude --resume`) so the conversation continues with full history. "Resume," not
"reincarnate."

**Spike (confirm before M2):** exact `claude` CLI flags for (a) starting with a known
`--session-id`, (b) `--resume`/`--continue` behavior, and (c) the cleanest way to
correlate a freshly-spawned PTY to the new `.jsonl` it creates (watch the project dir
for the new file vs. pass an id). See §11.

---

## 6. Architecture

Electron split: a privileged **main** process owns the OS + processes + storage; a
sandboxed **renderer** owns the UI. They talk over a typed, validated IPC bridge.

```
┌──────────────────────────── Electron Main (Node) ────────────────────────────┐
│  PTY Manager        node-pty: spawn/kill `claude` & shells, stream I/O         │
│  Session Indexer    watch ~/.claude/projects, parse .jsonl, build map/webs     │
│  Store              better-sqlite3: cards, links, folders, docs, viewport      │
│  Window Manager     overlay panel, floating-arrow widget, tray                 │
│  Shortcuts          global hotkey (toggle overlay)                             │
│  IPC Router         contextBridge-exposed, schema-validated channels           │
└───────────────────────────────────────────────────────────────────────────────┘
                    ▲  preload (contextIsolation: on, nodeIntegration: off)  ▲
┌──────────────────────────── Renderer (React) ────────────────────────────────┐
│  Canvas (React Flow)   custom card nodes + edges (webs) + minimap (the map)    │
│  Terminal (xterm.js)   one instance per live/visible card, fit + webgl addons  │
│  Folder Tree / Library   organization sidebar                                  │
│  Command Palette       keyboard-first navigation & actions                     │
│  Context Docs          markdown editor + linker                                │
│  Motion/Theme          Tailwind + Framer Motion + glass/vibrancy               │
└───────────────────────────────────────────────────────────────────────────────┘
```

**Why React Flow for the canvas:** it's purpose-built for draggable **nodes + edges**
(our cards + webs), with pan/zoom and a **built-in minimap** — that minimap *is* the
"map" feature. Custom node components host the xterm.js terminal. Edges are the webs.

**Performance note:** many live terminals inside canvas nodes is heavy. Mitigation —
render a full xterm.js instance only for the **focused / on-screen** cards; off-screen
or idle cards show a lightweight last-frame/summary preview and rehydrate on focus.

**Security:** `contextIsolation: true`, `nodeIntegration: false`, all Node power behind
a narrow preload API with validated payloads.

---

## 7. Data Model (basket's own DB — SQLite)

The Claude transcripts in `~/.claude/projects` are the source of truth for *chat
content*. basket's DB stores the **spatial/organizational layer** on top.

```sql
chats(
  id TEXT PK, session_id TEXT, project_cwd TEXT, title TEXT,
  kind TEXT,            -- 'claude' | 'shell'
  status TEXT,          -- 'running' | 'idle' | 'awaiting_input' | 'exited'
  folder_id TEXT, color TEXT,
  x REAL, y REAL, w REAL, h REAL,
  created_at, updated_at, last_active_at
)
links(
  id TEXT PK, from_id TEXT, to_id TEXT,
  type TEXT,            -- 'manual' | 'fork' | 'subagent' | 'same_folder'
  label TEXT, created_at
)
folders(id TEXT PK, parent_id TEXT, name TEXT, sort REAL)
docs(id TEXT PK, title TEXT, body TEXT, folder_id TEXT, updated_at)
doc_links(doc_id TEXT, target_id TEXT, target_kind TEXT)  -- chat|folder|doc
workspace(id TEXT PK, viewport_x, viewport_y, zoom, settings_json)
```

`derived` links (`fork`, `subagent`, `same_folder`) are recomputed by the Session
Indexer from transcripts; `manual` links are user-authored and never overwritten.

---

## 8. UX / Interaction Design

- **Invocation:** a small always-on-top **floating arrow** pinned top-right + a global
  **hotkey**. Activating slides the glass overlay in with a spring; dismiss restores
  focus to your previous app.
- **Overlay window:** frameless, transparent, vibrant (frosted glass), always-on-top,
  visible on all spaces incl. fullscreen, **accessory app** (no Dock icon; tray for
  control).
- **Canvas:** pan (drag/space), zoom (scroll/⌘±), drag cards freely, marquee-select,
  snap/align helpers. Double-click empty space → new chat (pick a folder/cwd).
- **Card:** title (auto from first prompt, editable), folder color, **status badge**
  (running / idle / awaiting-input / error), git-branch chip, resize, collapse to a
  compact "chip," focus to expand the live terminal.
- **Webs:** drag from a card's port to another to link; derived links render distinctly
  (dashed = fork/sub-agent). Hover a card → highlight its web.
- **Folders & Library:** left sidebar tree; drag cards into folders; filter the canvas
  by folder/branch/status/search.
- **Map:** minimap + a "graph mode" that lays out all chats by Project and connection.
- **Command palette (⌘K):** new chat, jump to chat, link, resume, search transcripts,
  insert context doc.
- **Notifications:** when a backgrounded agent finishes or needs input, a quiet toast +
  badge; click to fly to that card.

---

## 9. Tech Stack (concrete)

| Concern | Choice |
|---|---|
| Shell | Electron + electron-builder |
| UI | React + TypeScript + Vite |
| Canvas | React Flow (`@xyflow/react`) — nodes/edges/minimap |
| Terminal | xterm.js + addons: fit, webgl, web-links, search |
| PTY | node-pty (rebuilt for Electron via electron-rebuild) |
| Storage | better-sqlite3 (sync, fast, main-process) |
| Styling | Tailwind CSS |
| Animation | Framer Motion |
| Primitives | Radix UI (menus, dialogs, tooltips) |
| File watching | chokidar (watch `~/.claude/projects`) |
| Packaging | electron-builder → signed + notarized DMG; electron-updater later |

---

## 10. Milestone Roadmap (path to v1 = full vision)

Each milestone is internally shippable and demoable. v1 ships at the end of M7.

### M0 — Foundation
Electron + React + TS + Vite + Tailwind; electron-builder; secure IPC bridge;
accessory app + tray + global hotkey; frameless transparent always-on-top **glass
overlay** with slide-in animation; the **floating-arrow** widget.
**DoD:** hotkey/arrow toggles a beautiful empty glass overlay over any app.

### M1 — Live chat cards (terminal core)
node-pty + xterm.js; spawn `claude` in a chosen folder; render as a **React Flow card**;
drag / resize / pan / zoom; multiple concurrent cards; focus & input routing.
**DoD:** open 3 Claude chats as cards, talk to each, drag them around.

### M2 — Persistence & resume
SQLite schema; persist cards + viewport; correlate spawned sessions to their
`<sessionId>.jsonl`; on relaunch restore the canvas and **resume** (`claude --resume`);
replay transcript history for non-resumed chats.
**DoD:** quit & relaunch → canvas + chats return; click resume → conversation continues.

### M3 — Organization: folders + the map
Folder tree; index all `~/.claude/projects` → **chats ↔ folders map** (via `cwd`);
React Flow **minimap** as the map; search / filter / command palette.
**DoD:** file chats into folders; see every chat mapped to its project; jump via the map.

### M4 — Webs (links & graph)
Manual link-drawing; **derived** links from `forkedFrom` (fork) and `isSidechain`
(sub-agent); link types/labels; graph layout; sub-agent visualization.
**DoD:** chats connect into webs; sub-agents appear as linked nodes.

### M5 — Context documents
Create/attach markdown context docs to chats/folders; link docs into webs; quick-insert
a doc into a chat's prompt; doc library.
**DoD:** create a context doc, link it, drop it into a prompt.

### M6 — The "beautiful & effortless" pass
Motion design; glass/vibrancy polish; gestures; keyboard-first nav; rich card states &
badges (running/idle/awaiting-input/error from PTY + transcript signals); attention
notifications; theming.
**DoD:** it feels magical and fast — you can run your whole day from it.

### M7 — Distribution
Code-sign (Developer ID) + notarize; DMG; auto-update; onboarding; settings; crash &
error handling.
**DoD:** a friend can download, open, and use it.

---

## 11. Risks & Open Questions (spikes)

1. **`claude` CLI contract** — confirm flags for `--session-id`, `--resume`,
   `--continue`, and the cleanest spawned-PTY → `.jsonl` correlation. *(blocks M2)*
2. **Canvas perf with many live terminals** — validate the focus-only-rendering +
   preview strategy under ~20 cards. *(affects M1/M6)*
3. **node-pty in Electron** — native rebuild + signing/notarization of the native
   module on macOS arm64/x64. *(M0/M7)*
4. **Overlay behavior** — always-on-top + vibrancy + visible-on-fullscreen + correct
   focus return across spaces and fullscreen apps. *(M0)*
5. **Transcript format drift** — Claude Code is versioned (`version` field, seen 2.1.x);
   parse defensively and tolerate new/missing fields. *(ongoing)*
6. **Signing identity** — need an Apple Developer ID for notarized distribution. *(M7)*

---

## 12. Proposed Repo Structure

```
basket/
├── PLAN.md
├── package.json
├── electron-builder.yml
├── electron/
│   ├── main.ts            # app lifecycle, windows, tray, shortcuts
│   ├── preload.ts         # contextBridge IPC surface
│   ├── pty/               # node-pty manager
│   ├── indexer/           # ~/.claude/projects watcher + .jsonl parser
│   ├── store/             # better-sqlite3 access
│   └── ipc/               # typed channels + validation
├── src/                   # React renderer
│   ├── canvas/            # React Flow setup, card node, edges, minimap
│   ├── terminal/          # xterm.js wrapper
│   ├── sidebar/           # folder tree / library
│   ├── docs/              # context-doc editor
│   ├── palette/           # ⌘K command palette
│   ├── state/             # renderer store
│   └── ui/                # design system (Tailwind + Radix + Framer)
├── shared/                # types shared main↔renderer
└── assets/                # icons, tray, arrow
```

---

## 13. Immediate Next Steps

1. Scaffold **M0** (Electron + React + TS + Vite + Tailwind, secure IPC, glass overlay,
   tray, global hotkey, floating arrow).
2. Run the **`claude` CLI spike** (§11.1) in parallel so M2 is unblocked.
3. Stand up the SQLite schema from §7 behind the IPC store.

Then proceed M1 → M7.
