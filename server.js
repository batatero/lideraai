import { supervision } from './plans.js'
import express from 'express'
import { createHash, timingSafeEqual } from 'node:crypto'
import { openStore } from './store.js'
import { serveMcp } from './mcp.js'
import { checkMcp } from './check-mcp.js'

const hash = (s) => createHash('sha256').update(s).digest()
export function createApp(store, password, token, demo = process.env.MCP_PUBLIC_DEMO === 'true') {
  if (!(password?.length >= 16 && token?.length >= 32) || token === password)
    throw Error('Configure APP_PASSWORD e MCP_TOKEN distintos')
  const app = express()
  const review = supervision(store)
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    })
    next()
  })
  app.get('/healthz', (_, res) => res.json({ ok: true }))
  app.all(
    '/mcp',
    (req, res, next) => {
      if (req.headers.origin && req.headers.origin !== process.env.MCP_ORIGIN) return res.sendStatus(403)
      if (!demo && !timingSafeEqual(hash(req.headers.authorization || ''), hash('Bearer ' + token)))
        return res.set('WWW-Authenticate', 'Bearer').sendStatus(401)
      if (req.method !== 'POST') return res.set('Allow', 'POST').sendStatus(405)
      next()
    },
    express.json({ limit: '128kb' }),
    (req, res) => serveMcp(req, res, store, review),
  )
  app.use((req, res, next) => {
    if (review.guest(req.headers.authorization)) {
      if (req.method !== 'GET' || (req.path.toLowerCase().startsWith('/api/') && req.path !== '/api/state'))
        return res.sendStatus(403)
      req.guest = true
      return next()
    }
    if (
      !timingSafeEqual(
        hash(req.headers.authorization || ''),
        hash('Basic ' + Buffer.from('lider:' + password).toString('base64')),
      )
    )
      return res.set('WWW-Authenticate', 'Basic realm="LiderIA"').sendStatus(401)
    next()
  })
  app.get('/api/state', async (req, res) =>
    res.json({ ...(await store.read()), publicMcp: demo, guest: !!req.guest }),
  )
  app.get('/api/plans', (_, res) => res.json(review.list()))
  app.post('/api/plans/:id', express.json({ limit: '1kb' }), async (req, res) => {
    if (!req.is('application/json') || typeof req.body?.approve !== 'boolean') return res.sendStatus(400)
    res.json(await review.decide(req.params.id, req.body.approve))
  })
  app.post('/api/mcp/check', async (req, res) => {
    if (!req.is('application/json')) return res.sendStatus(400)
    // O destino do token é sempre este processo, independente do Host ou do corpo.
    const url = new URL('http://127.0.0.1:' + req.socket.localPort + '/mcp')
    res.json(await checkMcp(url, token, demo))
  })
  app.put('/api/state', express.json({ limit: '4mb' }), async (req, res) => {
    if (!req.is('application/json') || !Number.isSafeInteger(req.body?.revision)) return res.sendStatus(400)
    if (req.body.reset) return res.sendStatus(400)
    const revision = await store.update(() => req.body.state, req.body.revision)
    res.json({ revision })
  })
  app.use('/icons', express.static('node_modules/@fortawesome/fontawesome-free'))
  app.use('/inter', express.static('node_modules/@fontsource/inter'))
  app.use(express.static('public'))
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    res.sendStatus(err.name === 'ZodError' ? 400 : err.status || 503)
  })
  return app
}
if (import.meta.main) {
  const { PORT = 3187, HOST = '127.0.0.1', APP_PASSWORD, MCP_TOKEN } = process.env
  const app = createApp(await openStore(), APP_PASSWORD, MCP_TOKEN)
  app.listen(Number(PORT), HOST, () => console.log('LíderIA • ' + HOST + ':' + PORT))
}
