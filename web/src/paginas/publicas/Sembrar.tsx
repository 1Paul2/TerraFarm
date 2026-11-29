import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import AvisoActualizado from '../../componentes/AvisoActualizado';
import { Cargando, ErrorCarga } from '../../componentes/Estados';
import { Icono } from '../../componentes/Iconos';
import SeccionFondo from '../../componentes/SeccionFondo';
import MapaUbicacion from '../../componentes/MapaUbicacion';
import { PronosticoZona } from '../../componentes/Pronostico';
import SelectorUbicacion, { useSeleccionUbicacion } from '../../componentes/SelectorUbicacion';
import TarjetaCultivo from '../../componentes/TarjetaCultivo';
import CultivosPorTemporada from '../../componentes/CultivosPorTemporada';
import { useT } from '../../contexto/PreferenciasContext';
import { algolia, catalogo } from '../../servicios/algolia';
import { useCargar, useMedio, useZonaElegida } from '../../utilidades';

/** Módulo Sembrar: elegir la finca (mapa o lista) y ver qué cultivos se dan mejor ahí. */
export default function Sembrar() {
  const t = useT();
  const [codigo, setCodigo] = useZonaElegida();
  const zona = codigo ? catalogo.zona(codigo) : undefined; // datos de ejemplo (solo algunos distritos)

  // Mapa y lista comparten la misma selección. Al elegir un distrito, la página baja sola al
  // resultado y el foco pasa al título (en celular el resultado queda fuera de la pantalla).
  const desplazar = useRef(false);
  const elegir = (c: string | null) => {
    if (c) desplazar.current = true;
    setCodigo(c);
  };
  const sel = useSeleccionUbicacion(codigo, elegir);
  const lugar = sel.lista.find((u) => u.codigo_distrito === codigo) ?? zona;
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!desplazar.current || !lugar) return;
    desplazar.current = false;
    const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Primero se ve el acercamiento del mapa al distrito (450 ms) y luego baja al resultado.
    const reloj = setTimeout(() => {
      titulo.current?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
      titulo.current?.focus({ preventScroll: true });
    }, suave ? 900 : 0);
    return () => clearTimeout(reloj);
  }, [codigo, lugar]);
  // Correccion - Poll: sin senal la lista de cultivos fallaba aunque se hubiera visto antes; ahora usa la copia guardada.
  const aptitud = useCargar(() => (codigo ? algolia.aptitudDeZona(codigo) : Promise.resolve([])), [codigo], codigo ? `tf-copia-aptitud-${codigo}` : undefined);
  const alertas = useCargar(() => (codigo ? algolia.alertas(codigo) : Promise.resolve([])), [codigo]);

  const lista = aptitud.datos ?? [];
  const buenos = lista.filter((a) => a.nivel === 'excelente' || a.nivel === 'bueno');
  const otros = lista.filter((a) => a.nivel === 'no_recomendado' || a.nivel === 'descartado');
  // Mismo corte que el menú de arriba: desde 900 px de ancho se considera computadora.
  const esComputadora = useMedio('(min-width: 900px)');

  return (
    <>
      <section className="portada con-mapa">
        <img className="portada-foto" src="./imagenes/cr-colinas.jpg" alt="" aria-hidden />
        <div className="portada-texto">
          <span className="portada-sello"><Icono nombre="globo" tam={16} /> NASA Space Apps · Costa Rica</span>
          <h1>{t.inicio.titulo}</h1>
          <p>{t.inicio.subtitulo}</p>
        </div>
        <MapaUbicacion s={sel} />
        <SelectorUbicacion valor={codigo} alCambiar={elegir} seleccion={sel} conGps conMapa />
      </section>

      {codigo && lugar && (
        <section className="escenario">
          <div className="escenario-fondo" aria-hidden>
            <img className="escenario-foto" src="./imagenes/cr-campos.jpg" alt="" loading="lazy" />
          </div>
          {(alertas.datos ?? []).map((a) => (
            <Link key={a.objectID} to="/alertas?ver=alertas" className={`alerta-corta alerta-${a.nivel}`}>
              <Icono nombre="alertas" tam={18} /> <strong>{a.titulo}</strong>
            </Link>
          ))}

          <div className="titulo-seccion">
            <h2 ref={titulo} tabIndex={-1} className="titulo-resultado">
              {t.inicio.mejores(lugar.distrito)}
              <small>{lugar.canton}, {lugar.provincia}</small>
            </h2>
            {zona && (
              <Link to={`/zona/${codigo}`} className="boton boton-secundario boton-pequeno">
                {t.inicio.verZona} →
              </Link>
            )}
          </div>
          {zona ? <AvisoActualizado cuando={zona.actualizado} /> : <p className="aviso">{t.inicio.sinDatos(lugar.distrito)}</p>}

          {aptitud.cargando && <Cargando texto={t.inicio.buscando} />}
          {aptitud.error && <ErrorCarga mensaje={aptitud.error} reintentar={aptitud.recargar} />}

          {/* Correccion - Poll: la lista no tomaba en cuenta el mes de hoy (salian primero cultivos que se siembran
              dentro de medio año). Ahora se puede ver lo que se siembra ahora o todos los cultivos. */}
          <CultivosPorTemporada
            cultivos={buenos}
            alFinal={
              <Link to={`/zona/${codigo}`} className="tarjeta tarjeta-cta">
                <img src="./imagenes/fondos/satelite.jpg" alt="" aria-hidden loading="lazy" />
                <span className="tarjeta-cta-texto">
                  <Icono nombre="mapa" tam={28} />
                  <strong>{t.inicio.cta.titulo(lugar.distrito)}</strong>
                  <span>{t.inicio.cta.texto}</span>
                  <span className="tarjeta-cta-boton">{t.inicio.verZona} →</span>
                </span>
              </Link>
            }
          />
          {zona && !aptitud.cargando && buenos.length === 0 && <p>{t.inicio.ninguno}</p>}

          {/* El tiempo del distrito elegido: aparece solo al elegir provincia, cantón y distrito.
              Correccion - Poll: en el telefono la pagina quedaba muy cargada con el pronostico debajo de los cultivos;
              ahora solo sale en computadora (en el telefono el tiempo esta en la pestana "Tiempo"). */}
          {esComputadora && <PronosticoZona codigo={codigo} />}

          {otros.length > 0 && (
            <details className="plegable">
              <summary>{t.inicio.noConviene(otros.length)}</summary>
              <div className="lista-tarjetas rejilla-productos">
                {otros.map((a) => <TarjetaCultivo key={a.objectID} a={a} />)}
              </div>
            </details>
          )}
        </section>
      )}

      <SeccionFondo foto="cafetal" titulo={t.fondos.cafetal.titulo} etiquetaCredito={t.fondos.credito} alto="bajo">
        <p>{t.fondos.cafetal.texto}</p>
      </SeccionFondo>
    </>
  );
}
