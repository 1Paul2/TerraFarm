// Reportes de plaga guardados en el teléfono: los que esperan señal y los que el servidor rechazó (issue #53).
// Antes los rechazados quedaban en el teléfono sin que ninguna pantalla los mostrara.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexto/AuthContext';
import { useT } from '../contexto/PreferenciasContext';
import { mensajeError } from '../errores';
import { cola, type ReporteEnCola } from '../offline/cola';
import { fecha, nombrePlaga } from '../utilidades';
import { useAvisar, useConfirmar } from './Confirmar';
import { Icono } from './Iconos';

export default function ReportesGuardados() {
  const t = useT();
  const tg = t.fincas.guardados;
  const { usuario } = useAuth();
  const confirmar = useConfirmar();
  const avisar = useAvisar();
  const leer = () => ({ pendientes: cola.pendientes(usuario?.id), rechazados: cola.rechazados(usuario?.id) });
  const [listas, setListas] = useState(leer);
  const [enviando, setEnviando] = useState<string | null>(null);

  useEffect(() => {
    const actualizar = () => setListas(leer());
    actualizar();
    window.addEventListener('tf-cola', actualizar);
    return () => window.removeEventListener('tf-cola', actualizar);
  }, [usuario]);

  if (!usuario || (listas.pendientes.length === 0 && listas.rechazados.length === 0)) return null;

  async function borrar(r: ReporteEnCola) {
    if (await confirmar({ titulo: tg.borrarTitulo, texto: tg.borrarTexto, aceptar: tg.borrar, tono: 'peligro' })) cola.quitar(r.id);
  }

  async function reenviar(r: ReporteEnCola) {
    if (enviando) return;
    setEnviando(r.id);
    const resultado = await cola.reenviar(r.id, usuario!.id);
    setEnviando(null);
    if (resultado === 'enviado') avisar({ titulo: t.avisos.reportesEnviados, texto: tg.enviado, tono: 'exito' });
    else if (resultado === 'en_cola') avisar({ titulo: t.avisos.noSeEnvio, texto: tg.enCola, tono: 'error' });
    else avisar({ titulo: t.avisos.noSeEnvio, texto: mensajeError(t, { codigo: resultado }), tono: 'error' });
  }

  const tarjeta = (r: ReporteEnCola, rechazado: boolean) => (
    <li key={r.id} className="tarjeta">
      <strong><Icono nombre="plaga" tam={18} /> {r.plaga_id ? nombrePlaga(t, r.plaga_id) : t.plaga.tipos[r.tipo]}</strong>
      {' · '}{fecha(r.fecha)} · {t.plaga.gravedad[r.gravedad]}
      <p className="ayuda">{r.sintomas || tg.sinSintomas}</p>
      {rechazado && r.motivo && <p className="aviso aviso-error">{tg.motivo}: {mensajeError(t, { codigo: r.motivo })}</p>}
      <div className="acciones">
        <Link to={`/reportar-plaga?corregir=${r.id}`} className="boton boton-pequeno">{tg.corregir}</Link>
        {rechazado && (
          <button type="button" className="boton boton-pequeno boton-secundario" disabled={!!enviando} onClick={() => reenviar(r)}>
            {enviando === r.id ? tg.reenviando : tg.reenviar}
          </button>
        )}
        <button type="button" className="boton boton-pequeno boton-secundario" onClick={() => borrar(r)}>{tg.borrar}</button>
      </div>
    </li>
  );

  return (
    <section aria-labelledby="reportes-guardados">
      <h2 id="reportes-guardados">{tg.titulo}</h2>
      {listas.rechazados.length > 0 && (
        <>
          <p>{tg.rechazados}</p>
          <ul className="lista-tarjetas" style={{ listStyle: 'none', padding: 0 }}>{listas.rechazados.map((r) => tarjeta(r, true))}</ul>
        </>
      )}
      {listas.pendientes.length > 0 && (
        <>
          <p>{tg.pendientes}</p>
          <ul className="lista-tarjetas" style={{ listStyle: 'none', padding: 0 }}>{listas.pendientes.map((r) => tarjeta(r, false))}</ul>
        </>
      )}
    </section>
  );
}
