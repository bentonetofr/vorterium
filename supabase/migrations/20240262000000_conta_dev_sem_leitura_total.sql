-- ============================================================
-- Vorterium — Conta dev deixa de ler o conteúdo de todas as campanhas
-- Migration: 20240262000000_conta_dev_sem_leitura_total.sql
-- Aplicar após: 20240261000000_maior_de_idade_e_exclusao_de_conta.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- Pro lançamento público a conta de desenvolvedor (app_developers) não lê mais campanhas, fichas, mensagens,
-- rolagens nem arquivos dos jogadores (migrations 20240161 e 20240214).
--   1. Tira a policy "dev: le tudo" de todas as tabelas, menos de três:
--        site_feedback (caixa de feedback), vortable_errors (erros do Vortable) e profiles (nome do autor do feedback).
--   2. Arquivos: a dev só lê o bucket feedback-images (prints enviados por quem mandou feedback).
-- Continuam: dev_overview() (só números), dev_list_users() (lista de contas) e mudar o status do feedback.
-- Nada é apagado. Pra desfazer, rode de novo a 20240214.
-- Rodar JUNTO com as outras, na hora de publicar.
-- ============================================================

do $$
declare
  t record;
begin
  for t in
    select c.relname
    from   pg_class c
    join   pg_namespace n on n.oid = c.relnamespace
    where  n.nspname = 'public'
      and  c.relkind = 'r'
      and  c.relname not in ('site_feedback', 'vortable_errors', 'profiles')
  loop
    execute format('drop policy if exists "dev: le tudo" on public.%I', t.relname);
  end loop;
end;
$$;

drop policy if exists "dev: le todos os arquivos" on storage.objects;
create policy "dev: le prints do feedback"
  on storage.objects for select
  to authenticated
  using (public.is_developer() and bucket_id = 'feedback-images');
