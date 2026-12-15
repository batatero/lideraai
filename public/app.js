let currentTab = 'overview'
let currentTaskStatusFilter = 'all'
let currentTaskOwnerFilter = 'all'

function showToast(msg, type = 'success') {
  const container = document.getElementById('toastContainer')
  const colors =
    type === 'success'
      ? 'bg-slate-900 text-white border-emerald-500'
      : type === 'warning'
        ? 'bg-amber-500 text-slate-900 border-amber-700'
        : 'bg-indigo-600 text-white border-indigo-400'
  const icon =
    type === 'success'
      ? 'fa-circle-check text-emerald-400'
      : type === 'warning'
        ? 'fa-triangle-exclamation text-slate-900'
        : 'fa-circle-info text-indigo-200'
  const el = document.createElement('div')
  el.className = `${colors} border-l-4 px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2.5 fade-in`
  el.innerHTML = `<i class="fa-solid ${icon}"></i><span>${escapeText(msg)}</span>`
  container.appendChild(el)
  setTimeout(() => {
    el.remove()
  }, 3500)
}

function getActiveInitiative() {
  return state.initiatives.find((i) => i.id === state.activeInitiativeId) || state.initiatives[0]
}

function switchTab(tabId) {
  if (tabId === 'plans') loadPlans()
  if (['plans', 'mcp'].includes(tabId) || ['#mcp', '#plans'].includes(location.hash)) {
    history.replaceState(
      null,
      '',
      ['plans', 'mcp'].includes(tabId) ? '#' + tabId : location.pathname + location.search,
    )
  }
  currentTab = tabId
  if (tabId === 'tasks') refreshTasks()
  document.querySelectorAll('.tab-content').forEach((s) => s.classList.add('hidden'))
  document.getElementById(`tab-${tabId}`).classList.remove('hidden')

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    if (btn.dataset.tab === tabId) {
      btn.className =
        'nav-btn w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 text-white shadow-sm transition-colors'
      if (tabId !== 'team' && tabId !== 'tasks') {
        btn.className =
          'nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 text-white shadow-sm transition-colors'
      }
    } else {
      btn.className =
        'nav-btn w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors'
      if (btn.dataset.tab !== 'team' && btn.dataset.tab !== 'tasks') {
        btn.className =
          'nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors'
      }
    }
  })

  // Fecha sidebar no mobile
  document.getElementById('sidebar').classList.add('-translate-x-full')
  document.getElementById('sidebarOverlay').classList.add('hidden')
  renderAll()
}

function openModal(id) {
  const m = document.getElementById(id)
  m.classList.remove('hidden')
  m.classList.add('flex')
}
function closeModal(id) {
  const m = document.getElementById(id)
  m.classList.add('hidden')
  m.classList.remove('flex')
}

// Renderização Geral
function renderAll() {
  const empty = !state.initiatives.length
  byId('onboarding').classList.toggle('hidden', !empty)
  byId('dashboard').classList.toggle('hidden', empty)
  byId('initiativeSwitcher').disabled = empty
  for (const btn of document.querySelectorAll('.nav-btn')) {
    btn.disabled = empty && !['overview', 'lgpd', 'mcp', 'plans'].includes(btn.dataset.tab)
    btn.classList.toggle('opacity-50', btn.disabled)
  }
  if (empty) {
    byId('initiativeSwitcher').innerHTML = '<option>Nenhuma iniciativa</option>'
    return
  }
  renderInitiativeSwitcher()
  renderBadges()
  renderOverview()
  renderTeam()
  renderMeetingsHistory()
  renderTasks()
  renderFeedbackSelect()
  renderSummary()
}

function renderInitiativeSwitcher() {
  const sel = document.getElementById('initiativeSwitcher')
  sel.innerHTML = state.initiatives
    .map(
      (i) =>
        `<option value="${i.id}" ${i.id === state.activeInitiativeId ? 'selected' : ''}>${escapeText(i.name)}</option>`,
    )
    .join('')
}

function renderBadges() {
  const pendingCount = state.members.filter(
    (m) => m.initiativeId === state.activeInitiativeId && m.status === 'pending',
  ).length
  const suggestedCount = state.tasks.filter(
    (t) => t.initiativeId === state.activeInitiativeId && t.status === 'Sugerida',
  ).length

  const pBadge = document.getElementById('navPendingBadge')
  if (pendingCount > 0) {
    pBadge.textContent = pendingCount
    pBadge.classList.remove('hidden')
  } else pBadge.classList.add('hidden')

  const sBadge = document.getElementById('navSuggestedTasksBadge')
  if (suggestedCount > 0) {
    sBadge.textContent = suggestedCount
    sBadge.classList.remove('hidden')
  } else sBadge.classList.add('hidden')
}

// Aba 1: Visão Geral
function renderOverview() {
  const init = getActiveInitiative()
  if (!init) return
  document.getElementById('ovTypeBadge').textContent = init.type
  document.getElementById('ovTitle').textContent = init.name
  document.getElementById('ovPeriod').innerHTML =
    `<i class="fa-regular fa-calendar mr-1.5"></i>${escapeText(init.period)}`
  document.getElementById('ovDescription').textContent = init.description
  document.getElementById('ovObjective').textContent = init.objective

  const tasks = state.tasks.filter((t) => t.initiativeId === init.id && t.status !== 'Sugerida')
  const done = tasks.filter((t) => t.status === 'Concluída').length
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  document.getElementById('statTaskProgress').textContent = `${pct}%`
  document.getElementById('statTaskSubtitle').textContent = `${done} de ${tasks.length} concluídas`

  const meetingsCount = state.meetings.filter((m) => m.initiativeId === init.id).length
  document.getElementById('statMeetingsCount').textContent = meetingsCount

  const activeMembers = state.members.filter(
    (m) => m.initiativeId === init.id && m.status === 'active',
  ).length
  const pendingMembers = state.members.filter(
    (m) => m.initiativeId === init.id && m.status === 'pending',
  ).length
  document.getElementById('statActiveMembers').textContent = activeMembers
  document.getElementById('statPendingMembers').textContent = pendingMembers

  const alertCard = document.getElementById('pendingAlertCard')
  const hint = document.getElementById('statPendingHint')
  if (pendingMembers > 0) {
    alertCard.classList.add('border-amber-300', 'bg-amber-50/40')
    hint.textContent = 'Clique para aprovar no time →'
  } else {
    alertCard.classList.remove('border-amber-300', 'bg-amber-50/40')
    hint.textContent = 'Tudo em dia'
  }

  // KPIs
  const kpiList = document.getElementById('kpiList')
  if (!init.kpis || init.kpis.length === 0) {
    kpiList.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">Nenhum KPI cadastrado.</p>`
  } else {
    kpiList.innerHTML = init.kpis
      .map(
        (k) => `
          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <span class="font-semibold text-slate-800">${escapeText(k.label)}</span>
              <span class="text-slate-500 font-medium">${k.pct}% • Meta: ${escapeText(k.target)}</span>
            </div>
            <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full ${k.pct >= 75 ? 'bg-emerald-500' : k.pct >= 45 ? 'bg-indigo-500' : 'bg-amber-500'} rounded-full transition-all duration-300" style="width:${k.pct}%"></div>
            </div>
            <input type="range" min="0" max="100" value="${k.pct}" onchange="updateKpiPct('${k.id}', this.value)" class="w-full h-1 accent-indigo-600 cursor-pointer opacity-60 hover:opacity-100" title="Arraste para atualizar o progresso" />
          </div>
        `,
      )
      .join('')
  }
}

function updateKpiPct(kpiId, val) {
  const init = getActiveInitiative()
  const kpi = init.kpis.find((k) => k.id === kpiId)
  if (kpi) {
    kpi.pct = parseInt(val, 10)
    saveState()
    renderOverview()
  }
}

// Aba 2: Time & Novos Integrantes
function renderTeam() {
  const initId = state.activeInitiativeId
  const pending = state.members.filter((m) => m.initiativeId === initId && m.status === 'pending')
  const active = state.members.filter((m) => m.initiativeId === initId && m.status === 'active')

  const pendingSection = document.getElementById('pendingMembersSection')
  const pendingList = document.getElementById('pendingMembersList')
  if (pending.length > 0) {
    pendingSection.classList.remove('hidden')
    pendingList.innerHTML = pending
      .map(
        (m) => `
          <div class="bg-white rounded-xl p-4 border border-amber-200 shadow-sm space-y-3">
            <div class="flex items-center justify-between">
              <span class="font-bold text-slate-900 flex items-center gap-2"><i class="fa-solid fa-user text-amber-500"></i>${escapeText(m.name)}</span>
              <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Pendente</span>
            </div>
            <input id="p-role-${m.id}" type="text" placeholder="Defina o papel (ex.: Analista CS)" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
            <input id="p-resp-${m.id}" type="text" placeholder="Responsabilidades esperadas..." class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
            <div class="flex gap-2 justify-end">
              <button onclick="removeMember('${m.id}')" class="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:bg-slate-100">Descartar</button>
              <button onclick="approveMember('${m.id}')" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"><i class="fa-solid fa-check mr-1"></i>Aprovar no Time</button>
            </div>
          </div>
        `,
      )
      .join('')
  } else {
    pendingSection.classList.add('hidden')
  }

  const activeGrid = document.getElementById('activeMembersGrid')
  if (active.length === 0) {
    activeGrid.innerHTML = `<div class="col-span-full text-center py-10 bg-white rounded-2xl border border-dashed border-slate-300 text-slate-400 text-sm">Nenhum membro ativo nesta iniciativa.</div>`
  } else {
    activeGrid.innerHTML = active
      .map((m) => {
        const mTasks = state.tasks.filter((t) => t.initiativeId === initId && t.owner === m.name)
        const doneCount = mTasks.filter((t) => t.status === 'Concluída').length
        return `
            <div class="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
              <div>
                <div class="flex items-start justify-between gap-2 mb-3">
                  <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm">${escapeText(
                      m.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase(),
                    )}</div>
                    <div>
                      <h4 class="font-bold text-slate-900 leading-tight">${escapeText(m.name)}</h4>
                      <span class="text-xs font-semibold text-indigo-600">${escapeText(m.role)}</span>
                    </div>
                  </div>
                  <button onclick="removeMember('${m.id}')" class="text-slate-300 hover:text-rose-500 p-1" title="Remover"><i class="fa-solid fa-trash-can text-xs"></i></button>
                </div>
                <p class="text-xs text-slate-600 leading-relaxed mb-4">${escapeText(m.responsibilities || 'Sem responsabilidades detalhadas.')}</p>
              </div>
              <div class="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span class="text-slate-500">${doneCount}/${mTasks.length} tarefas concluídas</span>
                <button onclick="goToFeedback('${m.id}')" class="font-semibold text-indigo-600 hover:text-indigo-800">Feedback →</button>
              </div>
            </div>
          `
      })
      .join('')
  }
}

function approveMember(id) {
  const m = state.members.find((x) => x.id === id)
  if (!m) return
  const role = document.getElementById(`p-role-${id}`).value.trim() || 'Membro da Equipe'
  const resp = document.getElementById(`p-resp-${id}`).value.trim() || 'Apoiar nas entregas da iniciativa.'
  m.role = role
  m.responsibilities = resp
  m.status = 'active'
  saveState()
  renderAll()
  showToast(`${escapeText(m.name)} foi aprovado(a) no time!`)
}

function removeMember(id) {
  state.members = state.members.filter((x) => x.id !== id)
  saveState()
  renderAll()
  showToast('Registro removido.', 'info')
}

function goToFeedback(memberId) {
  switchTab('feedback')
  document.getElementById('feedbackMemberSelect').value = memberId
  generateFeedbackReport()
}

// Aba 3: Analisar Reunião (Parser Local Inteligente)
document.getElementById('analyzeMeetingBtn').addEventListener('click', () => {
  const title = document.getElementById('meetingTitleInput').value.trim() || 'Reunião Sem Título'
  const date = document.getElementById('meetingDateInput').value || new Date().toISOString().split('T')[0]
  const text = document.getElementById('meetingTranscriptInput').value.trim()

  if (!text) {
    showToast('Cole uma transcrição ou importe um arquivo TXT.', 'warning')
    return
  }

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const bySpeaker = Object.create(null)

  lines.forEach((line) => {
    line = line.replace(/^\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s+/, '')
    const idx = line.indexOf(':')
    if (idx > 0 && idx < 100) {
      const speaker = line.slice(0, idx).trim()
      const speech = line.slice(idx + 1).trim()
      if (!speaker || !speech) return
      if (!bySpeaker[speaker]) bySpeaker[speaker] = []
      bySpeaker[speaker].push(speech)
    }
  })

  const speakerNames = Object.keys(bySpeaker)
  if (speakerNames.length === 0) {
    showToast('Use o formato "Nome: fala" em cada linha.', 'warning')
    return
  }

  const initId = state.activeInitiativeId
  let newPeopleAdded = 0
  let suggestedTasksAdded = 0
  const meetingId = 'mtg-' + Date.now()
  const participants = []

  speakerNames.forEach((name) => {
    const rawLines = bySpeaker[name]
    const joined = rawLines.join(' ')
    const lower = joined.toLowerCase()

    // Verifica se já existe no time (case-insensitive)
    let member = state.members.find(
      (m) => m.initiativeId === initId && m.name.toLowerCase() === name.toLowerCase(),
    )
    let isNew = false
    if (!member) {
      isNew = true
      newPeopleAdded++
      state.members.push({
        id: 'm-' + Date.now() + Math.random().toString(36).slice(2, 6),
        name,
        role: 'A definir',
        responsibilities: '',
        status: 'pending',
        initiativeId: initId,
      })
    }

    // Sinais de Clareza e Bloqueio (LGPD Safe)
    const signals = []
    if (/dúvida|duvida|insegur|incert|não sei|nao sei/.test(lower))
      signals.push('Dúvida / Incerteza levantada')
    if (/travad|bloque|impedimento|falta a |atrasad/.test(lower))
      signals.push('Impedimento / Bloqueio citado')
    if (/preciso de apoio|ajuda|apoio comercial/.test(lower)) signals.push('Pedido de apoio')
    if (/vou |me comprometo|focar na |fechei |enviar /.test(lower)) signals.push('Compromisso claro assumido')
    if (signals.length === 0) signals.push('Sem sinal específico')

    // Resumo enxuto
    const summary = joined.length > 140 ? joined.slice(0, 140) + '...' : joined

    // Extração simples de tarefa sugerida
    const taskTriggers = ['vou ', 'me comprometo', 'preciso enviar', 'preciso de apoio']
    if (taskTriggers.some((tr) => lower.includes(tr))) {
      const matchLine =
        rawLines.find((l) => taskTriggers.some((tr) => l.toLowerCase().includes(tr))) || rawLines[0]
      const taskTitle = matchLine
      state.tasks.unshift({
        id: 't-' + Date.now() + Math.random().toString(36).slice(2, 6),
        initiativeId: initId,
        title: taskTitle,
        owner: member?.name || name,
        origin: 'Fala na Reunião',
        due:
          matchLine.match(/\b\d{1,2}\/\d{1,2}(?:\/\d{4})?\b/)?.[0] ||
          (/amanhã/i.test(matchLine)
            ? new Date(Date.parse(date) + 86400000).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
            : 'A definir'),
        meetingId,
        status: 'Sugerida',
      })
      suggestedTasksAdded++
    }

    participants.push({ name, isNew, rawLines, summary, signals })
  })

  const meeting = {
    id: meetingId,
    transcript: text,
    initiativeId: initId,
    title,
    date,
    participants,
  }
  state.meetings.unshift(meeting)
  saveState()
  renderAll()
  renderLatestAnalysis(meeting, newPeopleAdded)

  showToast(
    `Análise concluída! ${suggestedTasksAdded} tarefa(s) sugerida(s) e ${newPeopleAdded} novo(s) integrante(s) pendente(s).`,
  )
})

function renderLatestAnalysis(meeting, newPeopleCount) {
  const container = document.getElementById('latestAnalysisContainer')
  const grid = document.getElementById('analysisParticipantsGrid')
  const alertEl = document.getElementById('analysisNewPeopleAlert')

  container.classList.remove('hidden')
  if (newPeopleCount > 0) {
    alertEl.textContent = `${newPeopleCount} novo(s) integrante(s) enviado(s) para aprovação no Quadro do Time!`
    alertEl.classList.remove('hidden')
  } else {
    alertEl.classList.add('hidden')
  }

  grid.innerHTML = meeting.participants
    .map(
      (p, idx) => `
        <div class="bg-white rounded-2xl p-5 border ${p.isNew ? 'border-amber-300' : 'border-slate-200/80'} shadow-sm space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h4 class="font-bold text-slate-900 flex items-center gap-2">
              <i class="fa-solid fa-user-circle text-indigo-500 text-lg"></i> ${escapeText(p.name)}
            </h4>
            ${p.isNew ? '<span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Novo na importação</span>' : '<span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">No Time</span>'}
          </div>
          <div>
            <p class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Resumo do que falou / comprometeu</p>
            <p class="text-sm text-slate-700">${escapeText(p.summary)}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Sinais de Clareza e Bloqueio</p>
            <div class="flex flex-wrap gap-1.5">
              ${p.signals
                .map((s) => {
                  const isWarn = /Dúvida|Impedimento|Pedido/.test(s)
                  return `<span class="text-xs font-medium px-2.5 py-1 rounded-full ${isWarn ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}">${escapeText(s)}</span>`
                })
                .join('')}
            </div>
          </div>
          <details class="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs">
            <summary class="font-semibold text-slate-600 cursor-pointer">Ver falas na íntegra (${p.rawLines.length})</summary>
            <div class="mt-2 space-y-1.5 text-slate-600 italic">
              ${p.rawLines.map((l) => `<p>“${escapeText(l)}”</p>`).join('')}
            </div>
          </details>
        </div>
      `,
    )
    .join('')
}

function renderMeetingsHistory() {
  const list = document.getElementById('meetingsHistoryList')
  const items = state.meetings.filter((m) => m.initiativeId === state.activeInitiativeId)
  if (items.length === 0) {
    list.innerHTML = `<p class="text-sm text-slate-400 bg-white p-6 rounded-2xl border border-dashed border-slate-300 text-center">Nenhuma reunião analisada ainda.</p>`
    return
  }
  list.innerHTML = items
    .map(
      (m) => `
        <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 class="font-bold text-slate-900 text-sm">${escapeText(m.title)}</h4>
            <p class="text-xs text-slate-500 mt-0.5"><i class="fa-regular fa-calendar mr-1"></i>${escapeText(m.date)} • ${m.participants.length} participante(s)</p>
          </div>
          <span class="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full self-start sm:self-auto"><button onclick="reviewMeeting('${m.id}')">Ver falas →</button></span>
        </div>
      `,
    )
    .join('')
}

// Aba 4: Tarefas & Compromissos
function renderTasks() {
  const initId = state.activeInitiativeId
  const allTasks = state.tasks.filter((t) => t.initiativeId === initId)

  // Atualiza filtro de responsáveis
  const owners = [...new Set(allTasks.map((t) => t.owner))]
  if (!owners.includes(currentTaskOwnerFilter)) currentTaskOwnerFilter = 'all'
  const ownerSel = document.getElementById('taskOwnerFilter')
  ownerSel.innerHTML =
    `<option value="all">Todos os responsáveis</option>` +
    owners
      .map(
        (o) =>
          `<option value="${escapeText(o)}" ${o === currentTaskOwnerFilter ? 'selected' : ''}>${escapeText(o)}</option>`,
      )
      .join('')

  let filtered = allTasks
  if (currentTaskStatusFilter !== 'all')
    filtered = filtered.filter((t) => t.status === currentTaskStatusFilter)
  if (currentTaskOwnerFilter !== 'all') filtered = filtered.filter((t) => t.owner === currentTaskOwnerFilter)

  const tbody = document.getElementById('tasksTableBody')
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-sm text-slate-400">Nenhuma tarefa encontrada para os filtros selecionados.</td></tr>`
    return
  }

  tbody.innerHTML = filtered
    .map((t) => {
      const statusStyle =
        t.status === 'Concluída'
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : t.status === 'Atrasada'
            ? 'bg-rose-50 text-rose-700 border-rose-200'
            : t.status === 'Sugerida'
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
              : 'bg-amber-50 text-amber-700 border-amber-200'
      return `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="py-3.5 px-5 font-medium text-slate-900">${escapeText(t.title)}</td>
            <td class="py-3.5 px-4 text-slate-600">${escapeText(t.owner)}</td>
            <td class="py-3.5 px-4"><span class="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">${escapeText(t.origin)}</span></td>
            <td class="py-3.5 px-4 text-slate-600">${escapeText(t.due)}</td>
            <td class="py-3.5 px-4"><span class="text-xs font-semibold px-2.5 py-1 rounded-full border ${statusStyle}">${t.status}</span></td>
            <td class="py-3.5 px-5 text-right space-x-1 whitespace-nowrap">
              ${t.status === 'Sugerida' ? `<button onclick="setTaskStatus('${t.id}','Em andamento')" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">Aprovar</button>` : ''}
              <button class="text-indigo-600 text-xs" onclick="editTask('${t.id}')">Editar</button>
              ${t.status === 'Em andamento' ? `<button class="text-rose-600 text-xs" onclick="setTaskStatus('${t.id}','Atrasada')">Atrasada</button>` : ''}
              ${!['Sugerida', 'Concluída'].includes(t.status) ? `<button onclick="setTaskStatus('${t.id}','Concluída')" class="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50" title="Concluir"><i class="fa-solid fa-check"></i></button>` : ''}
              <button onclick="deleteTask('${t.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Excluir"><i class="fa-solid fa-trash-can"></i></button>
            </td>
          </tr>
        `
    })
    .join('')
}

function setTaskStatus(id, status) {
  const t = state.tasks.find((x) => x.id === id)
  if (t) {
    t.status = status
    saveState()
    renderAll()
    showToast(`Tarefa atualizada para "${status}".`)
  }
}

function deleteTask(id) {
  state.tasks = state.tasks.filter((x) => x.id !== id)
  saveState()
  renderAll()
  showToast('Tarefa removida.', 'info')
}

// Aba 5: Feedback & PDI
function renderFeedbackSelect() {
  const active = state.members.filter(
    (m) => m.initiativeId === state.activeInitiativeId && m.status === 'active',
  )
  const sel = document.getElementById('feedbackMemberSelect')
  sel.innerHTML = active
    .map((m) => `<option value="${m.id}">${escapeText(m.name)} — ${escapeText(m.role)}</option>`)
    .join('')
}

function generateFeedbackReport() {
  const memberId = document.getElementById('feedbackMemberSelect').value
  const member = state.members.find((m) => m.id === memberId)
  if (!member) return showToast('Adicione um membro ativo primeiro.', 'warning')
  if (!member) return

  const initId = state.activeInitiativeId
  const tasks = state.tasks.filter(
    (t) => t.initiativeId === initId && t.owner === member.name && t.status !== 'Sugerida',
  )
  const done = tasks.filter((t) => t.status === 'Concluída').length
  const late = tasks.filter((t) => t.status === 'Atrasada').length

  // Busca falas nas reuniões
  const speeches = []
  const signals = []
  state.meetings
    .filter((m) => m.initiativeId === initId)
    .forEach((mtg) => {
      const p = mtg.participants.find((x) => x.name.toLowerCase() === member.name.toLowerCase())
      if (p) {
        speeches.push(p.summary)
        p.signals.forEach((s) => {
          if (!signals.includes(s)) signals.push(s)
        })
      }
    })

  document.getElementById('feedbackResultContainer').classList.remove('hidden')

  document.getElementById('feedbackSourcesGrid').innerHTML = `
        <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm">
          <p class="text-[11px] font-bold text-indigo-600 uppercase tracking-wider mb-1">(a) Papel Esperado</p>
          <p class="font-bold text-slate-900 text-sm">${escapeText(member.role)}</p>
          <p class="text-xs text-slate-500 mt-1">${escapeText(member.responsibilities || 'Sem descrição cadastrada.')}</p>
        </div>
        <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm">
          <p class="text-[11px] font-bold text-indigo-600 uppercase tracking-wider mb-1">(b) Sinais nas Reuniões</p>
          <p class="font-bold text-slate-900 text-sm">${speeches.length} participação(ões)</p>
          <p class="text-xs text-slate-500 mt-1">${escapeText(signals.length ? signals.join(' • ') : 'Sem sinais registrados ainda.')}</p>
        </div>
        <div class="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm">
          <p class="text-[11px] font-bold text-indigo-600 uppercase tracking-wider mb-1">(c) Entrega de Tarefas</p>
          <p class="font-bold text-slate-900 text-sm">${done} concluída(s) • ${late} atrasada(s)</p>
          <p class="text-xs text-slate-500 mt-1">Total de ${tasks.length} compromisso(s) vinculado(s).</p>
        </div>
      `

  document.getElementById('fbStrengths').innerHTML = `
        <li class="flex items-start gap-2"><i class="fa-solid fa-check text-emerald-500 mt-1"></i><span>Papel em avaliação — <b>${escapeText(member.role)}</b>.</span></li>
        <li class="flex items-start gap-2"><i class="fa-solid fa-check text-emerald-500 mt-1"></i><span>${done > 0 ? `Entregou ${done} tarefa(s) vinculada(s) ao objetivo do ciclo.` : 'Ainda sem entregas concluídas registradas.'}</span></li>
      `

  document.getElementById('fbAttention').innerHTML = `
        <li class="flex items-start gap-2"><i class="fa-solid fa-exclamation text-amber-500 mt-1"></i><span>${late > 0 ? `Possui ${late} tarefa(s) atrasada(s) que pedem repriorização.` : 'Manter acompanhamento de prazos para evitar gargalos na reta final.'}</span></li>
        <li class="flex items-start gap-2"><i class="fa-solid fa-exclamation text-amber-500 mt-1"></i><span>${signals.some((s) => /Dúvida|Impedimento|Pedido/.test(s)) ? 'Reportou bloqueios/dúvidas nas reuniões que precisam de suporte rápido do líder.' : 'Estimular pedidos de ajuda mais cedo quando houver riscos.'}</span></li>
      `

  document.getElementById('fbScript').innerHTML = `
        <p><b>1. Abertura:</b> “${escapeText(member.name)}, obrigado pelo empenho neste ciclo. Quero revisar juntos nossos avanços e entender onde posso te destravar.”</p>
        <p><b>2. Fatos observados:</b> “No seu papel de ${escapeText(member.role)}, você concluiu ${done} tarefa(s) ${late > 0 ? `e temos ${late} ponto(s) em atraso` : 'sem atrasos críticos'}. Nas reuniões, notei ${escapeText(signals[0] ? signals[0].toLowerCase() : 'nenhum sinal registrado')}.”</p>
        <p><b>3. Escuta ativa:</b> “O que hoje está te tomando mais tempo ou gerando dúvida que eu deveria ajudar a resolver?”</p>
      `

  document.getElementById('fbPdi').innerHTML = `
        <li class="flex items-start gap-2"><i class="fa-solid fa-arrow-right text-indigo-500 mt-1"></i><span>Definir um critério semanal de priorização para reduzir pendências acumuladas.</span></li>
        <li class="flex items-start gap-2"><i class="fa-solid fa-arrow-right text-indigo-500 mt-1"></i><span>Realizar check-in rápido de 10 minutos quando surgir impedimento externo.</span></li>
        <li class="flex items-start gap-2"><i class="fa-solid fa-arrow-right text-indigo-500 mt-1"></i><span>Documentar lições aprendidas no fim do ciclo para escalar boas práticas no time.</span></li>
      `

  // Reseta checklist
  document.querySelectorAll('.fb-check').forEach((c) => (c.checked = false))
  updateValidationStatus()
  showToast(`Roteiro preparado para ${escapeText(member.name)}!`)
}

function updateValidationStatus() {
  const checks = [...document.querySelectorAll('.fb-check')]
  const allDone = checks.length > 0 && checks.every((c) => c.checked)
  const badge = document.getElementById('fbValidationStatus')
  byId('record').disabled = !allDone
  if (allDone) {
    badge.textContent = 'Validado pelo Líder ✓'
    badge.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500 text-white self-start'
  } else {
    badge.textContent = 'Pendente de validação'
    badge.className = 'text-xs font-bold px-2.5 py-1 rounded-full bg-amber-200 text-amber-900 self-start'
  }
}

// Event Listeners
document
  .querySelectorAll('.nav-btn')
  .forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)))
document.getElementById('mobileMenuBtn').addEventListener('click', () => {
  document.getElementById('sidebar').classList.remove('-translate-x-full')
  document.getElementById('sidebarOverlay').classList.remove('hidden')
})
document.getElementById('closeSidebarBtn').addEventListener('click', () => {
  document.getElementById('sidebar').classList.add('-translate-x-full')
  document.getElementById('sidebarOverlay').classList.add('hidden')
})
document.getElementById('sidebarOverlay').addEventListener('click', () => {
  document.getElementById('sidebar').classList.add('-translate-x-full')
  document.getElementById('sidebarOverlay').classList.add('hidden')
})

document.getElementById('initiativeSwitcher').addEventListener('change', (e) => {
  currentTaskOwnerFilter = 'all'
  byId('meetingTranscriptInput').value = ''
  byId('meetingTitleInput').value = ''
  state.activeInitiativeId = e.target.value
  saveState()
  renderAll()
  showToast('Iniciativa alterada!', 'info')
})

byId('createFirst').onclick = () => byId('newInitiativeBtn').click()
// Modais Iniciativa
document.getElementById('newInitiativeBtn').addEventListener('click', () => {
  document.getElementById('initiativeModalTitle').textContent = 'Nova Iniciativa'
  document.getElementById('initiativeForm').reset()
  document.getElementById('initFormMode').value = 'new'
  openModal('initiativeModal')
})
document.getElementById('editInitiativeBtn').addEventListener('click', () => {
  const init = getActiveInitiative()
  document.getElementById('initFormMode').value = 'edit'
  document.getElementById('initiativeModalTitle').textContent = 'Editar Iniciativa'
  document.getElementById('initNameInput').value = init.name
  document.getElementById('initTypeInput').value = init.type
  document.getElementById('initPeriodInput').value = init.period
  document.getElementById('initDescInput').value = init.description
  document.getElementById('initObjInput').value = init.objective
  openModal('initiativeModal')
})
document.getElementById('initiativeForm').addEventListener('submit', (e) => {
  e.preventDefault()
  const mode = document.getElementById('initFormMode').value
  if (mode === 'edit') {
    const init = getActiveInitiative()
    init.name = document.getElementById('initNameInput').value
    init.type = document.getElementById('initTypeInput').value
    init.period = document.getElementById('initPeriodInput').value
    init.description = document.getElementById('initDescInput').value
    init.objective = document.getElementById('initObjInput').value
  } else {
    const newInit = {
      id: 'init-' + Date.now(),
      name: document.getElementById('initNameInput').value,
      type: document.getElementById('initTypeInput').value,
      period: document.getElementById('initPeriodInput').value,
      description: document.getElementById('initDescInput').value,
      objective: document.getElementById('initObjInput').value,
      kpis: [],
    }
    state.initiatives.push(newInit)
    currentTaskOwnerFilter = 'all'
    byId('meetingTranscriptInput').value = ''
    byId('meetingTitleInput').value = ''
    state.activeInitiativeId = newInit.id
  }
  saveState()
  closeModal('initiativeModal')
  renderAll()
  showToast('Iniciativa salva!')
})

// Modal KPI
document.getElementById('addKpiBtn').addEventListener('click', () => openModal('kpiModal'))
document.getElementById('kpiForm').addEventListener('submit', (e) => {
  e.preventDefault()
  const init = getActiveInitiative()
  init.kpis.push({
    id: 'kpi-' + Date.now(),
    label: document.getElementById('kpiLabelInput').value,
    target: document.getElementById('kpiTargetInput').value,
    pct: Math.min(100, Math.max(0, parseInt(document.getElementById('kpiPctInput').value, 10) || 0)),
  })
  saveState()
  closeModal('kpiModal')
  renderAll()
  e.target.reset()
  showToast('KPI adicionado!')
})

// Modal Membro
document.getElementById('openNewMemberModalBtn').addEventListener('click', () => openModal('memberModal'))
document.getElementById('memberForm').addEventListener('submit', (e) => {
  e.preventDefault()
  const name = byId('memberNameInput').value.trim().toLowerCase()
  if (
    !name ||
    state.members.some((m) => m.initiativeId === state.activeInitiativeId && m.name.toLowerCase() === name)
  )
    return showToast('Confira o nome e os integrantes já cadastrados ou pendentes.', 'warning')
  e.preventDefault()
  state.members.push({
    id: 'm-' + Date.now(),
    name: document.getElementById('memberNameInput').value.trim(),
    role: document.getElementById('memberRoleInput').value.trim(),
    responsibilities: document.getElementById('memberRespInput').value.trim(),
    status: 'active',
    initiativeId: state.activeInitiativeId,
  })
  saveState()
  closeModal('memberModal')
  renderAll()
  e.target.reset()
  showToast('Membro adicionado ao time!')
})

// Modal Tarefa
document.getElementById('openNewTaskModalBtn').addEventListener('click', () => {
  const active = state.members.filter(
    (m) => m.initiativeId === state.activeInitiativeId && m.status === 'active',
  )
  document.getElementById('taskOwnerInput').innerHTML =
    active.map((m) => `<option value="${escapeText(m.name)}">${escapeText(m.name)}</option>`).join('') ||
    `<option value="Líder">Líder</option>`
  openModal('taskModal')
})
document.getElementById('taskForm').addEventListener('submit', (e) => {
  e.preventDefault()
  state.tasks.unshift({
    id: 't-' + Date.now(),
    initiativeId: state.activeInitiativeId,
    title: document.getElementById('taskTitleInput').value.trim(),
    owner: document.getElementById('taskOwnerInput').value,
    origin: 'Cadastro Manual',
    due: document.getElementById('taskDueInput').value.trim(),
    status: 'Em andamento',
  })
  saveState()
  closeModal('taskModal')
  renderAll()
  e.target.reset()
  showToast('Tarefa criada!')
})

// Filtros Tarefas
document.querySelectorAll('.filter-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    currentTaskStatusFilter = chip.dataset.status
    document
      .querySelectorAll('.filter-chip')
      .forEach(
        (c) =>
          (c.className =
            'filter-chip px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200'),
      )
    chip.className = 'filter-chip px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white'
    renderTasks()
  })
})
document.getElementById('taskOwnerFilter').addEventListener('change', (e) => {
  currentTaskOwnerFilter = e.target.value
  renderTasks()
})

// Feedback
document.getElementById('generateFeedbackBtn').addEventListener('click', generateFeedbackReport)
document.querySelectorAll('.fb-check').forEach((c) => c.addEventListener('change', updateValidationStatus))

// Guia de conexão. O token fica no servidor e nunca entra nos trechos copiáveis.
const localMcp = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const mcpUrl = new URL('/mcp', location.origin).href
byId('mcpEnvironment').textContent = localMcp ? 'Nesta máquina' : 'Servidor remoto'
byId('mcpUrl').textContent = mcpUrl
byId('mcpCommand').textContent =
  'codex mcp add lideria --url "' + mcpUrl + '" --bearer-token-env-var MCP_TOKEN'
byId('mcpNetwork').textContent = localMcp
  ? 'Este endereço funciona em clientes executados nesta máquina. Para conectar de outro dispositivo, abra o LíderIA pelo domínio HTTPS e copie o endereço de lá.'
  : 'O cliente precisa alcançar este domínio e estar na rede autorizada pelo Traefik. Um assistente na nuvem precisa de uma rota própria de acesso.'
if (!localMcp && location.protocol !== 'https:') {
  byId('mcpNetwork').textContent = 'Abra o LíderIA por HTTPS antes de configurar um cliente remoto.'
  byId('mcpCommand').textContent = 'HTTPS necessário'
  document.querySelectorAll('[data-copy]').forEach((b) => (b.disabled = true))
}
document.querySelectorAll('[data-copy]').forEach((button) => {
  button.onclick = async () => {
    const target = byId(button.dataset.copy)
    try {
      await navigator.clipboard.writeText(target.textContent)
      showToast('Copiado!')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(target)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      showToast('Texto selecionado. Use a opção Copiar do dispositivo.', 'info')
    }
  }
})
byId('checkMcp').onclick = async () => {
  const result = byId('mcpResult')
  const button = byId('checkMcp')
  button.disabled = true
  result.className = 'text-sm font-medium text-slate-600'
  result.textContent = 'Autenticando e consultando o servidor…'
  try {
    const response = await fetch('/api/mcp/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(18000),
    })
    if (!response.ok) throw Error()
    const { tools, count } = await response.json()
    result.className = 'text-sm font-medium text-emerald-700'
    result.textContent =
      (byId('publicGuide').hidden ? 'Servidor autenticado. ' : 'Servidor sem autenticação. ') +
      'Ferramentas: ' +
      tools.length +
      ' · Iniciativas: ' +
      count +
      '.'
  } catch {
    result.className = 'text-sm font-medium text-rose-700'
    result.textContent =
      'Falha no teste interno. Confira a sessão, os logs da aplicação e a conexão com o Supabase.'
  } finally {
    button.disabled = false
  }
}

// Inicialização
document.getElementById('meetingDateInput').value = new Date().toISOString().split('T')[0]
start()
function planDetails(item) {
  if (!item) return ''
  const labels = {
    name: 'Nome',
    type: 'Tipo',
    period: 'Período',
    description: 'Descrição',
    objective: 'Objetivo',
    label: 'Indicador',
    target: 'Meta',
    pct: 'Percentual',
    role: 'Papel',
    responsibilities: 'Responsabilidades',
    status: 'Status',
    title: 'Título',
    date: 'Data',
    transcript: 'Transcrição',
    owner: 'Responsável',
    due: 'Prazo',
    report: 'Roteiro',
    memberId: 'Integrante',
    meetingId: 'Reunião',
    origin: 'Origem',
    participants: 'Participantes',
    kpis: 'Indicadores',
  }
  return Object.entries(item)
    .filter(([k, v]) => labels[k] && v !== '' && (!Array.isArray(v) || v.length))
    .map(([k, v]) => {
      const value =
        k === 'memberId'
          ? state.members.find((m) => m.id === v)?.name || v
          : Array.isArray(v)
            ? v.map((x) => x.name || x.label).join(', ')
            : v
      return `<div class="text-sm whitespace-pre-wrap break-words"><b>${labels[k]}</b> · ${escapeText(value)}</div>`
    })
    .join('')
}
async function loadPlans() {
  const list = byId('planList')
  try {
    const r = await fetch('/api/plans')
    if (!r.ok) throw Error()
    const { plans, logins } = await r.json()
    byId('planCount').textContent = plans.length || ''
    byId('guestList').textContent = 'Logins de consulta ativos · ' + (logins.join(', ') || 'nenhum')
    list.innerHTML =
      plans
        .map((p) => {
          const details = p.access
            ? `<p>Acesso de consulta · ${escapeText(p.access.acao)} · <b>${escapeText(p.access.login)}</b></p>`
            : p.changes
                .map(
                  (c, i) => `
      <div class="border-t pt-3 space-y-2">
        <p class="font-semibold text-sm">${i + 1}. ${escapeText(c.acao)} · ${escapeText(c.entidade)} · ${escapeText(c.iniciativa || '')}</p>
        ${c.antes ? '<div class="bg-rose-50 rounded-xl p-3">Anterior' + planDetails(c.antes) + '</div>' : ''}
        ${c.depois ? '<div class="bg-emerald-50 rounded-xl p-3">Proposto' + planDetails(c.depois) + '</div>' : ''}
        ${c.tarefasReatribuidas?.length ? 'Tarefas que mudam de nome de responsável · ' + escapeText(c.tarefasReatribuidas.join(', ')) : ''}
      </div>`,
                )
                .join('')
          return `<article class="bg-white rounded-2xl border p-5 space-y-4 break-words">
        <h3 class="font-bold text-lg">${escapeText(p.titulo)}</h3>
        <p class="text-xs text-slate-500">Expira às ${new Date(p.until).toLocaleTimeString('pt-BR')} · ${p.id}</p>
        ${details}
        <button data-plan="${p.id}" data-approve="true" class="px-4 py-2 text-sm rounded-xl bg-indigo-600 text-white">Aprovar e executar</button>
        <button data-plan="${p.id}" data-approve="false" class="px-4 py-2 text-sm rounded-xl text-rose-700 bg-rose-50">Recusar</button>
      </article>`
        })
        .join('') ||
      '<p class="bg-white border rounded-xl p-5">Nenhum plano pendente. Peça à IA para usar a ferramenta propor_plano e clique em Atualizar.</p>'
  } catch {
    list.textContent = 'Não foi possível consultar as propostas. Tente atualizar.'
  }
}
byId('planList').onclick = async (e) => {
  const b = e.target.closest('[data-plan]')
  if (!b) return
  const approve = b.dataset.approve === 'true'
  if (approve && !confirm('Conferiu os dados e autoriza todas as operações deste plano?')) return
  b.disabled = true
  try {
    const r = await fetch('/api/plans/' + b.dataset.plan, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approve }),
    })
    if (!r.ok)
      throw Error(
        r.status === 409
          ? 'Plano vencido ou incompatível com os dados atuais. Recuse e peça uma nova proposta.'
          : 'Não foi possível concluir. Confira o estado antes de repetir.',
      )
    const result = await r.json()
    if (result.password)
      prompt(
        'Senha temporária de consulta. Copie agora e entregue diretamente ao convidado.',
        result.password,
      )
    if (approve) {
      location.reload()
      return
    }
    await loadPlans()
  } catch (error) {
    alert(error.message)
    b.disabled = false
  }
}
