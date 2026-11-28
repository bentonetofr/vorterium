-- ============================================================
-- Vorterium — Dono do site lê todas as campanhas (modo fantasma)
-- Migration: 20240243000000_dono_le_tudo.sql
-- Aplicar após: 20240242000000_daggerheart_imagem.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- Ferramenta privada do dono (ver src/features/owner/ghost.ts). Com o "Fantasma" ligado no botão de trapaças, a conta do
-- dono (app_owners) abre QUALQUER campanha, ao vivo, sem ser membro dela: não aparece na lista de membros nem como online.
-- O site barra no navegador toda escrita dessa visita (shared/lib/observer.ts), e aqui no banco o dono só ganha SELECT.
-- A única escrita que continua valendo é o ajuste do próximo dado de um jogador (roll_nudges, migration 20240230).
--
-- É o mesmo molde da conta dev (20240214): uma policy de leitura em TODA tabela do app e a leitura dos arquivos. Nenhuma policy
-- de INSERT/UPDATE/DELETE é criada, e as regras de membros e mestres não mudam (policies se somam).
-- Tabela criada depois desta migration não entra sozinha: rode de novo.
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
      and  c.relrowsecurity
      and  c.relname not in ('app_developers', 'app_owners', 'site_feature_access')
  loop
    execute format('drop policy if exists "dono: le tudo" on public.%I', t.relname);
    execute format(
      'create policy "dono: le tudo" on public.%I for select to authenticated using (public.is_site_owner())',
      t.relname
    );
  end loop;
end;
$$;

drop policy if exists "dono: le todos os arquivos" on storage.objects;
create policy "dono: le todos os arquivos"
  on storage.objects for select
  to authenticated
  using (public.is_site_owner());
