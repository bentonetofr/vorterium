-- ============================================================
-- Vorterium — Wiki do mundo (por campanha)
-- Migration: 20240251000000_campaign_wiki.sql
-- Aplicar após: 20240250000000_remove_generic_system.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
--
-- Três tabelas (mais o bucket wiki-covers, pras capas):
--   campaign_wiki_entries  as entradas (personagem, local, facção…). O mestre
--                          escreve; jogador só lê o que estiver "visível".
--   campaign_wiki_secrets  o texto secreto de cada entrada. Tabela à parte
--                          de propósito: o jogador não consegue ler nem pela
--                          API (a segurança é do banco, não da tela).
--   campaign_wiki_links    conexões entre entradas ("aliado de", "pai de"…).
--                          O jogador só vê a conexão se as DUAS pontas estão
--                          visíveis pra ele.
-- ============================================================

-- ── 1. Entradas ───────────────────────────────────────────
create table if not exists public.campaign_wiki_entries (
  id           uuid primary key default gen_random_uuid(),
  campaign_id  uuid not null references public.campaigns(id) on delete cascade,
  kind         text not null default 'personagem',
  title        text not null,
  summary      text not null default '',
  body         text not null default '',
  cover_url    text,
  tags         text[] not null default '{}',
  facts        jsonb not null default '[]'::jsonb,
  published    boolean not null default false,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint campaign_wiki_entries_kind_valid check (kind in (
    'personagem', 'local', 'organizacao', 'evento', 'item',
    'criatura', 'divindade', 'povo', 'conceito', 'sessao'
  )),
  constraint campaign_wiki_entries_title_len   check (char_length(btrim(title)) between 1 and 120),
  constraint campaign_wiki_entries_summary_len check (char_length(summary) <= 280),
  constraint campaign_wiki_entries_body_len    check (char_length(body) <= 60000),
  constraint campaign_wiki_entries_tags_len    check (coalesce(array_length(tags, 1), 0) <= 30),
  constraint campaign_wiki_entries_facts_array check (jsonb_typeof(facts) = 'array' and jsonb_array_length(facts) <= 30)
);

create index if not exists campaign_wiki_entries_campaign_idx
  on public.campaign_wiki_entries (campaign_id, updated_at desc);

drop trigger if exists campaign_wiki_entries_updated on public.campaign_wiki_entries;
create trigger campaign_wiki_entries_updated
  before update on public.campaign_wiki_entries
  for each row execute function public.set_updated_at();

-- Quem criou fica sempre sendo quem estava logado; a campanha nunca muda.
create or replace function public.campaign_wiki_entries_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  else
    new.campaign_id := old.campaign_id;
    new.created_by  := old.created_by;
    new.created_at  := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists campaign_wiki_entries_guard on public.campaign_wiki_entries;
create trigger campaign_wiki_entries_guard
  before insert or update on public.campaign_wiki_entries
  for each row execute function public.campaign_wiki_entries_guard();

-- Limite de entradas por campanha.
create or replace function public.campaign_wiki_entries_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.campaign_wiki_entries where campaign_id = new.campaign_id) > 2000 then
    raise exception 'A Wiki chegou ao limite de 2000 entradas.' using errcode = '54000';
  end if;
  return new;
end;
$$;

drop trigger if exists campaign_wiki_entries_limit on public.campaign_wiki_entries;
create trigger campaign_wiki_entries_limit
  after insert on public.campaign_wiki_entries
  for each row execute function public.campaign_wiki_entries_limit();

alter table public.campaign_wiki_entries enable row level security;

drop policy if exists "wiki: mestre ve tudo, jogador ve o visivel" on public.campaign_wiki_entries;
create policy "wiki: mestre ve tudo, jogador ve o visivel"
  on public.campaign_wiki_entries for select
  to authenticated
  using (
    public.is_campaign_master(campaign_id, auth.uid())
    or (published and public.is_campaign_member(campaign_id, auth.uid()))
  );

drop policy if exists "wiki: mestre cria" on public.campaign_wiki_entries;
create policy "wiki: mestre cria"
  on public.campaign_wiki_entries for insert
  to authenticated
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "wiki: mestre edita" on public.campaign_wiki_entries;
create policy "wiki: mestre edita"
  on public.campaign_wiki_entries for update
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "wiki: mestre apaga" on public.campaign_wiki_entries;
create policy "wiki: mestre apaga"
  on public.campaign_wiki_entries for delete
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));


-- ── 2. Segredos (só o mestre lê e escreve) ────────────────
create table if not exists public.campaign_wiki_secrets (
  entry_id     uuid primary key references public.campaign_wiki_entries(id) on delete cascade,
  campaign_id  uuid not null references public.campaigns(id) on delete cascade,
  body         text not null default '',
  updated_at   timestamptz not null default now(),
  constraint campaign_wiki_secrets_body_len check (char_length(body) <= 60000)
);

create index if not exists campaign_wiki_secrets_campaign_idx
  on public.campaign_wiki_secrets (campaign_id);

drop trigger if exists campaign_wiki_secrets_updated on public.campaign_wiki_secrets;
create trigger campaign_wiki_secrets_updated
  before update on public.campaign_wiki_secrets
  for each row execute function public.set_updated_at();

-- O segredo sempre herda a campanha da entrada (ninguém escolhe outra).
create or replace function public.campaign_wiki_secrets_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select campaign_id into new.campaign_id from public.campaign_wiki_entries where id = new.entry_id;
  if new.campaign_id is null then
    raise exception 'Entrada da Wiki não encontrada.';
  end if;
  return new;
end;
$$;

drop trigger if exists campaign_wiki_secrets_guard on public.campaign_wiki_secrets;
create trigger campaign_wiki_secrets_guard
  before insert or update on public.campaign_wiki_secrets
  for each row execute function public.campaign_wiki_secrets_guard();

alter table public.campaign_wiki_secrets enable row level security;

drop policy if exists "wiki segredos: so o mestre" on public.campaign_wiki_secrets;
create policy "wiki segredos: so o mestre"
  on public.campaign_wiki_secrets for all
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));


-- ── 3. Conexões ───────────────────────────────────────────
create table if not exists public.campaign_wiki_links (
  id           uuid primary key default gen_random_uuid(),
  campaign_id  uuid not null references public.campaigns(id) on delete cascade,
  from_id      uuid not null references public.campaign_wiki_entries(id) on delete cascade,
  to_id        uuid not null references public.campaign_wiki_entries(id) on delete cascade,
  relation     text not null default 'relacionado',
  created_at   timestamptz not null default now(),
  constraint campaign_wiki_links_no_self check (from_id <> to_id),
  constraint campaign_wiki_links_relation_len check (char_length(btrim(relation)) between 1 and 60),
  constraint campaign_wiki_links_unique unique (from_id, to_id, relation)
);

create index if not exists campaign_wiki_links_campaign_idx on public.campaign_wiki_links (campaign_id);
create index if not exists campaign_wiki_links_to_idx on public.campaign_wiki_links (to_id);

-- As duas pontas têm que ser da mesma campanha da conexão.
create or replace function public.campaign_wiki_links_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.campaign_wiki_entries
        where id in (new.from_id, new.to_id) and campaign_id = new.campaign_id) <> 2 then
    raise exception 'As duas entradas precisam ser da mesma campanha.';
  end if;
  return new;
end;
$$;

drop trigger if exists campaign_wiki_links_guard on public.campaign_wiki_links;
create trigger campaign_wiki_links_guard
  before insert or update on public.campaign_wiki_links
  for each row execute function public.campaign_wiki_links_guard();

alter table public.campaign_wiki_links enable row level security;

drop policy if exists "wiki conexoes: mestre ve tudo, jogador ve as visiveis" on public.campaign_wiki_links;
create policy "wiki conexoes: mestre ve tudo, jogador ve as visiveis"
  on public.campaign_wiki_links for select
  to authenticated
  using (
    public.is_campaign_master(campaign_id, auth.uid())
    or (
      public.is_campaign_member(campaign_id, auth.uid())
      and exists (select 1 from public.campaign_wiki_entries e where e.id = from_id and e.published)
      and exists (select 1 from public.campaign_wiki_entries e where e.id = to_id and e.published)
    )
  );

drop policy if exists "wiki conexoes: mestre escreve" on public.campaign_wiki_links;
create policy "wiki conexoes: mestre escreve"
  on public.campaign_wiki_links for all
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

-- ── 4. Capas (bucket wiki-covers) ─────────────────────────
-- Uma imagem por entrada, no caminho "<id da campanha>/<id da entrada>".
-- O bucket é público (a imagem aparece direto no cartão), mas só o mestre da
-- campanha envia, troca ou apaga; e a URL só chega a quem pode ler a entrada.

insert into storage.buckets (id, name, public)
values ('wiki-covers', 'wiki-covers', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "wiki-covers: mestre ve" on storage.objects;
create policy "wiki-covers: mestre ve"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'wiki-covers'
    and public.is_campaign_master(split_part(name, '/', 1)::uuid, auth.uid())
  );

drop policy if exists "wiki-covers: mestre envia" on storage.objects;
create policy "wiki-covers: mestre envia"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'wiki-covers'
    and public.is_campaign_master(split_part(name, '/', 1)::uuid, auth.uid())
  );

drop policy if exists "wiki-covers: mestre troca" on storage.objects;
create policy "wiki-covers: mestre troca"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'wiki-covers'
    and public.is_campaign_master(split_part(name, '/', 1)::uuid, auth.uid())
  )
  with check (
    bucket_id = 'wiki-covers'
    and public.is_campaign_master(split_part(name, '/', 1)::uuid, auth.uid())
  );

drop policy if exists "wiki-covers: mestre apaga" on storage.objects;
create policy "wiki-covers: mestre apaga"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'wiki-covers'
    and public.is_campaign_master(split_part(name, '/', 1)::uuid, auth.uid())
  );

-- ── 5. Recurso guardado no Painel de controle ─────────────
-- Sem linha em site_features o recurso 'wiki' nasce guardado (só o dono vê).
