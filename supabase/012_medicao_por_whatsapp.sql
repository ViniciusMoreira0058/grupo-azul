-- =====================================================================
-- GRUPO AZUL · 012 · Link /medicao: obras pelo número de WhatsApp
-- A pessoa digita o mesmo WhatsApp em qualquer celular e vê as obras dela
-- (como o modelo da Ferreto faz com o e-mail, sem código de confirmação).
-- Precisa do 010 e do 011 rodados antes. Rode uma vez no SQL Editor.
-- =====================================================================
alter table public.ga_medicoes add column if not exists tel_dig text;
create index if not exists ga_medicoes_tel_dig_idx on public.ga_medicoes (tel_dig);

-- só os números, sem o 55 do Brasil na frente
create or replace function public.ga_med_tel(p text)
returns text language sql immutable set search_path = ''
as $$
  select case when length(d) >= 12 and left(d, 2) = '55' then substr(d, 3) else d end
    from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x;
$$;

-- obras que já existiam passam a ser achadas pelo número
update public.ga_medicoes set tel_dig = public.ga_med_tel(autor_tel) where publico and tel_dig is null;

create or replace function public.ga_med_tel_listar(p_tel text)
returns table (id bigint, nome text, dados jsonb)
language sql security definer set search_path = ''
as $$
  select m.id, m.nome, m.dados from public.ga_medicoes m
   where length(public.ga_med_tel(p_tel)) >= 10 and m.tel_dig = public.ga_med_tel(p_tel) and m.publico
   order by m.id;
$$;

create or replace function public.ga_med_tel_salvar(p_tel text, p_id bigint, p_nome text, p_autor text, p_dados jsonb)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare v_id bigint; v_tel text := public.ga_med_tel(p_tel);
begin
  if coalesce(length(trim(p_autor)), 0) < 2 or length(v_tel) < 10 or length(v_tel) > 13 then raise exception 'informe nome e telefone'; end if;
  if octet_length(p_dados::text) > 400000 then raise exception 'obra grande demais'; end if;
  if p_id is null then
    if (select count(*) from public.ga_medicoes where tel_dig = v_tel) >= 200 then raise exception 'limite de obras'; end if;
    insert into public.ga_medicoes (nome, dados, autor_nome, autor_tel, tel_dig, publico)
      values (left(coalesce(nullif(trim(p_nome), ''), 'Obra'), 120), p_dados, left(trim(p_autor), 80), left(trim(p_tel), 30), v_tel, true)
      returning id into v_id;
  else
    update public.ga_medicoes set nome = left(coalesce(nullif(trim(p_nome), ''), nome), 120), dados = p_dados,
           autor_nome = left(trim(p_autor), 80), autor_tel = left(trim(p_tel), 30), atualizado_em = now()
     where id = p_id and tel_dig = v_tel and publico
     returning id into v_id;
    if v_id is null then raise exception 'obra não encontrada'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.ga_med_tel_excluir(p_tel text, p_id bigint)
returns void language sql security definer set search_path = ''
as $$ delete from public.ga_medicoes where id = p_id and tel_dig = public.ga_med_tel(p_tel) and length(public.ga_med_tel(p_tel)) >= 10 and publico; $$;

revoke all on function public.ga_med_tel_listar(text) from public;
revoke all on function public.ga_med_tel_salvar(text, bigint, text, text, jsonb) from public;
revoke all on function public.ga_med_tel_excluir(text, bigint) from public;
grant execute on function public.ga_med_tel_listar(text) to anon, authenticated;
grant execute on function public.ga_med_tel_salvar(text, bigint, text, text, jsonb) to anon, authenticated;
grant execute on function public.ga_med_tel_excluir(text, bigint) to anon, authenticated;
