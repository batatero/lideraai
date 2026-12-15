import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import assert from 'node:assert/strict'

export async function checkMcp(url, token, demo = false) {
  if (!demo && !token) throw Error('MCP_TOKEN ausente')
  if (url.protocol !== 'https:' && url.hostname !== '127.0.0.1') throw Error('Use HTTPS fora do loopback')
  const signal = AbortSignal.timeout(15000)
  if (!demo) {
    const r = await fetch(url, { method: 'POST', redirect: 'error', signal })
    assert.equal(r.status, 401, 'Sem token o endpoint deve responder 401')
  }
  const client = new Client({ name: 'verificar-lideria', version: '1.0' })
  try {
    await client.connect(
      new StreamableHTTPClientTransport(url, {
        requestInit: { headers: demo ? {} : { Authorization: 'Bearer ' + token }, redirect: 'error' },
      }),
      { signal },
    )
    const { tools } = await client.listTools({}, { signal })
    const names = tools.map((t) => t.name)
    assert.ok(names.includes('listar_iniciativas'))
    const result = await client.callTool({ name: 'listar_iniciativas', arguments: {} }, undefined, { signal })
    assert.ok(!result.isError)
    const initiatives = JSON.parse(result.content[0].text)
    assert.ok(Array.isArray(initiatives))
    return { tools: names, count: initiatives.length }
  } finally {
    await client.close()
  }
}

if (import.meta.main) {
  const url = new URL(process.argv[2] || 'http://127.0.0.1:3187/mcp')
  const demo = process.env.MCP_PUBLIC_DEMO === 'true'
  const result = await checkMcp(url, process.env.MCP_TOKEN, demo)
  console.log(demo ? 'MCP público •' : 'MCP autenticado •', result.tools.join(', '))
  console.log('Iniciativas:', result.count)
}
