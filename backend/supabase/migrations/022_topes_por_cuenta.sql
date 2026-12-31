-- =====================================================================
-- Terraformes · 022_topes_por_cuenta.sql
-- Correccion - Poll (issue #40): la base no limitaba cuántas fincas, siembras, notas y reportes crea una cuenta, y
-- algunos textos no tenían largo máximo. Una falla de la app o un uso abusivo podía llenar el espacio de la base, que
-- es compartido por todos.
--
-- Los topes son amplios: una persona que usa la app de verdad no llega a ellos.
--   · fincas:            50 por cuenta (las fincas no se borran)
--   · siembras:          50 por día y 2000 en total por cuenta (las cerradas cuentan, porque quedan en el historial)
--   · notas de una siembra: 100 por día por cuenta
--   · reportes de plaga: 20 por día por cuenta
-- "Por día" son las últimas 24 horas. Al llegar al tope, la base rechaza la fila con un mensaje que empieza con
-- tope_<qué> (por ejemplo tope_fincas), y la app lo explica en pantalla.
-- =====================================================================

-- Revisa el tope de una cuenta. Se bloquea por cuenta mientras cuenta: si llegan dos filas a la vez, la segunda
-- espera y ya ve la primera, así nadie pasa el tope mandando muchas al mismo tiempo.
create or replace function public.revisar_tope(que text, cuantos bigint, tope int) returns void
language plpgsql as $$
begin
  if cuantos >= tope then
    raise exception 'tope_%: la cuenta ya llegó al máximo de % (%)', que, tope, que
      using errcode = 'check_violation';
  end if;
end $$;

create or replace function public.tope_fincas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('tope:' || new.usuario_id::text));
  perform revisar_tope('fincas', (select count(*) from fincas where usuario_id = new.usuario_id), 50);
  return new;
end $$;
drop trigger if exists tope_fincas on fincas;
create trigger tope_fincas before insert on fincas for each row execute function public.tope_fincas();

create or replace function public.tope_siembras() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dueno uuid;
begin
  select usuario_id into dueno from fincas where id = new.finca_id;
  if dueno is null then
    return new; -- la llave foránea rechaza la fila
  end if;
  perform pg_advisory_xact_lock(hashtext('tope:' || dueno::text));
  perform revisar_tope('siembras',
    (select count(*) from siembras s join fincas f on f.id = s.finca_id where f.usuario_id = dueno), 2000);
  perform revisar_tope('siembras_dia',
    (select count(*) from siembras s join fincas f on f.id = s.finca_id
      where f.usuario_id = dueno and s.creado > now() - interval '24 hours'), 50);
  return new;
end $$;
drop trigger if exists tope_siembras on siembras;
create trigger tope_siembras before insert on siembras for each row execute function public.tope_siembras();

create or replace function public.tope_notas() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dueno uuid;
begin
  select f.usuario_id into dueno from siembras s join fincas f on f.id = s.finca_id where s.id = new.siembra_id;
  if dueno is null then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('tope:' || dueno::text));
  perform revisar_tope('notas',
    (select count(*) from seguimiento g join siembras s on s.id = g.siembra_id join fincas f on f.id = s.finca_id
      where f.usuario_id = dueno and g.creado > now() - interval '24 hours'), 100);
  return new;
end $$;
drop trigger if exists tope_notas on seguimiento;
create trigger tope_notas before insert on seguimiento for each row execute function public.tope_notas();

create or replace function public.tope_reportes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('tope:' || new.usuario_id::text));
  perform revisar_tope('reportes',
    (select count(*) from reportes_plaga where usuario_id = new.usuario_id and creado > now() - interval '24 hours'), 20);
  return new;
end $$;
drop trigger if exists tope_reportes on reportes_plaga;
create trigger tope_reportes before insert on reportes_plaga for each row execute function public.tope_reportes();

-- Nadie llama a estas funciones directo desde la API: solo corren como disparadores.
revoke execute on function public.revisar_tope(text, bigint, int) from public, anon, authenticated;
revoke execute on function public.tope_fincas(), public.tope_siembras(), public.tope_notas(), public.tope_reportes()
  from public, anon, authenticated;

-- El cultivo de una siembra tiene que existir en la lista de cultivos. No es una llave foránea para que recargar la
-- lista de cultivos nunca choque con las siembras guardadas.
create or replace function public.siembra_cultivo_existe() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from cultivos where id = new.cultivo_id) then
    raise exception 'cultivo_desconocido: no existe el cultivo «%»', left(new.cultivo_id, 40)
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists siembra_cultivo_existe on siembras;
create trigger siembra_cultivo_existe before insert or update of cultivo_id on siembras
  for each row execute function public.siembra_cultivo_existe();
revoke execute on function public.siembra_cultivo_existe() from public, anon, authenticated;

-- Largo máximo de los campos que no lo tenían (igual que en 014: `not valid` revisa solo lo que se guarde desde ahora).
alter table siembras       drop constraint if exists siembras_cultivo_largo;
alter table siembras       add  constraint siembras_cultivo_largo check (char_length(cultivo_id) <= 40) not valid;

-- Las plagas todavía no tienen tabla en la base (la lista está en la app): se revisa que el id tenga la forma de las
-- de la app, como 'tizon-tardio'.
alter table reportes_plaga drop constraint if exists reportes_plaga_plaga_valida;
alter table reportes_plaga add  constraint reportes_plaga_plaga_valida
  check (plaga_id is null or (char_length(plaga_id) <= 60 and plaga_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$')) not valid;

alter table perfiles       drop constraint if exists perfiles_datos_largo;
alter table perfiles       add  constraint perfiles_datos_largo check (
  char_length(coalesce(tipo_productor, '')) <= 40
  and coalesce(cardinality(cultivos_interes), 0) <= 30
  and char_length(coalesce(array_to_string(cultivos_interes, ''), '')) <= 600
) not valid;
