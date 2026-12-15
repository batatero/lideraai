const byId = (id) => document.getElementById(id)
function escapeText(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
let state,
  revision,
  saving = false
async function start() {
  try {
    const r = await fetch('/api/state')
    if (!r.ok) throw Error()
    const payload = await r.json()
    ;({ state, revision } = payload)
    if (payload.guest) {
      document.querySelector('[data-tab="plans"]').remove()
      document.querySelector('[data-tab="mcp"]').remove()
      byId('sync').parentElement.prepend('Acesso somente para consulta')
      document.addEventListener(
        'submit',
        (event) => {
          event.preventDefault()
          event.stopPropagation()
        },
        true,
      )
      document.addEventListener(
        'click',
        (event) => {
          const control = event.target.closest('button,input[type=range],input[type=checkbox]')
          if (
            control &&
            !control.matches(
              '.nav-btn,.filter-chip,#mobileMenuBtn,#closeSidebarBtn,#generateFeedbackBtn,[onclick^="reviewMeeting"],[onclick^="goToFeedback"],[onclick^="switchTab"]',
            )
          ) {
            event.preventDefault()
            event.stopPropagation()
            showToast('Perfil de consulta', 'info')
          }
        },
        true,
      )
    } else loadPlans()
    if (payload.publicMcp) {
      byId('publicGuide').hidden = false
      byId('privateGuide').hidden = true
      if (location.protocol === 'https:')
        byId('mcpNetwork').textContent =
          'O cliente precisa alcançar este domínio pela internet. Confira se a lista de IPs do Traefik permite a conexão.'
    }
    switchTab(
      !payload.guest && ['#mcp', '#plans'].includes(location.hash) ? location.hash.slice(1) : 'overview',
    )
    byId('loading').hidden = true
    document.body.inert = false
    byId('sync').textContent = 'Sincronizado com o Supabase'
  } catch {
    byId('loading').textContent = byId('sync').textContent =
      'Falha ao consultar o banco. Recarregue a página.'
  }
}
async function saveState() {
  saving = true
  document.body.inert = true
  byId('sync').textContent = 'Salvando…'
  try {
    const r = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ state, revision }),
    })
    if (!r.ok) throw Error(r.status === 409 ? 'Outra sessão alterou os dados.' : 'Falha ao salvar.')
    revision = (await r.json()).revision
    byId('sync').textContent = 'Sincronizado com o Supabase'
  } catch (e) {
    alert(e.message + ' Esta edição não foi confirmada. A página vai recarregar.')
    location.reload()
  } finally {
    saving = false
    document.body.inert = false
  }
}
window.addEventListener('beforeunload', (e) => {
  if (saving) e.preventDefault()
})
byId('upload').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  if (file.size > 250000) return showToast('Limite de 250 KB por arquivo', 'warning')
  byId('meetingTranscriptInput').value = await file.text()
}
function reviewMeeting(id) {
  const meeting = state.meetings.find((m) => m.id === id)
  renderLatestAnalysis(meeting, 0)
  byId('latestAnalysisContainer').scrollIntoView({ behavior: 'smooth' })
}
function editTask(id) {
  const t = state.tasks.find((t) => t.id === id)
  const title = prompt('Compromisso', t.title)?.trim()
  if (!title) return
  const due = prompt('Prazo', t.due)
  if (due === null) return
  Object.assign(t, { title, due })
  saveState()
  renderTasks()
}
function showHistory() {
  const memberId = byId('feedbackMemberSelect').value
  const entries = state.feedback.filter((f) => f.memberId === memberId)
  byId('history').textContent = entries.map((f) => f.date + ' • Validado\n' + f.report).join('\n\n')
  byId('feedbackResultContainer').classList.add('hidden')
}
byId('feedbackMemberSelect').onchange = showHistory
function recordFeedback() {
  if (![...document.querySelectorAll('.fb-check')].every((c) => c.checked)) return
  state.feedback.unshift({
    memberId: byId('feedbackMemberSelect').value,
    initiativeId: state.activeInitiativeId,
    date: new Date().toLocaleDateString('pt-BR'),
    report: ['feedbackSourcesGrid', 'fbStrengths', 'fbAttention', 'fbScript', 'fbPdi']
      .map((id) => byId(id).innerText)
      .join('\n'),
  })
  saveState()
  showHistory()
}
function renderSummary() {
  const mtg = state.meetings.find((m) => m.initiativeId === state.activeInitiativeId)
  const late = state.tasks.filter(
    (t) => t.initiativeId === state.activeInitiativeId && t.status === 'Atrasada',
  )
  byId('overviewSummary').textContent =
    late.length +
    ' tarefa(s) em atraso • ' +
    (mtg
      ? 'Última importação — ' +
        mtg.title +
        '\n' +
        mtg.participants.map((p) => p.name + ' — ' + p.summary).join('\n')
      : 'Sem reuniões')
  byId('latestAnalysisContainer').classList.add('hidden')
  showHistory()
}

async function refreshTasks() {
  if (
    !state ||
    saving ||
    document.hidden ||
    currentTab !== 'tasks' ||
    !byId('taskModal').classList.contains('hidden')
  )
    return
  const previous = revision
  try {
    const r = await fetch('/api/state')
    if (!r.ok) throw Error()
    const latest = await r.json()
    if (
      saving ||
      previous !== revision ||
      latest.revision === revision ||
      currentTab !== 'tasks' ||
      !byId('taskModal').classList.contains('hidden')
    )
      return
    const selected = state.activeInitiativeId
    state = latest.state
    revision = latest.revision
    if (state.initiatives.some((i) => i.id === selected)) state.activeInitiativeId = selected
    renderAll()
    showToast('Quadro atualizado', 'info')
  } catch {
    byId('sync').textContent = 'Sem conexão. Recarregue a página.'
  }
}
setInterval(refreshTasks, 6000)
