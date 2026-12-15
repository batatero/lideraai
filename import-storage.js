import assert from 'node:assert/strict'
import { schema } from './store.js'
import { rpc, rows, stateFrom } from './database.js'
const url = process.env.SUPABASE_URL + '/storage/v1/object/lideria-demo-v1/workspace.json'
const r = await fetch(url + '?v=' + Date.now(), {
  headers: { apikey: process.env.SUPABASE_SECRET_KEY },
  redirect: 'error',
})
if (!r.ok) throw Error('Storage ' + r.status)
const original = schema.parse((await r.json()).state)
const data = rows(original)
assert.ok((await import('node:util')).isDeepStrictEqual(stateFrom(data), original), 'Conversão incompleta')
const before = await rpc('ler')
if (before.revision === 0) {
  assert.ok(Object.values(before).every((v) => !Array.isArray(v) || !v.length))
  await rpc('salvar', { esperada: 0, dados: data })
}
const after = await rpc('ler')
assert.ok(
  (await import('node:util')).isDeepStrictEqual(stateFrom(after), original),
  'Dados diferentes. Importação não sobrescrita.',
)
console.log(
  'Verificado',
  Object.fromEntries(
    Object.entries(after)
      .filter(([, v]) => Array.isArray(v))
      .map(([k, v]) => [k, v.length]),
  ),
)
