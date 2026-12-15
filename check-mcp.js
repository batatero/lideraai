import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import assert from 'node:assert/strict'
const url = new URL(process.argv[2] || 'http://127.0.0.1:3187/mcp')
if (!process.env.MCP_TOKEN) throw Error('MCP_TOKEN ausente')
if (url.protocol !== 'https:' && url.hostname !== '127.0.0.1') throw Error('Use HTTPS fora do loopback')
const r = await fetch(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000) })
assert.equal(r.status, 401, 'Sem token o endpoint deve responder 401')
const client = new Client({ name: 'verificar-lideria', version: '1.0' })
try {
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: 'Bearer ' + process.env.MCP_TOKEN }, redirect: 'error' },
    }),
  )
  const { tools } = await client.listTools()
  console.log('MCP autenticado •', tools.map((t) => t.name).join(', '))
  const result = await client.callTool({ name: 'listar_iniciativas', arguments: {} })
  assert.ok(!result.isError)
  console.log('Iniciativas:', JSON.parse(result.content[0].text).length)
} finally {
  await client.close()
}
