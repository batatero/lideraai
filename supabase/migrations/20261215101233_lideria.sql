begin;
create table public.lideria_controle (
  id boolean primary key default true check (id),
  revision bigint not null check (revision >= 0),
  ativa text
);
insert into public.lideria_controle(revision) values (0);

create table public.lideria_iniciativas (
  id text primary key, nome text not null, tipo text not null, periodo text not null,
  descricao text not null, objetivo text not null, pos integer not null
);
create table public.lideria_pessoas (
  id text primary key, nome text not null
);
create table public.lideria_indicadores (
  id text primary key, iniciativa text not null references public.lideria_iniciativas,
  nome text not null, meta text not null, percentual integer not null check (percentual between 0 and 100), pos integer not null
);
create table public.lideria_vinculos (
  id text primary key, iniciativa text not null references public.lideria_iniciativas,
  pessoa text not null references public.lideria_pessoas, papel text not null,
  responsabilidades text not null, status text not null check (status in ('active','pending')), pos integer not null,
  unique (iniciativa,pessoa)
);
create table public.lideria_reunioes (
  id text primary key, iniciativa text not null references public.lideria_iniciativas,
  titulo text not null, data date not null, transcricao text, pos integer not null
);
create table public.lideria_falas (
  reuniao text references public.lideria_reunioes, pos integer, pessoa text not null references public.lideria_pessoas,
  novo boolean not null, trechos text[] not null, resumo text not null, sinais text[] not null,
  primary key (reuniao,pos)
);
create table public.lideria_tarefas (
  id text primary key, iniciativa text not null references public.lideria_iniciativas,
  reuniao text references public.lideria_reunioes, pessoa text not null references public.lideria_pessoas,
  titulo text not null, origem text not null, prazo text not null, status text not null
  check (status in ('Sugerida','Em andamento','Concluída','Atrasada')), pos integer not null
);
create table public.lideria_feedbacks (
  pos integer primary key, iniciativa text not null references public.lideria_iniciativas,
  membro text not null, vinculo text references public.lideria_vinculos, data text not null, roteiro text not null
);
create index on public.lideria_indicadores(iniciativa);
create index on public.lideria_vinculos(pessoa);
create index on public.lideria_reunioes(iniciativa);
create index on public.lideria_falas(pessoa);
create index on public.lideria_tarefas(iniciativa);
create index on public.lideria_tarefas(reuniao);
create index on public.lideria_tarefas(pessoa);
create index on public.lideria_feedbacks(iniciativa);
create index on public.lideria_feedbacks(vinculo);

-- Apenas a API do servidor pode acessar o conjunto compartilhado.
alter table public.lideria_controle enable row level security;
revoke all on public.lideria_controle from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_controle to service_role;
alter table public.lideria_iniciativas enable row level security;
revoke all on public.lideria_iniciativas from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_iniciativas to service_role;
alter table public.lideria_pessoas enable row level security;
revoke all on public.lideria_pessoas from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_pessoas to service_role;
alter table public.lideria_indicadores enable row level security;
revoke all on public.lideria_indicadores from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_indicadores to service_role;
alter table public.lideria_vinculos enable row level security;
revoke all on public.lideria_vinculos from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_vinculos to service_role;
alter table public.lideria_reunioes enable row level security;
revoke all on public.lideria_reunioes from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_reunioes to service_role;
alter table public.lideria_falas enable row level security;
revoke all on public.lideria_falas from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_falas to service_role;
alter table public.lideria_tarefas enable row level security;
revoke all on public.lideria_tarefas from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_tarefas to service_role;
alter table public.lideria_feedbacks enable row level security;
revoke all on public.lideria_feedbacks from public, anon, authenticated;
grant select, insert, update, delete on public.lideria_feedbacks to service_role;

create function public.lideria_ler() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('revision',revision,'ativa',ativa,
    'iniciativas',coalesce((select jsonb_agg(t order by t.pos) from public.lideria_iniciativas t),'[]'::jsonb),
    'pessoas',coalesce((select jsonb_agg(t) from public.lideria_pessoas t),'[]'::jsonb),
    'indicadores',coalesce((select jsonb_agg(t order by t.pos) from public.lideria_indicadores t),'[]'::jsonb),
    'vinculos',coalesce((select jsonb_agg(t order by t.pos) from public.lideria_vinculos t),'[]'::jsonb),
    'reunioes',coalesce((select jsonb_agg(t order by t.pos) from public.lideria_reunioes t),'[]'::jsonb),
    'falas',coalesce((select jsonb_agg(t order by t.pos) from public.lideria_falas t),'[]'::jsonb),
    'tarefas',coalesce((select jsonb_agg(t order by t.pos) from public.lideria_tarefas t),'[]'::jsonb),
    'feedbacks',coalesce((select jsonb_agg(t order by t.pos) from public.lideria_feedbacks t),'[]'::jsonb)
  ) from public.lideria_controle where id
$$;

-- Substituição transacional do conjunto da V1, com controle de concorrência.
create function public.lideria_salvar(esperada bigint, dados jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare nova bigint;
begin
  update public.lideria_controle set revision=revision+1,ativa=dados->>'ativa'
  where id and revision=esperada returning revision into nova;
  if not found then raise sqlstate 'PT409' using message='Revisão desatualizada'; end if;
  delete from public.lideria_feedbacks where true;
  delete from public.lideria_tarefas where true;
  delete from public.lideria_falas where true;
  delete from public.lideria_reunioes where true;
  delete from public.lideria_vinculos where true;
  delete from public.lideria_indicadores where true;
  delete from public.lideria_pessoas where true;
  delete from public.lideria_iniciativas where true;
  insert into public.lideria_iniciativas select * from jsonb_populate_recordset(null::public.lideria_iniciativas,dados->'iniciativas');
  insert into public.lideria_pessoas select * from jsonb_populate_recordset(null::public.lideria_pessoas,dados->'pessoas');
  insert into public.lideria_indicadores select * from jsonb_populate_recordset(null::public.lideria_indicadores,dados->'indicadores');
  insert into public.lideria_vinculos select * from jsonb_populate_recordset(null::public.lideria_vinculos,dados->'vinculos');
  insert into public.lideria_reunioes select * from jsonb_populate_recordset(null::public.lideria_reunioes,dados->'reunioes');
  insert into public.lideria_falas select * from jsonb_populate_recordset(null::public.lideria_falas,dados->'falas');
  insert into public.lideria_tarefas select * from jsonb_populate_recordset(null::public.lideria_tarefas,dados->'tarefas');
  insert into public.lideria_feedbacks select * from jsonb_populate_recordset(null::public.lideria_feedbacks,dados->'feedbacks');
  if not exists (select from public.lideria_iniciativas where id=dados->>'ativa') then
    raise exception 'Iniciativa inválida';
  end if;
  return nova;
end $$;
revoke all on function public.lideria_ler(), public.lideria_salvar(bigint,jsonb) from public, anon, authenticated;
grant execute on function public.lideria_ler(), public.lideria_salvar(bigint,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
