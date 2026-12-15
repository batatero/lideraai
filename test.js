import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { createApp } from './server.js'
import { openStore, schema } from './store.js'
import { readFileSync } from 'node:fs'
const seed = () => schema.parse(JSON.parse(readFileSync('tests/fixture.json', 'utf8')))
import { once } from 'node:events'

test('API, MCP e revisão humana', async (t) => {
  const password = crypto.randomUUID(),
    token = crypto.randomUUID()
  const store = await openStore(true, seed())
  const srv = createApp(store, password, token, false).listen(0, '127.0.0.1')
  await once(srv, 'listening')
  t.after(() => srv.close())
  const url = 'http://127.0.0.1:' + srv.address().port
  assert.equal((await fetch(url + '/api/state')).status, 401)
  const checkUrl = url + '/api/mcp/check'
  assert.equal((await fetch(checkUrl, { method: 'POST' })).status, 401)
  const check = await fetch(checkUrl, {
    method: 'POST',
    headers: {
      authorization: 'Basic ' + Buffer.from('lider:' + password).toString('base64'),
      'content-type': 'application/json',
    },
    body: '{}',
  })
  assert.equal(check.status, 200)
  assert.deepEqual(await check.json(), {
    tools: [
      'listar_iniciativas',
      'painel',
      'reunioes',
      'sugerir_tarefa',
      'propor_plano',
      'consultar_plano',
      'consultar_historico',
      'propor_acesso',
    ],
    count: 2,
  })
  assert.equal((await store.read()).revision, 1)
  assert.equal((await fetch(url + '/mcp')).status, 401)
  const headers = { authorization: 'Bearer ' + token }
  assert.equal(
    (await fetch(url + '/mcp', { headers: { ...headers, origin: 'https://example.org' } })).status,
    403,
  )
  const client = new Client({ name: 'teste', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(url + '/mcp'), { requestInit: { headers } }))
  t.after(() => client.close())
  assert.equal((await client.listTools()).tools.length, 8)
  const call = (name, args) => client.callTool({ name, arguments: args })
  const initiativeId = 'init-1'
  for (const name of ['listar_iniciativas', 'painel', 'reunioes']) {
    const result = await call(name, name === 'listar_iniciativas' ? {} : { initiativeId })
    assert.ok(!result.isError)
    assert.ok(JSON.parse(result.content[0].text))
  }
  await call('sugerir_tarefa', { initiativeId, title: 'Proposta <b>especial</b>', owner: 'Ana Silva' })
  assert.equal((await store.read()).state.tasks[0].status, 'Sugerida')
  await assert.rejects(
    store.update((s) => s, 1),
    { status: 409 },
  )
  if (!process.env.BROWSER_TEST) return
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const p = await browser.newPage({ httpCredentials: { username: 'lider', password } })
  p.setDefaultTimeout(5000)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('dialog', (d) => {
    errors.push(d.message())
    d.dismiss()
  })
  p.on('response', (r) => {
    if (r.status() >= 400 && r.status() !== 401 && !r.url().endsWith('favicon.ico'))
      errors.push(r.status() + ' ' + r.url())
  })
  await p.goto(url)
  const tab = (name) => p.click('[data-tab="' + name + '"]')
  const saved = () => p.waitForSelector('body:not([inert])')
  await saved()
  await tab('mcp')
  assert.equal(await p.innerText('#mcpUrl'), url + '/mcp')
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: url })
  for (const id of ['mcpUrl', 'mcpCommand', 'mcpPrompt']) {
    await p.click('[data-copy="' + id + '"]')
    await p.waitForFunction(
      async (id) => (await navigator.clipboard.readText()) === document.getElementById(id).textContent,
      id,
    )
  }
  await p.click('#checkMcp')
  await p.getByText(/Servidor autenticado.*Iniciativas: 2/).waitFor()
  assert.ok(!(await p.content()).includes(token))
  await tab('tasks')
  assert.ok((await p.innerText('#tasksTableBody')).includes('<b>especial</b>'))
  await p.getByText('Aprovar', { exact: true }).first().click()
  await saved()
  assert.equal((await store.read()).state.tasks[0].status, 'Em andamento')
  await tab('meetings')
  await p.fill('#meetingTranscriptInput', 'Participante Teste: Vou enviar a planilha amanhã.')
  await p.click('#analyzeMeetingBtn')
  await saved()
  assert.equal((await store.read()).state.meetings.length, 2)
  await tab('team')
  await p.locator('[id^=p-role-]').first().fill('Analista')
  await p.getByText('Aprovar no Time', { exact: true }).first().click()
  await saved()
  await tab('feedback')
  await p.click('#generateFeedbackBtn')
  for (const item of await p.locator('.fb-check').all()) await item.check()
  await p.click('#record')
  await saved()
  await p.reload()
  await saved()
  await tab('feedback')
  assert.match(await p.innerText('#history'), /Validado/)
  assert.equal(await p.locator('#resetDemoBtn').count(), 0)
  const empty = await openStore(true)
  const fresh = createApp(empty, password, token, false).listen(0, '127.0.0.1')
  await once(fresh, 'listening')
  t.after(() => fresh.close())
  await p.goto('http://127.0.0.1:' + fresh.address().port)
  await saved()
  await p.setViewportSize({ width: 375, height: 740 })
  await p.click('#mobileMenuBtn')
  await tab('mcp')
  await p.click('#checkMcp')
  await p.getByText(/Servidor autenticado.*Iniciativas: 0/).waitFor()
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.click('#mobileMenuBtn')
  await tab('overview')
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.click('#createFirst')
  await p.fill('#initNameInput', 'Primeira iniciativa')
  await p.fill('#initPeriodInput', '2026')
  await p.fill('#initObjInput', 'Objetivo')
  await p.click('#initiativeForm button[type=submit]')
  await saved()
  await p.reload()
  await saved()
  assert.equal(await p.innerText('#ovTitle'), 'Primeira iniciativa')
  assert.equal((await empty.read()).state.tasks.length, 0)
  assert.deepEqual(errors, [])
})
import { rows, stateFrom } from './database.js'

test('Preserva os dados na conversão relacional, incluindo históricos', () => {
  const s = seed()
  s.feedback.push({ initiativeId: 'init-1', memberId: 'm-1', report: 'Ação', date: '15/12/2026' })
  s.meetings[0].transcript = 'Teste'
  s.tasks[0].meetingId = s.meetings[0].id
  s.members.push({ ...s.members[0], id: 'm-4', initiativeId: 'init-2' })
  const d = JSON.parse(JSON.stringify(rows(s)))
  assert.equal(d.pessoas.length, 3)
  assert.equal(d.vinculos.length, 4)
  assert.deepEqual(stateFrom(d), s)
})

test('MCP público opcional mantém painel e API protegidos', async (t) => {
  const password = crypto.randomUUID()
  const store = await openStore(true, seed())
  const srv = createApp(store, password, crypto.randomUUID(), true).listen(0, '127.0.0.1')
  await once(srv, 'listening')
  t.after(() => srv.close())
  const url = 'http://127.0.0.1:' + srv.address().port
  for (const path of ['/', '/api/state']) assert.equal((await fetch(url + path)).status, 401)
  const client = new Client({ name: 'public-test', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(url + '/mcp')))
  t.after(() => client.close())
  assert.equal((await client.listTools()).tools.length, 8)
  await client.callTool({
    name: 'sugerir_tarefa',
    arguments: { initiativeId: 'init-1', owner: 'Ana Silva', title: 'Sugestão pública' },
  })
  assert.equal((await store.read()).state.tasks[0].status, 'Sugerida')
  const { checkMcp } = await import('./check-mcp.js')
  assert.equal((await checkMcp(new URL(url + '/mcp'), null, true)).count, 2)
  if (process.env.BROWSER_TEST) {
    const browser = await chromium.launch({ channel: 'chrome' })
    t.after(() => browser.close())
    const p = await browser.newPage({ httpCredentials: { username: 'lider', password } })
    await p.goto(url + '/#mcp')
    await p.waitForSelector('#publicGuide', { timeout: 5000 })
    assert.equal(await p.isVisible('#privateGuide'), false)
    await p.click('#checkMcp')
    await p.getByText(/Servidor sem autenticação.*Iniciativas: 2/).waitFor({ timeout: 5000 })
  }
})
test('Plano integrado, aprovação exclusiva, conflito e acesso temporário', async (t) => {
  const password = crypto.randomUUID()
  const store = await openStore(true)
  const server = createApp(store, password, crypto.randomUUID(), true).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  const client = new Client({ name: 'teste', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(url + '/mcp')))
  t.after(() => client.close())
  const call = async (name, args) => {
    const res = await client.callTool({ name, arguments: args })
    assert.ok(!res.isError, res.content[0].text)
    return JSON.parse(res.content[0].text)
  }
  const headers = {
    authorization: 'Basic ' + Buffer.from('lider:' + password).toString('base64'),
    'content-type': 'application/json',
  }
  const decide = (p, approve = true, h = headers) =>
    fetch(url + '/api/plans/' + p.id, { method: 'POST', headers: h, body: JSON.stringify({ approve }) })
  const iniciativa = 'Expansão',
    pessoa = 'Lia',
    data = '2026-12-15'
  const args = {
    titulo: 'Plano <script>teste</script>',
    acoes: [
      { entidade: 'iniciativa', nome: iniciativa, objetivo: 'Vender', periodo: 'Dezembro' },
      { entidade: 'indicador', iniciativa, nome: 'Vendas', meta: '100' },
      { entidade: 'membro', iniciativa, nome: pessoa, papel: 'SDR' },
      { entidade: 'reuniao', iniciativa, nome: 'Daily', data, transcricao: 'Lia: Vou enviar uma proposta' },
      { entidade: 'tarefa', iniciativa, nome: 'Enviar proposta', pessoa },
      { entidade: 'feedback', iniciativa, pessoa, data, roteiro: 'Revisar proposta' },
    ].map((x) => ({ ...x, acao: 'criar' })),
  }
  const plan = await call('propor_plano', args)
  assert.equal((await store.read()).state.initiatives.length, 0)
  assert.equal((await decide(plan, true, {})).status, 401)
  const other = await call('propor_plano', args)
  if (process.env.BROWSER_TEST) {
    const browser = await chromium.launch({ channel: 'chrome' })
    t.after(() => browser.close())
    const p = await browser.newPage({ httpCredentials: { username: 'lider', password } })
    p.setDefaultTimeout(6000)
    await p.goto(url + '/#plans')
    await p.waitForSelector('[data-plan]')
    assert.ok((await p.innerText('#planList')).includes('<script>teste</script>'))
    p.on('dialog', (d) => d.accept())
    await p.click('[data-plan="' + plan.id + '"][data-approve=true]')
    await p.waitForSelector('[data-plan="' + plan.id + '"]', { state: 'detached' })
  } else assert.equal((await decide(plan)).status, 200)
  assert.equal((await decide(other)).status, 409)
  assert.equal((await decide(other, false)).status, 200)
  assert.equal((await call('consultar_plano', { id: plan.id })).status, 'Aprovado e executado')
  const s = (await store.read()).state
  assert.deepEqual(stateFrom(JSON.parse(JSON.stringify(rows(s)))), s)
  const initiativeId = s.initiatives[0].id
  const history = await call('consultar_historico', { initiativeId })
  assert.equal(history.feedbacks.length, 1)
  const update = await call('propor_plano', {
    titulo: 'Atualização',
    acoes: [
      { entidade: 'tarefa', acao: 'editar', iniciativa, id: s.tasks[0].id, status: 'Concluída' },
      { entidade: 'feedback', acao: 'excluir', iniciativa, id: history.feedbacks[0].id },
    ],
  })
  assert.equal((await decide(update)).status, 200)
  assert.equal((await store.read()).state.tasks[0].status, 'Concluída')
  assert.equal((await store.read()).state.feedback.length, 0)
  const access = await call('propor_acesso', { login: 'leitor', acao: 'criar' })
  const guest = (await (await decide(access)).json()).password
  const h = { authorization: 'Basic ' + Buffer.from('leitor:' + guest).toString('base64') }
  assert.equal((await fetch(url + '/api/state', { headers: h })).status, 200)
  assert.equal((await decide(plan, true, h)).status, 403)
  assert.equal((await decide(await call('propor_acesso', { login: 'leitor', acao: 'revogar' }))).status, 200)
  assert.equal((await fetch(url + '/api/state', { headers: h })).status, 401)
})
