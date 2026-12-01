// Optional compatibility test against a host implementation named by DSH_HOST_MODULES.
// Auth cookie validation is synthetic; route matching and Host/Origin checks are real.
// Without DSH_HOST_MODULES pointing at an installed node_modules/@deepseek-ai directory the test skips.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../lib/index.js'

const modules = process.env.DSH_HOST_MODULES
const connectionPath = modules ? path.join(modules, 'dsh-client-connection/lib/index.js') : undefined
const webPath = modules ? path.join(modules, 'dsh-host-webserver/lib/index.js') : undefined
const hostReady = Boolean(modules) && fs.existsSync(connectionPath) && fs.existsSync(webPath)
test('installed host dispatch and trust checks protect real HTTP requests, including reload', {
  skip: hostReady ? false : 'set DSH_HOST_MODULES to an installed DSH node_modules/@deepseek-ai directory',
}, async t => {
  const { HostConnectionService } = await import(pathToFileURL(connectionPath).href)
  const { WebServer } = await import(pathToFileURL(webPath).href)
  const webServer = Object.assign(Object.create(WebServer.prototype), {
    exact: new Map(), prefixes: new Map(), indexTaps: [], config: { host: '127.0.0.1' },
  })
  const connection = Object.assign(Object.create(HostConnectionService.prototype), {
    // The current admission path consults its owning carrier and live peer state.
    // Keep only those constructor fields, without creating a real browser-auth owner.
    owner: { get(name) { return name === 'webServer' ? webServer : undefined } },
    disposed: false, peers: new Map(), browserPeer: { id: 'synthetic-browser-peer', principal: { kind: 'owner' } },
    trustedHosts: [], browserAuth: {
      isAuthenticated(req) { return req.headers.cookie === 'synthetic-session=valid' },
      authenticateApi() { return undefined },
    },
  })
  const modern = typeof connection.requestRejection !== 'function'
  if (modern) {
    connection.authentication = { authenticate(req) {
      return req.headers.cookie === 'synthetic-session=valid' ? { peer: connection.browserPeer } : { rejection: 401 }
    } }
  }
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-home-sync-http-'))
  const previousHome = process.env.DSH_HOME
  t.after(() => { if (previousHome === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = previousHome })
  process.env.DSH_HOME = home
  fs.writeFileSync(path.join(home, 'dsh-home-sync.json'), JSON.stringify({ autoSync: false, autoPullOnStartup: false }))
  const cleanup = []
  const ctx = { webServer, connection, setTimeout() { return () => {} }, setInterval() { return () => {} }, effect(fn) { cleanup.push(fn()) } }
  apply(ctx)
  const server = http.createServer((req, res) => {
    const route = webServer.match(new URL(req.url, 'http://localhost').pathname)
    if (!route) { res.writeHead(404); res.end(); return }
    let peer
    if (modern && route.auth === 'required') {
      const admitted = connection.admit(req)
      if ('rejection' in admitted) { res.writeHead(admitted.rejection); res.end(); return }
      peer = admitted.peer
    }
    Promise.resolve(route.handler(req, res, peer)).catch(error => { res.writeHead(500); res.end(error.message) })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  async function request(endpoint, { headers = {}, chunks = [] } = {}) {
    return new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port, path: '/dsh-home-sync/api/' + endpoint,
        method: endpoint === 'status' ? 'GET' : 'POST', headers }, res => {
        let text = ''; res.on('data', chunk => { text += chunk }); res.on('end', () => resolve({ status: res.statusCode, text }))
      })
      req.on('error', reject); for (const chunk of chunks) req.write(chunk); req.end()
    })
  }
  try {
    if (modern) assert.equal(webServer.match('/dsh-home-sync/api/status').auth, 'required')
    const html = webServer.applyIndexTaps('<html><body></body></html>')
    assert.match(html, /<script defer src="\/dsh-home-sync\/ui\.js"><\/script>/)
    assert.equal(typeof webServer.match('/dsh-home-sync/ui.js').handler, 'function')
    assert.equal((await request('status')).status, 401)
    assert.equal((await request('status', { headers: { host: 'foreign.invalid', cookie: 'synthetic-session=valid' } })).status, 403)
    assert.equal((await request('config', { headers: { origin: 'https://foreign.invalid', cookie: 'synthetic-session=valid' } })).status, 403)
    assert.equal((await request('config', { headers: { cookie: 'synthetic-session=valid', 'content-type': 'text/plain' }, chunks: ['{}'] })).status, 415)
    const body = Buffer.from(JSON.stringify({ commitMessage: '中文😀' })), split = body.indexOf(Buffer.from('中')) + 1
    const valid = await request('config', { headers: { cookie: 'synthetic-session=valid', 'content-type': 'application/json' }, chunks: [body.subarray(0, split), body.subarray(split)] })
    assert.equal(valid.status, 200); assert.equal(JSON.parse(valid.text).config.commitMessage, '中文😀')
    assert.equal(webServer.exact.size, 6)
    cleanup.splice(0).forEach(fn => fn()); assert.equal(webServer.exact.size, 0); assert.equal(webServer.indexTaps.length, 0)
    assert.equal(webServer.match('/dsh-home-sync/ui.js'), undefined)
    assert.equal((await request('status')).status, 404)
    apply(ctx); assert.equal(webServer.exact.size, 6)
    assert.equal((await request('status', { headers: { cookie: 'synthetic-session=valid' } })).status, 200)
  } finally {
    cleanup.splice(0).forEach(fn => fn())
    await new Promise(resolve => server.close(resolve))
  }
})
