-- =====================================================================
-- GRUPO AZUL · 011 · Link público da Precificação e medição (/medicao)
-- Quem abre o link não faz login: digita nome e WhatsApp e usa a ferramenta.
-- Cada pessoa só vê o que ela mesma criou (pela chave guardada no celular dela).
-- O administrador vê tudo no app, com "Feito por".
-- Precisa do 010 rodado antes. Rode uma vez no SQL Editor (New query → colar → Run).
-- =====================================================================
alter table public.ga_medicoes add column if not exists autor_nome text;
alter table public.ga_medicoes add column if not exists autor_tel  text;
alter table public.ga_medicoes add column if not exists chave      uuid;
alter table public.ga_medicoes add column if not exists publico    boolean not null default false;
create index if not exists ga_medicoes_chave_idx on public.ga_medicoes (chave);

-- lista as obras da pessoa (só as dela)
create or replace function public.ga_med_pub_listar(p_chave uuid)
returns table (id bigint, nome text, dados jsonb)
language sql security definer set search_path = ''
as $$
  select m.id, m.nome, m.dados from public.ga_medicoes m
   where p_chave is not null and m.chave = p_chave and m.publico
   order by m.id;
$$;

-- cria (p_id nulo) ou atualiza uma obra da pessoa; devolve o id
create or replace function public.ga_med_pub_salvar(p_chave uuid, p_id bigint, p_nome text, p_autor text, p_tel text, p_dados jsonb)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  if p_chave is null then raise exception 'sem chave'; end if;
  if coalesce(length(trim(p_autor)), 0) < 2 or coalesce(length(regexp_replace(p_tel, '\D', '', 'g')), 0) < 10 then raise exception 'informe nome e telefone'; end if;
  if octet_length(p_dados::text) > 400000 then raise exception 'obra grande demais'; end if;
  if p_id is null then
    if (select count(*) from public.ga_medicoes where chave = p_chave) >= 200 then raise exception 'limite de obras'; end if;
    insert into public.ga_medicoes (nome, dados, autor_nome, autor_tel, chave, publico)
      values (left(coalesce(nullif(trim(p_nome), ''), 'Obra'), 120), p_dados, left(trim(p_autor), 80), left(trim(p_tel), 30), p_chave, true)
      returning id into v_id;
  else
    update public.ga_medicoes set nome = left(coalesce(nullif(trim(p_nome), ''), nome), 120), dados = p_dados,
           autor_nome = left(trim(p_autor), 80), autor_tel = left(trim(p_tel), 30), atualizado_em = now()
     where id = p_id and chave = p_chave and publico
     returning id into v_id;
    if v_id is null then raise exception 'obra não encontrada'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.ga_med_pub_excluir(p_chave uuid, p_id bigint)
returns void language sql security definer set search_path = ''
as $$ delete from public.ga_medicoes where id = p_id and chave = p_chave and publico; $$;

revoke all on function public.ga_med_pub_listar(uuid) from public;
revoke all on function public.ga_med_pub_salvar(uuid, bigint, text, text, text, jsonb) from public;
revoke all on function public.ga_med_pub_excluir(uuid, bigint) from public;
grant execute on function public.ga_med_pub_listar(uuid) to anon, authenticated;
grant execute on function public.ga_med_pub_salvar(uuid, bigint, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.ga_med_pub_excluir(uuid, bigint) to anon, authenticated;
