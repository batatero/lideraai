import { readFileSync } from 'node:fs'
import { z } from 'zod'

const str = z.string(),
  id = str.regex(/^[a-zA-Z0-9-]+$/)
const entity = z.object({ id, initiativeId: id })
export const schema = z
  .object({
    activeInitiativeId: id,
    initiatives: z
      .array(
        z.object({
          id,
          name: str,
          type: str,
          period: str,
          description: str,
          objective: str,
          kpis: z.array(z.object({ id, label: str, target: str, pct: z.number().min(0).max(100) })),
        }),
      )
      .min(1),
    members: z.array(
      entity.extend({ name: str, role: str, responsibilities: str, status: z.enum(['active', 'pending']) }),
    ),
    tasks: z.array(
      entity.extend({
        title: str,
        owner: str,
        origin: str,
        due: str,
        meetingId: id.optional(),
        status: z.enum(['Sugerida', 'Em andamento', 'Concluída', 'Atrasada']),
      }),
    ),
    meetings: z.array(
      entity.extend({
        title: str,
        date: str,
        transcript: str.optional(),
        participants: z.array(
          z.object({
            name: str,
            isNew: z.boolean(),
            rawLines: str.array(),
            summary: str,
            signals: str.array(),
          }),
        ),
      }),
    ),
    feedback: z.array(z.object({ initiativeId: id, memberId: id, date: str, report: str })).default([]),
  })
  .refine((s) => s.initiatives.some((i) => i.id === s.activeInitiativeId))

export function seed() {
  return schema.parse(JSON.parse(readFileSync('seed.json', 'utf8')))
}
const bucket = 'lideria-demo-v1'
const path = '/object/' + bucket + '/workspace.json'
async function storage(route, method = 'GET', data) {
  const r = await fetch(process.env.SUPABASE_URL + '/storage/v1' + route, {
    method,
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
    headers: {
      apikey: process.env.SUPABASE_SECRET_KEY,
      'Content-Type': 'application/json',
      'cache-control': 'no-cache',
    },
    body: data && JSON.stringify(data),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw Object.assign(new Error('Storage ' + method + ' ' + r.status + ' ' + (err.errorCode || '')), {
      missing: err.errorCode === 'NoSuchKey' || err.message === 'Object not found',
    })
  }
  return r.json()
}

export async function openStore(memory = false) {
  let current
  if (!memory) {
    const buckets = await storage('/bucket')
    const existing = buckets.find((b) => b.id === bucket)
    if (existing?.public !== false && existing) throw Error('Bucket deve ser privado')
    if (!existing) await storage('/bucket', 'POST', { id: bucket, name: bucket, public: false })
    try {
      current = await storage(path + '?v=' + Date.now())
    } catch (e) {
      if (!e.missing) throw e
      await storage(path, 'POST', { revision: 1, state: seed() })
      current = await storage(path + '?v=' + Date.now())
    }
  } else current = { revision: 1, state: seed() }
  current = z.object({ revision: z.number().int(), state: schema }).parse(current)
  let queue = Promise.resolve()
  return {
    read: () => structuredClone(current),
    update(change, revision) {
      const job = queue.then(async () => {
        if (!memory) {
          const remote = await storage(path + '?v=' + Date.now())
          if (remote.revision !== current.revision) {
            current = { revision: z.number().int().parse(remote.revision), state: schema.parse(remote.state) }
          }
        }
        if (revision !== undefined && revision !== current.revision)
          throw Object.assign(Error('Conflito'), { status: 409 })
        const next = {
          revision: current.revision + 1,
          state: schema.parse(change(structuredClone(current.state))),
        }
        if (Buffer.byteLength(JSON.stringify(next)) > 4000000)
          throw Object.assign(Error('Limite'), { status: 413 })
        if (!memory) await storage(path, 'PUT', next)
        current = next
        return next.revision
      })
      queue = job.catch(() => {})
      return job
    },
  }
}
