// Headless check of the PTY path using Electron's own Node runtime/ABI.
// Run with:  ELECTRON_RUN_AS_NODE=1 ./node_modules/.bin/electron scripts/verify-pty.js
const pty = require('node-pty')
const os = require('os')

function run(args, timeoutMs) {
  return new Promise((resolve) => {
    const p = pty.spawn(process.env.SHELL || '/bin/zsh', args, {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd: os.homedir(),
      env: { ...process.env, TERM: 'xterm-256color' }
    })
    let buf = ''
    const t = setTimeout(() => {
      try {
        p.kill()
      } catch {
        /* ignore */
      }
      resolve({ buf, timedOut: true })
    }, timeoutMs)
    p.onData((d) => (buf += d))
    p.onExit(() => {
      clearTimeout(t)
      resolve({ buf, timedOut: false })
    })
  })
}

;(async () => {
  const a = await run(['-lc', 'echo HELLO_PTY_OK'], 8000)
  console.log('ECHO   timedOut=' + a.timedOut + ' out=' + JSON.stringify(a.buf.trim()))
  const b = await run(['-lic', 'claude --version'], 15000)
  console.log(
    'CLAUDE timedOut=' + b.timedOut + ' out=' + JSON.stringify(b.buf.replace(/\s+/g, ' ').trim().slice(0, 160))
  )
  process.exit(0)
})()
