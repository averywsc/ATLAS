import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { address, findInstance } from './instance.mjs'

const { port, running } = await findInstance()
const url = address(port)
if (!running) {
  process.env.PORT = String(port)
  await import('../server.mjs')
  console.log('Keep this window open while using Atlas. Press Ctrl+C to stop.')
  let ready = false
  for (let i = 0; i < 15 && !ready; i++) {
    await new Promise((ok) => setTimeout(ok, 200))
    try {
      ready = (await fetch(url + '/api/status', { signal: AbortSignal.timeout(1200) })).ok
    } catch {}
  }
  if (!ready) throw Error('Could not start ATLAS.')
}
spawn(join(process.env.SystemRoot, 'explorer.exe'), [url], {
  detached: true,
  stdio: 'ignore',
}).unref()
