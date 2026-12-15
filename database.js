// Adaptador entre a API da V1 e as relações do Postgres.
export function rows(s) {
  const names = new Map()
  function person(nome) {
    if (!names.has(nome)) names.set(nome, { id: nome, nome })
    return nome
  }
  const d = { ativa: s.activeInitiativeId }
  d.iniciativas = s.initiatives.map((i, pos) => ({
    id: i.id,
    nome: i.name,
    tipo: i.type,
    periodo: i.period,
    descricao: i.description,
    objetivo: i.objective,
    pos,
  }))
  d.indicadores = s.initiatives.flatMap((i) =>
    i.kpis.map((k, pos) => ({
      id: k.id,
      iniciativa: i.id,
      nome: k.label,
      meta: k.target,
      percentual: k.pct,
      pos,
    })),
  )
  d.vinculos = s.members.map((m, pos) => ({
    id: m.id,
    iniciativa: m.initiativeId,
    pessoa: person(m.name),
    papel: m.role,
    responsabilidades: m.responsibilities,
    status: m.status,
    pos,
  }))
  d.reunioes = s.meetings.map((m, pos) => ({
    id: m.id,
    iniciativa: m.initiativeId,
    titulo: m.title,
    data: m.date,
    transcricao: m.transcript,
    pos,
  }))
  d.falas = s.meetings.flatMap((m) =>
    m.participants.map((p, pos) => ({
      reuniao: m.id,
      pessoa: person(p.name),
      novo: p.isNew,
      trechos: p.rawLines,
      resumo: p.summary,
      sinais: p.signals,
      pos,
    })),
  )
  d.tarefas = s.tasks.map((t, pos) => ({
    id: t.id,
    iniciativa: t.initiativeId,
    reuniao: t.meetingId,
    pessoa: person(t.owner),
    titulo: t.title,
    origem: t.origin,
    prazo: t.due,
    status: t.status,
    pos,
  }))
  const ids = new Set(s.members.map((m) => m.id))
  d.feedbacks = s.feedback.map((f, pos) => ({
    iniciativa: f.initiativeId,
    membro: f.memberId,
    vinculo: ids.has(f.memberId) ? f.memberId : null,
    data: f.date,
    roteiro: f.report,
    pos,
  }))
  d.pessoas = [...names.values()]
  return d
}

export function stateFrom(d) {
  const names = new Map(d.pessoas.map((p) => [p.id, p.nome]))
  return {
    activeInitiativeId: d.ativa,
    initiatives: d.iniciativas.map((i) => ({
      id: i.id,
      name: i.nome,
      type: i.tipo,
      period: i.periodo,
      description: i.descricao,
      objective: i.objetivo,
      kpis: d.indicadores
        .filter((k) => k.iniciativa === i.id)
        .map((k) => ({ id: k.id, label: k.nome, target: k.meta, pct: k.percentual })),
    })),
    members: d.vinculos.map((m) => ({
      id: m.id,
      initiativeId: m.iniciativa,
      name: names.get(m.pessoa),
      role: m.papel,
      responsibilities: m.responsabilidades,
      status: m.status,
    })),
    meetings: d.reunioes.map((m) => ({
      id: m.id,
      initiativeId: m.iniciativa,
      title: m.titulo,
      date: m.data,
      ...(m.transcricao != null ? { transcript: m.transcricao } : {}),
      participants: d.falas
        .filter((p) => p.reuniao === m.id)
        .map((p) => ({
          name: names.get(p.pessoa),
          isNew: p.novo,
          rawLines: p.trechos,
          summary: p.resumo,
          signals: p.sinais,
        })),
    })),
    tasks: d.tarefas.map((t) => ({
      id: t.id,
      initiativeId: t.iniciativa,
      title: t.titulo,
      owner: names.get(t.pessoa),
      origin: t.origem,
      due: t.prazo,
      status: t.status,
      ...(t.reuniao ? { meetingId: t.reuniao } : {}),
    })),
    feedback: d.feedbacks.map((f) => ({
      initiativeId: f.iniciativa,
      memberId: f.membro,
      date: f.data,
      report: f.roteiro,
    })),
  }
}

export async function rpc(name, args = {}) {
  const r = await fetch(process.env.SUPABASE_URL + '/rest/v1/rpc/lideria_' + name, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    redirect: 'error',
    headers: { apikey: process.env.SUPABASE_SECRET_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw Object.assign(Error('Postgres ' + name + ' ' + r.status + ' ' + (err.code || '')), {
      status: r.status === 409 ? 409 : 503,
    })
  }
  return r.json()
}
