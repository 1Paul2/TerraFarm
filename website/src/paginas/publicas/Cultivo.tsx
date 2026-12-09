import { Link, useParams, useSearchParams } from 'react-router-dom';
import AvisoActualizado from '../../componentes/AvisoActualizado';
import { Cargando, ErrorCarga, Vacio } from '../../componentes/Estados';
import GraficoLinea from '../../componentes/GraficoLinea';
import InsigniaNivel from '../../componentes/InsigniaNivel';
import { DesgloseNotas } from '../../componentes/TarjetaCultivo';
import { usePreferencias } from '../../contexto/PreferenciasContext';
import { SIGUIENTES } from '../../datos-ejemplo/publicos';
import { algolia, catalogo } from '../../servicios/algolia';
import { series } from '../../servicios/supabase';
import type { RegistroCultivo } from '../../tipos';
import { colones, nombreCultivo, nombrePlaga, traducirDato, useCargar, porUnidad } from '../../utilidades';
import { Tendencia } from './Precios';
import { FotoCultivo, FotoPlaga, Icono, IconoCultivo, Tx } from '../../componentes/Iconos';
import { useAuth } from '../../contexto/AuthContext';

// Correccion - Poll: la ficha del cultivo no tenia como empezar a sembrarlo; ahora tiene "Sembrar … en mi finca", que
// abre la nueva siembra con el cultivo (y la zona, si se llego desde un distrito) y la revision antes de guardar.
function Contenido({ c, zona }: { c: RegistroCultivo; zona: string | null }) {
  const { t } = usePreferencias();
  const { usuario } = useAuth();
  const tc = t.cultivo;
  const precio = useCargar(() => algolia.precioDeCultivo(c.id), [c.id]);
  const historico = useCargar(
    () => (precio.datos ? series.precio(precio.datos) : Promise.resolve([])),
    [precio.datos?.objectID],
  );
  const zonas = useCargar(() => algolia.aptitudDeCultivo(c.id), [c.id]);
  const cursos = useCargar(() => algolia.capacitaciones(), []);
  const enZona = zona ? (zonas.datos ?? []).find((a) => a.codigo_distrito === zona) : undefined;
  const rotacion = SIGUIENTES[c.familia];
  const plagas = c.plagas.map((id) => catalogo.plaga(id)).filter((p) => !!p);
  const cursosDelCultivo = (cursos.datos ?? []).filter((k) => k.cultivo_id === c.id || (k.plaga_id && c.plagas.includes(k.plaga_id)));
  const nombre = nombreCultivo(t, c.id, c.nombre);
  const num = (n: number) => n.toLocaleString(t.locale);
  // Correccion - Poll: sin cuenta, el "Necesita cuenta" iba dentro del boton en letra casi blanca sobre verde claro (no
  // se leia) y apretaba el texto del boton. Ahora el boton lleva el candado, como en las tarjetas de cultivo, y el aviso
  // se lee en la ayuda de abajo.
  const sembrar = (
    <div className="cultivo-sembrar">
      <Link to={`/siembras/nueva?cultivo=${c.id}${zona ? `&zona=${zona}` : ''}`} className="boton">
        <Icono nombre="sembrar" tam={20} /> {tc.sembrar(nombre.toLowerCase())}
        {!usuario && <Icono nombre="candado" tam={16} />}
      </Link>
      <p className="ayuda">{!usuario && <><Tx>{t.comun.pideEntrar}</Tx>. </>}{tc.sembrarAyuda}</p>
    </div>
  );

  return (
    <>
      <header className="cabecera-pagina">
        <div className="portada-cultivo">
          <FotoCultivo id={c.id} prioridad />
          <div className="portada-cultivo-texto">
            <h1>{nombre}</h1>
            <p><em>{c.nombre_cientifico}</em> · {tc.familia}: {traducirDato(t, c.familia)}</p>
          </div>
        </div>
      </header>

      <div className="columnas">
        <div className="col-principal">
          {enZona && (
            <section className="tarjeta">
              <h2 style={{ marginTop: 0 }}>{tc.en(catalogo.zona(enZona.codigo_distrito)?.distrito ?? '')}</h2>
              <p><InsigniaNivel nivel={enZona.nivel} /> <strong>{enZona.puntaje}/100</strong></p>
              {/* Correccion - Poll: "Excelente 88/100" iba sin explicacion; ahora dice que mide y los cortes. */}
              <p className="ayuda">{t.tarjeta.quePuntaje(enZona.puntaje)}</p>
              <DesgloseNotas notas={enZona.notas} />
              {enZona.estimado && <p className="ayuda">{t.tarjeta.estimado}</p>}
              {sembrar}
            </section>
          )}
          {!enZona && sembrar}

          <h2>{tc.cuando}</h2>
          {/* Correccion - Poll: el calendario no marcaba en que mes estamos y habia que contar los meses para saber si
              ya es buena epoca; ahora el mes actual lleva un borde y la etiqueta "Este mes". */}
          <div className="calendario" role="list">
            {t.meses.map((m, i) => {
              const si = c.meses_siembra.includes(i + 1);
              const esteMes = i === new Date().getMonth();
              return (
                <span key={m} role="listitem" className={[si ? 'mes-si' : '', esteMes ? 'mes-actual' : ''].join(' ').trim()}
                  aria-label={`${m}: ${si ? tc.buenaEpoca : tc.noRecomendado}${esteMes ? ` (${tc.esteMes.toLowerCase()})` : ''}`}>
                  {m.slice(0, 3)}
                  {si && <span aria-hidden> <Icono nombre="marca" tam={16} /></span>}
                  {esteMes && <small className="mes-actual-etiqueta" aria-hidden>{tc.esteMes}</small>}
                </span>
              );
            })}
          </div>
          <p className="ayuda">{tc.ciclo(c.ciclo_dias_min, c.ciclo_dias_max)}</p>

          <h2>{tc.necesita}</h2>
          <ul className="lista-simple">
            <li><Icono nombre="termometro" tam={18} /> {tc.req.temp(c.temp_opt_min_c, c.temp_opt_max_c)}</li>
            <li><Icono nombre="montana" tam={18} /> {tc.req.altura(num(c.altitud_min_m), num(c.altitud_max_m))}</li>
            <li><Icono nombre="lluvia" tam={18} /> {tc.req.agua(c.lluvia_opt_min_mm, c.lluvia_opt_max_mm)}</li>
            <li><Icono nombre="tierra" tam={18} /> {tc.req.ph(c.ph_opt_min, c.ph_opt_max)}</li>
            {/* Correccion - Poll: en ingles el efecto en el suelo salia en español ("Gasta mucho potasio…"). */}
            <li><Icono nombre="reciclar" tam={18} /> {traducirDato(t, c.efecto_suelo)}</li>
          </ul>

          {plagas.length > 0 && (
            <>
              <h2>{tc.plagas}</h2>
              {plagas.map((p) => (
                <details key={p.id} className="plegable">
                  <summary><Icono nombre="plaga" tam={18} /> {nombrePlaga(t, p.id, p.nombre)}</summary>
                  <FotoPlaga id={p.id} etiqueta={tc.foto} />
                  <p>{p.sintomas}</p>
                  <p><strong>{tc.comoControlar}</strong></p>
                  <ol className="lista-control">
                    <li><strong>{tc.control.cultural}</strong> {p.control.cultural.join(' ')}</li>
                    <li><strong>{tc.control.biologico}</strong> {p.control.biologico.join(' ')}</li>
                    <li><strong>{tc.control.quimico}</strong> {p.control.quimico.join(' ')}</li>
                  </ol>
                </details>
              ))}
            </>
          )}

          {rotacion && (
            <>
              <h2>{tc.despues}</h2>
              <p className="secuencia">
                <IconoCultivo id={c.id} /> {nombre} →{' '}
                {rotacion.recomendados.map((id) => catalogo.cultivo(id)).filter(Boolean).map((k, i) => (
                  <span key={k!.id}>
                    {i > 0 && ` ${tc.o} `}
                    <Link to={`/cultivo/${k!.id}${zona ? `?zona=${zona}` : ''}`}><IconoCultivo id={k!.id} /> {nombreCultivo(t, k!.id, k!.nombre)}</Link>
                  </span>
                ))}
              </p>
              <p className="ayuda">{rotacion.porque}</p>
              {rotacion.evitar.length > 0 && (
                <p className="ayuda"><Icono nombre="cruz" tam={14} /> {tc.evite} {rotacion.evitar.map((id) => nombreCultivo(t, id)).join(', ')}.</p>
              )}
            </>
          )}
        </div>

        <aside className="col-lateral">
          <h2>{tc.precio}</h2>
          {precio.cargando && <Cargando />}
          {precio.datos ? (
            <section className="tarjeta">
              <p className="precio-grande">
                {colones(precio.datos.precio)} <small>{porUnidad(t, precio.datos.unidad)}</small>
              </p>
              <Tendencia p={precio.datos} />
              {historico.datos && <GraficoLinea puntos={historico.datos} formato={colones} etiqueta={nombre} />}
              <AvisoActualizado que={t.comun.precios} cuando={precio.datos.fecha} fuente={precio.datos.fuente} />
            </section>
          ) : (
            !precio.cargando && <p>{tc.sinPrecio}</p>
          )}

          <h2>{tc.dondeMejor}</h2>
          {/* Correccion - Poll: la nota "81/100" de cada distrito no se explicaba en la ficha del cultivo. */}
          <p className="ayuda">{tc.notaDonde}</p>
          {zonas.cargando && <Cargando />}
          <ul className="lista-enlaces">
            {(zonas.datos ?? []).slice(0, 5).map((a) => (
              <li key={a.objectID}>
                <Link to={`/zona/${a.codigo_distrito}`}>
                  {/* Correccion - Poll: salia "Cartago, Cartago, Cartago" (distrito, canton y provincia con el mismo
                      nombre) y sin puntaje; ahora no repite nombres y muestra la nota de 0 a 100. */}
                  <span>{[...new Set(a.ubicacion.lvl2.split(' > ').reverse())].join(', ')} · {a.puntaje}/100</span>
                  <InsigniaNivel nivel={a.nivel} />
                </Link>
              </li>
            ))}
          </ul>

          {cursosDelCultivo.length > 0 && (
            <>
              <h2>{tc.cursos}</h2>
              <ul className="lista-enlaces">
                {cursosDelCultivo.map((k) => (
                  <li key={k.objectID}>
                    <a href={k.url} target="_blank" rel="noreferrer">
                      <span><Icono nombre="cursos" tam={18} /> {k.titulo}</span>
                      {/* Correccion - Poll: sin horas se veia " · h" suelto. */}
                      <small>{k.institucion}{k.duracion_horas ? ` · ${k.duracion_horas} h` : ''}</small>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </>
  );
}

export default function Cultivo() {
  const { t } = usePreferencias();
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  // Correccion - Poll: sin senal la ficha del cultivo fallaba aunque se hubiera visto antes; ahora usa la copia guardada.
  const cultivo = useCargar(() => algolia.cultivo(id), [id], `tf-copia-cultivo-${id}`);
  if (cultivo.cargando) return <Cargando />;
  if (cultivo.error) return <ErrorCarga mensaje={cultivo.error} reintentar={cultivo.recargar} />;
  if (!cultivo.datos) return <Vacio icono={<Icono nombre="sembrar" tam={48} />} titulo={t.cultivo.noExiste}><Link className="boton" to="/">{t.comun.irInicio}</Link></Vacio>;
  return <Contenido c={cultivo.datos} zona={params.get('zona')} />;
}
