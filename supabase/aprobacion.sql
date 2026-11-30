-- Simulador CENS · aprobación de usuarios (30/11/2026)
-- Cada registro nuevo queda "pendiente" y le llega un mail a Sebastián (cuenta del hospital) con links para
-- aprobarlo o cortarle el acceso. Desde admin.html (con la clave de administrador) se puede cambiar el estado
-- de cualquier usuario en cualquier momento. Correr después de esquema.sql.
create extension if not exists pg_net with schema extensions;

alter table cens_usuarios add column if not exists estado text not null default 'pendiente';
alter table cens_usuarios add column if not exists token uuid not null default gen_random_uuid();   -- va sólo en el mail al administrador
alter table cens_usuarios add column if not exists estado_cambio timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cens_usuarios_estado_chk') then
    alter table cens_usuarios add constraint cens_usuarios_estado_chk check (estado in ('pendiente', 'aprobado', 'bloqueado'));
  end if;
end $$;
create unique index if not exists cens_usuarios_token_idx on cens_usuarios(token);

-- Los dos usuarios que ya estaban quedan habilitados
update cens_usuarios set estado = 'aprobado', estado_cambio = now()
 where email in ('sebaaragon1977@gmail.com', 'juanignaciodib97@gmail.com') and estado <> 'aprobado';

insert into cens_ajustes(clave, valor) values
  ('aviso_mail', 'guillermo.aragon@hospitalitaliano.org.ar'),
  ('sitio', 'https://sebaaragon1977.github.io/simulador-cens/')
on conflict (clave) do nothing;

-- Registro: queda pendiente (ya no devuelve el id: no entra hasta que lo aprueben)
create or replace function cens_registrar(p_email text, p_pais text, p_provincia text, p_pin text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare e text := lower(trim(p_email)); st text;
begin
  if e !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Mail inválido'; end if;
  select estado into st from cens_usuarios where email = e;
  if st = 'pendiente' then raise exception 'Ese mail ya está registrado y su solicitud está pendiente de aprobación.'; end if;
  if st is not null then raise exception 'Ese mail ya está registrado: ingresá con tu clave'; end if;
  insert into cens_usuarios(email, pais, provincia, pin_hash)
  values (e, left(p_pais, 60), left(p_provincia, 80), crypt(p_pin, gen_salt('bf')));
  return null;
end $$;

-- Ingreso: sólo los aprobados. El estado se informa únicamente si mail y clave son correctos.
create or replace function cens_ingresar(p_email text, p_pin text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare u cens_usuarios; i cens_intentos; e text := lower(trim(p_email));
begin
  select * into i from cens_intentos where email = e;
  if i.bloqueo is not null and i.bloqueo > now() then raise exception 'Demasiados intentos: probá de nuevo en 15 minutos'; end if;
  select * into u from cens_usuarios where email = e;
  if u.id is null or u.pin_hash <> crypt(p_pin, u.pin_hash) then
    insert into cens_intentos(email, fallos) values (e, 1)
      on conflict (email) do update set fallos = cens_intentos.fallos + 1,
        bloqueo = case when cens_intentos.fallos + 1 >= 5 then now() + interval '15 minutes' else null end;
    return null;
  end if;
  if u.estado = 'pendiente' then
    raise exception 'Tu cuenta todavía está pendiente de aprobación. Cuando el Dr. Sebastián Aragón la habilite vas a poder ingresar con tu mail y tu clave.' using hint = 'pendiente';
  end if;
  if u.estado <> 'aprobado' then
    raise exception 'Tu acceso al simulador está suspendido. Si creés que es un error, escribile al Dr. Sebastián Aragón.' using hint = 'bloqueado';
  end if;
  delete from cens_intentos where email = e;
  return u.id;
end $$;

-- Estado actual (la app lo vuelve a consultar cada tanto para cortar el acceso en el momento)
create or replace function cens_estado(p_usuario uuid)
returns text language sql stable security definer set search_path = public, extensions as $$
  select estado from cens_usuarios where id = p_usuario;
$$;

create or replace function cens_registrar_sesion(p_usuario uuid, p_fantoma text, p_vr boolean)
returns void language sql security definer set search_path = public, extensions as $$
  insert into cens_sesiones(usuario, fantoma, vr) select p_usuario, left(p_fantoma, 30), p_vr
   where exists (select 1 from cens_usuarios where id = p_usuario and estado = 'aprobado');
$$;

create or replace function cens_enviar_encuesta(p_usuario uuid, p_calificacion int, p_mejoraria text, p_necesita text)
returns void language sql security definer set search_path = public, extensions as $$
  insert into cens_encuestas(usuario, calificacion, mejoraria, necesita)
  select p_usuario, p_calificacion, left(p_mejoraria, 2000), left(p_necesita, 2000)
   where exists (select 1 from cens_usuarios where id = p_usuario and estado = 'aprobado');
$$;

-- Aviso por mail al administrador en cada registro nuevo (FormSubmit, sin claves; la primera vez hay que activarlo
-- con el botón "Activate Form" del mail que manda FormSubmit). Si el mail falla, el registro se guarda igual.
create or replace function cens_aviso_registro() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_dest text; v_sitio text;
begin
  select valor into v_dest from cens_ajustes where clave = 'aviso_mail';
  select valor into v_sitio from cens_ajustes where clave = 'sitio';
  if v_dest is null or v_sitio is null then return new; end if;
  begin
    perform net.http_post(
      url := 'https://formsubmit.co/ajax/' || v_dest,
      body := jsonb_build_object(
        '_subject', 'EndoNasal 3DSim · Nuevo registro: ' || new.email,
        '_template', 'table',
        '_captcha', 'false',
        '_replyto', new.email,
        'Mail', new.email,
        'País', new.pais,
        'Provincia', new.provincia,
        'Fecha', to_char(new.creado at time zone 'America/Argentina/Buenos_Aires', 'DD/MM/YYYY HH24:MI'),
        'APROBAR (abrir este link)', v_sitio || 'admin.html?t=' || new.token || '&a=aprobar',
        'Rechazar o cortar acceso', v_sitio || 'admin.html?t=' || new.token || '&a=bloquear',
        'Panel de usuarios', v_sitio || 'admin.html'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json',
        'Origin', 'https://sebaaragon1977.github.io', 'Referer', v_sitio),
      timeout_milliseconds := 10000);
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists trg_cens_aviso_registro on cens_usuarios;
create trigger trg_cens_aviso_registro after insert on cens_usuarios for each row execute function cens_aviso_registro();

-- Links del mail (token secreto por usuario): ver datos y aprobar / cortar acceso
create or replace function cens_token_info(p_token uuid)
returns json language sql stable security definer set search_path = public, extensions as $$
  select json_build_object('email', email, 'pais', pais, 'provincia', provincia, 'creado', creado, 'estado', estado)
    from cens_usuarios where token = p_token;
$$;
create or replace function cens_token_estado(p_token uuid, p_estado text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r json;
begin
  if p_estado not in ('aprobado', 'bloqueado') then raise exception 'Estado inválido'; end if;
  update cens_usuarios set estado = p_estado, estado_cambio = now() where token = p_token
  returning json_build_object('email', email, 'estado', estado) into r;
  if r is null then raise exception 'Link inválido o vencido'; end if;
  return r;
end $$;

-- Panel (clave de administrador)
create or replace function cens_admin_ok(p_clave text)
returns boolean language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from cens_ajustes where clave = 'admin' and valor = p_clave);
$$;
create or replace function cens_admin_usuarios(p_clave text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  if not cens_admin_ok(p_clave) then perform pg_sleep(1); raise exception 'Clave de administrador incorrecta'; end if;
  return (select coalesce(json_agg(x order by x.creado desc), '[]') from (
    select u.id, u.email, u.pais, u.provincia, u.creado, u.estado, u.estado_cambio,
           (select count(*) from cens_sesiones s where s.usuario = u.id) sesiones,
           (select count(*) from cens_sesiones s where s.usuario = u.id and s.vr) sesiones_vr,
           (select max(inicio) from cens_sesiones s where s.usuario = u.id) ultima
      from cens_usuarios u) x);
end $$;
create or replace function cens_admin_estado(p_clave text, p_usuario uuid, p_estado text)
returns text language plpgsql security definer set search_path = public, extensions as $$
begin
  if not cens_admin_ok(p_clave) then perform pg_sleep(1); raise exception 'Clave de administrador incorrecta'; end if;
  if p_estado not in ('pendiente', 'aprobado', 'bloqueado') then raise exception 'Estado inválido'; end if;
  update cens_usuarios set estado = p_estado, estado_cambio = now() where id = p_usuario;
  if not found then raise exception 'Usuario inexistente'; end if;
  return p_estado;
end $$;

-- Informe semanal: suma cuántos hay en cada estado
create or replace function cens_informe(p_clave text, p_dias int default 7)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r json; desde timestamptz := now() - make_interval(days => p_dias);
begin
  if not exists (select 1 from cens_ajustes where clave = 'admin' and valor = p_clave) then raise exception 'Clave de administrador incorrecta'; end if;
  select json_build_object(
    'periodo_dias', p_dias,
    'nuevos', (select count(*) from cens_usuarios where creado >= desde),
    'nuevos_por_lugar', (select coalesce(json_agg(x order by x.n desc), '[]') from (select pais, provincia, count(*) n from cens_usuarios where creado >= desde group by 1, 2) x),
    'usuarios_totales', (select count(*) from cens_usuarios),
    'usuarios_por_estado', (select coalesce(json_object_agg(estado, n), '{}') from (select estado, count(*) n from cens_usuarios group by 1) x),
    'sesiones', (select count(*) from cens_sesiones where inicio >= desde),
    'usuarios_activos', (select count(distinct usuario) from cens_sesiones where inicio >= desde),
    'sesiones_por_lugar', (select coalesce(json_agg(x order by x.n desc), '[]') from (select u.pais, u.provincia, count(*) n from cens_sesiones s join cens_usuarios u on u.id = s.usuario where s.inicio >= desde group by 1, 2) x),
    'sesiones_por_fantoma', (select coalesce(json_agg(x order by x.n desc), '[]') from (select coalesce(fantoma, '?') fantoma, count(*) n, sum(case when vr then 1 else 0 end) en_vr from cens_sesiones where inicio >= desde group by 1) x),
    'encuestas', (select coalesce(json_agg(x order by x.creado desc), '[]') from (select calificacion, mejoraria, necesita, creado from cens_encuestas where creado >= desde) x),
    'calificacion_promedio', (select round(avg(calificacion)::numeric, 2) from cens_encuestas where creado >= desde)
  ) into r;
  return r;
end $$;

-- Permisos: la app (anon) sólo ejecuta estas funciones; las internas no se exponen
revoke all on function cens_admin_ok(text), cens_aviso_registro() from public, anon, authenticated;
revoke all on function cens_registrar(text, text, text, text), cens_ingresar(text, text), cens_estado(uuid),
  cens_registrar_sesion(uuid, text, boolean), cens_enviar_encuesta(uuid, int, text, text), cens_informe(text, int),
  cens_token_info(uuid), cens_token_estado(uuid, text), cens_admin_usuarios(text), cens_admin_estado(text, uuid, text)
  from public, authenticated;
grant execute on function cens_registrar(text, text, text, text), cens_ingresar(text, text), cens_estado(uuid),
  cens_registrar_sesion(uuid, text, boolean), cens_enviar_encuesta(uuid, int, text, text), cens_informe(text, int),
  cens_token_info(uuid), cens_token_estado(uuid, text), cens_admin_usuarios(text), cens_admin_estado(text, uuid, text)
  to anon;
