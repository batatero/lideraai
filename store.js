import { rpc, rows, stateFrom } from './database.js'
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

export function emptyState() {
  return { activeInitiativeId: null, initiatives: [], members: [], tasks: [], meetings: [], feedback: [] }
}

export async function openStore(memory = false, initial = emptyState()) {
  let current = memory ? { revision: 1, state: initial } : null
  async function read() {
    if (memory) return structuredClone(current)
    const d = await rpc('ler')
    if (d.ativa === null && d.iniciativas.length === 0) {
      if (Object.values(d).some((v) => Array.isArray(v) && v.length)) throw Error('Dados sem iniciativa')
      return { revision: d.revision, state: emptyState() }
    }
    return { revision: d.revision, state: schema.parse(stateFrom(d)) }
  }
  if (!memory) await read()
  return {
    read,
    async update(change, revision) {
      const previous = memory ? structuredClone(current) : await read()
      if (revision !== undefined && revision !== previous.revision)
        throw Object.assign(Error('Conflito'), { status: 409 })
      const state = schema.parse(change(previous.state))
      if (Buffer.byteLength(JSON.stringify(state)) > 4000000)
        throw Object.assign(Error('Limite'), { status: 413 })
      if (!memory) return rpc('salvar', { esperada: previous.revision, dados: rows(state) })
      current = { revision: previous.revision + 1, state }
      return current.revision
    },
  }
}
