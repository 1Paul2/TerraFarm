import { FotoAlerta, Icono } from '../../componentes/Iconos';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAvisar } from '../../componentes/Confirmar';
import { AvisoCopia, Cargando, ErrorCarga, Vacio } from '../../componentes/Estados';
import { PronosticoZona } from '../../componentes/Pronostico';
import { useT } from '../../contexto/PreferenciasContext';
import { algolia, catalogo } from '../../servicios/algolia';
import type { RegistroAlerta } from '../../tipos';
import { fecha, rangoEnPalabras, traducirDato, useCargar, useZonaElegida } from '../../utilidades';

/**
 * Pestaña "Tiempo" (ruta /alertas): dos botones juntos, "Tiempo" y "Alertas", que cambian la vista:
 * - Tiempo: el pronóstico de su zona (ahora, hora por hora y los próximos días).
 * - Alertas: los avisos oficiales de la CNE y del IMN.
 * La vista va en la dirección (/alertas?ver=alertas) para poder enlazar directo a las alertas.
 * La zona es la misma de Sembrar; si aún no la eligió, en Tiempo puede elegir provincia, cantón y distrito.
 */
// Correccion - Poll: la lista salia en el orden de los datos (o por fecha), asi que un aviso de "Peligro" podia quedar
// debajo de uno de "Vigilancia"; ahora va de mas grave a menos grave y, dentro del mismo nivel, del mas nuevo al mas viejo.
const GRAVEDAD: Record<RegistroAlerta['nivel'], number> = { roja: 4, naranja: 3, amarilla: 2, verde: 1 };
const porGravedad = (lista: RegistroAlerta[]) =>
  [...lista].sort((a, b) => GRAVEDAD[b.nivel] - GRAVEDAD[a.nivel] || (b.inicio ?? '').localeCompare(a.inicio ?? ''));

export default function Alertas() {
  const t = useT();
  const ta = t.alertas;
  const avisar = useAvisar();
  const [params, setParams] = useSearchParams();

  // Correccion - Poll: "Leer el aviso completo" se desplegaba dentro de la tarjeta, en media pantalla. Ahora el aviso
  // completo se lee en una ventana flotante ancha, con su fuente y fechas, y se cierra con "Aceptar".
  const leerCompleto = (a: RegistroAlerta) =>
    avisar({
      titulo: a.titulo, tono: 'info', icono: 'alertas', amplio: true,
      texto: <>
        <p className="alerta-fuente">{a.fuente} · {a.pronostico ? rangoEnPalabras(a.inicio, a.fin!, t.locale) : <>{a.tipo} · {a.inicio ? `${ta.desde} ${fecha(a.inicio)}` : ''}{a.fin ? ` ${ta.hasta} ${fecha(a.fin)}` : ''}</>}</p>
        {a.descripcion.split(/\n+/).filter(Boolean).map((parrafo, i) => <p key={i}>{parrafo}</p>)}
      </>,
    });

  const vista = params.get('ver') === 'alertas' ? 'alertas' : 'tiempo';
  const verVista = (v: 'tiempo' | 'alertas') => setParams(v === 'alertas' ? { ver: 'alertas' } : {}, { replace: true });
  const [zona, setZona] = useZonaElegida();
  const [soloMiZona, setSoloMiZona] = useState(!!zona);
  // Al elegir un distrito aquí, las alertas pasan a ser las de ese distrito.
  const cambiarZona = (c: string | null) => {
    setZona(c);
    if (c) setSoloMiZona(true);
  };
  const alertas = useCargar(() => algolia.alertas(soloMiZona && zona ? zona : undefined), [soloMiZona, zona], `tf-copia-alertas-${soloMiZona && zona ? zona : 'pais'}`);
  // Las de todo el país: para el pronóstico del IMN (es nacional) y para contar los avisos de otras zonas.
  const pais = useCargar(() => algolia.alertas(), [], 'tf-copia-alertas-pais');
  const nombreZona = zona ? catalogo.zona(zona)?.distrito : null;
  // El pronóstico subestacional del IMN no es un aviso: va aparte, sin nivel y sin contar en el número rojo.
  // Antes salía como seis tarjetas de "Vigilancia" y una alerta verdadera se perdía entre ellas.
  const avisos = (alertas.datos ?? []).filter((a) => !a.pronostico);
  const avisosPais = (pais.datos ?? []).filter((a) => !a.pronostico);
  const pronostico = (pais.datos ?? []).filter((a) => a.pronostico);
  const general = pronostico.find((a) => a.pronostico!.semana === null);
  const semanas = pronostico.filter((a) => a.pronostico!.semana !== null).sort((a, b) => a.pronostico!.semana! - b.pronostico!.semana!);
  // Si el distrito no tiene avisos, se cuentan los del resto del país para decirlo (antes solo decía "No hay alertas").
  const sinAvisos = !!alertas.datos && avisos.length === 0;
  const zonaSinAvisos = soloMiZona && !!zona && sinAvisos;
  const rango = (a: RegistroAlerta) => (a.inicio && a.fin ? rangoEnPalabras(a.inicio, a.fin, t.locale) : '');
  const resumen = (texto: string) => {
    if (texto.length <= 150) return texto;
    const corte = texto.slice(0, 150);
    return `${corte.slice(0, corte.lastIndexOf(' '))}…`;
  };

  return (
    <>
      <header className="alertas-portada">
        <img src="./imagenes/tormenta.jpg" alt="" aria-hidden />
        <div className="alertas-portada-texto">
          <span><Icono nombre="nubeSol" tam={18} /> {ta.portada}</span>
          <h1>{ta.titulo}</h1>
          <p>{ta.subtitulo}</p>
        </div>
      </header>

      {/* Dos botones juntos: cada uno abre su propia vista. */}
      <div className="interruptor pestanas-tiempo" role="tablist" aria-label={ta.titulo}>
        <button type="button" role="tab" id="pestana-tiempo" aria-controls="vista-tiempo"
          aria-selected={vista === 'tiempo'} onClick={() => verVista('tiempo')}>
          <Icono nombre="nubeSol" tam={24} /> {ta.pestanaTiempo}
        </button>
        <button type="button" role="tab" id="pestana-alertas" aria-controls="vista-alertas"
          aria-selected={vista === 'alertas'} onClick={() => verVista('alertas')}>
          <Icono nombre="alertas" tam={24} /> {ta.tituloAlertas}
          {!!avisos.length && <span className="pestana-cuenta" aria-label={ta.cuantas(avisos.length)}>{avisos.length}</span>}
        </button>
      </div>

      {vista === 'tiempo' ? (
        <div role="tabpanel" id="vista-tiempo" aria-labelledby="pestana-tiempo">
          <PronosticoZona codigo={zona} alCambiar={cambiarZona} detalle />
        </div>
      ) : (
        <div role="tabpanel" id="vista-alertas" aria-labelledby="pestana-alertas">
          <p className="ayuda">{ta.ayudaAlertas}</p>
          <p className="ayuda">{ta.leyendaNiveles}</p>

          {nombreZona && (
            <div className="interruptor" role="group">
              <button aria-pressed={soloMiZona} onClick={() => setSoloMiZona(true)}>{ta.en(nombreZona)}</button>
              <button aria-pressed={!soloMiZona} onClick={() => setSoloMiZona(false)}>{ta.todoPais}</button>
            </div>
          )}

          {alertas.cargando && <Cargando />}
          {alertas.error && <ErrorCarga mensaje={alertas.error} reintentar={alertas.recargar} />}
          <AvisoCopia cuando={alertas.guardadoEl} />
          {sinAvisos && (
            // Correccion - Poll: con el distrito sin avisos no se sabia si habia alguno en el resto del pais; ahora lo
            // dice y deja verlos con un boton.
            <Vacio icono={<Icono nombre="sol" tam={48} />} titulo={ta.noHay}>
              {zonaSinAvisos && !!avisosPais.length ? (
                <>
                  <p>{ta.noHayEn(nombreZona ?? '')} {ta.enElPais(avisosPais.length)}</p>
                  <button type="button" className="boton boton-secundario" onClick={() => setSoloMiZona(false)}>{ta.verPais}</button>
                </>
              ) : (
                <p>{ta.noHayTexto(soloMiZona && nombreZona ? nombreZona : null)}</p>
              )}
            </Vacio>
          )}

          <div className="lista-alertas">
            {porGravedad(avisos).map((a) => {
              const zonas = a.codigos_distrito.map((c) => catalogo.zona(c)).filter(Boolean);
              return <article key={a.objectID} className={`alerta alerta-${a.nivel}`}>
                <div className="alerta-visual">
                  <FotoAlerta tipo={`${a.tipo} ${a.titulo} ${a.descripcion}`} etiqueta={t.cultivo.foto} />
                  <span className={`alerta-nivel alerta-nivel-${a.nivel}`}>
                    <Icono nombre="alertas" tam={17} /> {ta.nivel[a.nivel]}
                  </span>
                </div>
                <div className="alerta-cuerpo">
                  {/* Correccion - Poll: en ingles el tipo de aviso salia en español ("SEQUIA", "VOLCAN"). */}
                  <p className="alerta-fuente">{a.fuente} <span aria-hidden>·</span> {traducirDato(t, a.tipo)}</p>
                  <h3>{a.titulo}</h3>
                  <p className="alerta-descripcion">{resumen(a.descripcion)}</p>
                  {a.descripcion.length > 150 && (
                    <button type="button" className="enlace alerta-leer" onClick={() => leerCompleto(a)}>
                      <Icono nombre="libro" tam={18} /> {ta.verCompleto}
                    </button>
                  )}
                  <div className="alerta-pie">
                    <p className="alerta-fechas">
                      <Icono nombre="reloj" tam={16} />
                      {a.inicio ? `${ta.desde} ${fecha(a.inicio)}` : ''}{a.fin ? ` ${ta.hasta} ${fecha(a.fin)}` : ''}
                    </p>
                    <div className="alerta-ubicaciones">
                      <Icono nombre={zonas.length ? 'pin' : 'globo'} tam={16} />
                      {zonas.length ? zonas.map((z) => (
                        <Link key={z!.codigo_distrito} to={`/zona/${z!.codigo_distrito}`}>{z!.distrito}</Link>
                      )) : <span>{ta.todoPais}</span>}
                    </div>
                  </div>
                </div>
              </article>;
            })}
          </div>

          {general && (
            <section className="pronostico-imn" aria-labelledby="pronostico-imn-titulo">
              <h2 id="pronostico-imn-titulo"><Icono nombre="calendario" tam={22} /> {ta.pronosticoTitulo}</h2>
              <p className="ayuda">{ta.pronosticoAyuda}</p>
              <article className="tarjeta pronostico-imn-tarjeta">
                <p className="alerta-fuente">IMN <span aria-hidden>·</span> {ta.pronosticoValido(rango(general))}</p>
                <p className="alerta-descripcion">{resumen(general.descripcion)}</p>
                {general.descripcion.length > 150 && (
                  <button type="button" className="enlace alerta-leer" onClick={() => leerCompleto(general)}>
                    <Icono nombre="libro" tam={18} /> {ta.verCompleto}
                  </button>
                )}
                {semanas.length > 0 && (
                  <ol className="pronostico-imn-semanas">
                    {semanas.map((s) => (
                      <li key={s.objectID}>
                        <h3>{ta.pronosticoSemana(s.pronostico!.semana!, rango(s))}</h3>
                        <p className="alerta-descripcion">{resumen(s.descripcion)}</p>
                        {s.descripcion.length > 150 && (
                          <button type="button" className="enlace alerta-leer" onClick={() => leerCompleto(s)}>
                            <Icono nombre="libro" tam={18} /> {ta.verCompleto}
                          </button>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            </section>
          )}
        </div>
      )}
    </>
  );
}
