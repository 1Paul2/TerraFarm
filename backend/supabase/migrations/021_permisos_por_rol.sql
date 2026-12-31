-- =====================================================================
-- Terraformes · 021_permisos_por_rol.sql
-- Correccion - Poll (issue #39): tres reglas de permisos que la app respeta, pero la base no exigía:
--   1) quien revisa un reporte de plaga (técnico o administrador) podía cambiar cualquier dato del reporte, no solo
--      su estado;
--   2) cada persona podía cambiar el correo de su perfil, que es el que ve el administrador al dar roles, así que
--      podía hacerse pasar por otra;
--   3) un técnico de demostración, cuya contraseña es pública, podía ver y revisar los reportes reales de su distrito.
-- La app no hace ninguna de las tres cosas: esto cierra la puerta en la base de datos.
-- =====================================================================

-- 1) Reportes de plaga: al revisar, solo se cambia el estado. Quien envía un reporte no puede cambiarlo (no hay regla
--    de cambio para él), así que basta con limitar las columnas que se pueden cambiar desde la app.
revoke update on reportes_plaga from anon, authenticated;
grant update (estado) on reportes_plaga to authenticated;

-- 2) Perfiles: el correo sale siempre de la cuenta verificada de Supabase Auth. Desde la app solo se cambian el
--    nombre, el distrito, el tipo de productor, los cultivos de interés y el rol (el rol lo sigue protegiendo
--    proteger_rol, de la 006; el distrito del técnico, proteger_distrito_tecnico, de la 018).
revoke update on perfiles from anon, authenticated;
grant update (nombre, codigo_distrito, tipo_productor, cultivos_interes, rol) on perfiles to authenticated;

create or replace function public.sincronizar_correo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update perfiles set correo = new.email where id = new.id and correo is distinct from new.email;
  return new;
end $$;
drop trigger if exists al_cambiar_correo on auth.users;
create trigger al_cambiar_correo after update of email on auth.users
  for each row execute function public.sincronizar_correo();

-- Los perfiles cuyo correo ya no coincide con el de su cuenta vuelven al correo verificado.
update perfiles p set correo = u.email
from auth.users u
where u.id = p.id and p.correo is distinct from u.email;

-- 3) Un técnico solo ve y revisa reportes de su misma clase de cuenta: el real, los reales; el de demostración, los
--    de demostración. Antes el técnico de demostración veía también los reales.
drop policy if exists "ver reportes" on reportes_plaga;
create policy "ver reportes" on reportes_plaga for select using (
  usuario_id = auth.uid()
  or rol_actual() = 'admin'
  or (rol_actual() = 'tecnico' and codigo_distrito = distrito_actual()
      and es_cuenta_demo(usuario_id) = es_cuenta_demo(auth.uid()))
);

drop policy if exists "confirmar reportes" on reportes_plaga;
create policy "confirmar reportes" on reportes_plaga for update
  using (
    rol_actual() = 'admin'
    or (rol_actual() = 'tecnico' and codigo_distrito = distrito_actual()
        and es_cuenta_demo(usuario_id) = es_cuenta_demo(auth.uid()))
  )
  with check (
    rol_actual() = 'admin'
    or (rol_actual() = 'tecnico' and codigo_distrito = distrito_actual()
        and es_cuenta_demo(usuario_id) = es_cuenta_demo(auth.uid()))
  );
