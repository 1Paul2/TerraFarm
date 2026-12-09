// Revisión "Antes de sembrar": junta todo lo que la app sabe de la finca, la zona y el cultivo, y lo muestra como una
// lista de puntos con su estado. Los puntos con "Ojo" informan, pero no impiden sembrar: la decisión es del agricultor.
// La única regla que frena de verdad (que la siembra quepa en la finca) la revisa el formulario al guardar.
import { Link } from 'react-router-dom';
import { useT } from '../contexto/PreferenciasContext';
import type { Textos } from '../idiomas';
import { textoMotivo } from './ListaSugerencias';
import type { Motivo } from '../logica/recomendacion';
import { algolia } from '../servicios/algolia';
import { pedirPronostico, aproximar, type Pronostico } from '../servicios/tiempo';
import type { Finca, RegistroAlerta, RegistroAptitud, RegistroCultivo, RegistroPrecio, RegistroSiembraZona } from '../tipos';
import { colones, fuentesDeAgua, hoy, nombreCultivo, porUnidad, useCargar } from '../utilidades';
import { formatoHa } from './CampoArea';
import { Icono, type NombreIcono } from './Iconos';
import InsigniaNivel from './InsigniaNivel';

export type EstadoPunto = 'ok' | 'ojo' | 'info' | 'cargando';

export interface PuntoRevision {
  id: string;
  estado: EstadoPunto;
  titulo: string;
  texto: string;
  enlace?: { a: string; texto: string };
}

/** Hectáreas de un cultivo en el distrito desde las que se avisa que puede haber mucha oferta (igual que en Zona). */
export const HA_MUCHA_OFERTA = 20;
/** Lluvia de un día desde la que se considera aguacero fuerte para una siembra recién hecha (mm). */
export const MM_AGUACERO = 25;
/** Lluvia por día de ciclo desde la que un cultivo se considera de mucha agua (solo el arroz pasa este corte). */
export const MM_DIA_EXIGENTE = 7.5;

/** "mayo, septiembre y noviembre" en el idioma de la app. */
export function unirLista(locale: string, items: string[]): string {
  if (items.length < 2) return items.join('');
  const y = locale.startsWith('en') ? ' and ' : ' y ';
  return `${items.slice(0, -1).join(', ')}${y}${items[items.length - 1]}`;
}

/** ¿El cultivo necesita mucha agua? Lluvia mínima del ciclo repartida en los días del ciclo. */
export function necesitaMuchaAgua(c: Pick<RegistroCultivo, 'lluvia_opt_min_mm' | 'ciclo_dias_min' | 'ciclo_dias_max'>): boolean {
  const dias = (c.ciclo_dias_min + c.ciclo_dias_max) / 2;
  return dias > 0 && c.lluvia_opt_min_mm / dias >= MM_DIA_EXIGENTE;
}

/** Avisos que siguen vigentes hoy (sin fecha de fin o con fin desde hoy). */
export function avisosVigentes(alertas: RegistroAlerta[], dia = hoy()): RegistroAlerta[] {
  return alertas.filter((a) => !a.fin || a.fin.slice(0, 10) >= dia);
}

interface Entrada {
  t: Textos;
  cultivo: RegistroCultivo;
  finca: Finca;
  distrito: string;                  // nombre del distrito de la finca
  zonaVista: string | null;          // nombre del distrito de la recomendación que vio (si es otro)
  aptitud: RegistroAptitud[] | null; // null = cargando
  altitud: number | null | undefined; // altura media del distrito (m); undefined = cargando, null = sin dato
  fechaSiembra: string;
  alertas: { datos: RegistroAlerta[] | null; error: boolean };
  pronostico: { datos: Pronostico | null; error: boolean } | null; // null = no aplica (siembra de días pasados)
  vecinos: { datos: RegistroSiembraZona[] | null; error: boolean };
  precio: RegistroPrecio | null;
  ocupado: number;
  libre: number;
  anterior: string | null;           // cultivo de la siembra anterior en esta finca
  advertencia: Motivo | null;        // por qué no conviene después del anterior
}

/** Arma los puntos de la revisión. Es una función pura: no carga nada, solo decide con lo que recibe. */
export function revisarSiembra(e: Entrada): PuntoRevision[] {
  const { t, cultivo, finca } = e;
  const tr = t.siembra.revision;
  const nombre = nombreCultivo(t, cultivo.id, cultivo.nombre);
  const minus = nombre.toLowerCase();
  const puntos: PuntoRevision[] = [];
  const cargando = (id: string, titulo: string): PuntoRevision => ({ id, estado: 'cargando', titulo, texto: tr.revisando });

  // 1. Zona: el puntaje del cultivo en el distrito de la finca (no en el que la persona estaba mirando).
  const verPorque = { a: `/cultivo/${cultivo.id}?zona=${finca.codigo_distrito}`, texto: tr.zona.verPorque };
  const otra = e.zonaVista ? ` ${tr.zona.otraZona(e.zonaVista, e.distrito)}` : '';
  if (!e.aptitud) puntos.push(cargando('zona', tr.zona.titulo));
  else {
    const a = e.aptitud.find((x) => x.cultivo_id === cultivo.id);
    if (!a) puntos.push({ id: 'zona', estado: 'info', titulo: tr.zona.titulo, texto: tr.zona.sinDato(e.distrito) + otra });
    else if (a.nivel === 'descartado') {
      puntos.push({ id: 'zona', estado: 'ojo', titulo: tr.zona.titulo, texto: tr.zona.descartado(nombre, e.distrito, a.motivo_descarte ?? '') + otra, enlace: verPorque });
    } else {
      const bien = a.nivel === 'excelente' || a.nivel === 'bueno';
      const texto = (bien ? tr.zona.bien : tr.zona.mal)(nombre, e.distrito, a.puntaje, t.niveles[a.nivel].toLowerCase());
      puntos.push({ id: 'zona', estado: bien ? 'ok' : 'ojo', titulo: tr.zona.titulo, texto: texto + (a.estimado ? ` ${tr.zona.estimado}` : '') + otra, enlace: bien ? undefined : verPorque });
    }
  }

  // 1b. Altura: la del distrito contra la que pide el cultivo. Es independiente del puntaje (que en algunos distritos es
  // una estimacion) y avisa de lo mas obvio, como arroz a 1 400 m.
  if (e.altitud === undefined) puntos.push(cargando('altura', tr.altura.titulo));
  else if (e.altitud !== null) {
    const alt = Math.round(e.altitud / 50) * 50;
    const n = (x: number) => x.toLocaleString(t.locale);
    const dentro = e.altitud >= cultivo.altitud_min_m && e.altitud <= cultivo.altitud_max_m;
    puntos.push({
      id: 'altura', estado: dentro ? 'ok' : 'ojo', titulo: tr.altura.titulo,
      texto: (dentro ? tr.altura.bien : tr.altura.mal)(n(alt), nombre, n(cultivo.altitud_min_m), n(cultivo.altitud_max_m)),
    });
  }

  // 2. Época: el mes de la fecha de siembra contra el calendario MAG/INTA del cultivo.
  const meses = cultivo.meses_siembra;
  const mesSiembra = Number(e.fechaSiembra.slice(5, 7));
  // Con la fecha borrada en el campo no hay mes que revisar: se omite el punto (el formulario igual pide la fecha).
  if (!(mesSiembra >= 1 && mesSiembra <= 12)) { /* sin fecha */ }
  else if (meses.length >= 12) puntos.push({ id: 'epoca', estado: 'ok', titulo: tr.epoca.titulo, texto: tr.epoca.todoElAno });
  else if (!meses.length) puntos.push({ id: 'epoca', estado: 'info', titulo: tr.epoca.titulo, texto: tr.epoca.sinCalendario });
  else if (meses.includes(mesSiembra)) puntos.push({ id: 'epoca', estado: 'ok', titulo: tr.epoca.titulo, texto: tr.epoca.bien(t.meses[mesSiembra - 1]) });
  else {
    const lista = unirLista(t.locale, [...meses].sort((x, y) => x - y).map((m) => t.meses[m - 1]));
    puntos.push({ id: 'epoca', estado: 'ojo', titulo: tr.epoca.titulo, texto: tr.epoca.mal(t.meses[mesSiembra - 1], lista) });
  }

  // 3. Avisos oficiales (CNE e IMN) del distrito de la finca.
  const verAvisos = { a: '/alertas?ver=alertas', texto: tr.avisos.ver };
  if (e.alertas.error) puntos.push({ id: 'avisos', estado: 'info', titulo: tr.avisos.titulo, texto: tr.avisos.error });
  else if (!e.alertas.datos) puntos.push(cargando('avisos', tr.avisos.titulo));
  else {
    const vigentes = avisosVigentes(e.alertas.datos);
    const serios = vigentes.filter((a) => a.nivel !== 'verde');
    const titulos = (v: RegistroAlerta[]) => unirLista(t.locale, v.slice(0, 2).map((a) => `«${a.titulo}»`));
    if (serios.length) puntos.push({ id: 'avisos', estado: 'ojo', titulo: tr.avisos.titulo, texto: tr.avisos.hay(titulos(serios)), enlace: verAvisos });
    else if (vigentes.length) puntos.push({ id: 'avisos', estado: 'info', titulo: tr.avisos.titulo, texto: tr.avisos.verde(titulos(vigentes)), enlace: verAvisos });
    else puntos.push({ id: 'avisos', estado: 'ok', titulo: tr.avisos.titulo, texto: tr.avisos.ninguno });
  }

  // 4. Próximos días: solo si siembra hoy (para una siembra de días pasados el pronóstico ya no sirve).
  const soloLluvia = !finca.riego && fuentesDeAgua(finca).every((f) => f === 'lluvia');
  if (e.pronostico) {
    if (e.pronostico.error) puntos.push({ id: 'tiempo', estado: 'info', titulo: tr.tiempo.titulo, texto: tr.tiempo.error });
    else if (!e.pronostico.datos) puntos.push(cargando('tiempo', tr.tiempo.titulo));
    else {
      const dias = e.pronostico.datos.dias.slice(0, 3);
      const fuerte = dias.findIndex((d) => (d.lluviaMm ?? 0) >= MM_AGUACERO);
      const total = Math.round(dias.reduce((s, d) => s + (d.lluviaMm ?? 0), 0));
      if (fuerte >= 0) {
        const d = dias[fuerte];
        const cuando = fuerte === 0 ? tr.tiempo.hoy : fuerte === 1 ? tr.tiempo.manana : tr.tiempo.elDia(new Date(`${d.fecha}T12:00`).toLocaleDateString(t.locale, { weekday: 'long' }));
        puntos.push({ id: 'tiempo', estado: 'ojo', titulo: tr.tiempo.titulo, texto: tr.tiempo.fuerte(Math.round(d.lluviaMm ?? 0), cuando) });
      } else if (total < 2 && soloLluvia) puntos.push({ id: 'tiempo', estado: 'ojo', titulo: tr.tiempo.titulo, texto: tr.tiempo.seco });
      else puntos.push({ id: 'tiempo', estado: 'ok', titulo: tr.tiempo.titulo, texto: tr.tiempo.bien(total) });
    }
  }

  // 5. Espacio libre en la finca (la regla dura se revisa al guardar; aquí se avisa antes de escribir el área).
  const ha = (n: number) => formatoHa(n, t.locale);
  if (e.libre <= 0) puntos.push({ id: 'espacio', estado: 'ojo', titulo: tr.espacio.titulo, texto: tr.espacio.lleno(ha(e.ocupado), ha(finca.area_ha)) });
  else puntos.push({ id: 'espacio', estado: 'ok', titulo: tr.espacio.titulo, texto: tr.espacio.bien(ha(e.libre), ha(finca.area_ha), e.libre === 1) });

  // 6. Rotación con la siembra anterior de esta finca.
  if (!e.anterior) puntos.push({ id: 'rotacion', estado: 'info', titulo: tr.rotacion.titulo, texto: tr.rotacion.primera });
  else {
    const previo = nombreCultivo(t, e.anterior).toLowerCase();
    if (e.advertencia) puntos.push({ id: 'rotacion', estado: 'ojo', titulo: tr.rotacion.titulo, texto: tr.rotacion.mal(textoMotivo(t, e.advertencia)) });
    else if (e.anterior === cultivo.id) puntos.push({ id: 'rotacion', estado: 'ojo', titulo: tr.rotacion.titulo, texto: tr.rotacion.mismo(minus) });
    else puntos.push({ id: 'rotacion', estado: 'ok', titulo: tr.rotacion.titulo, texto: tr.rotacion.bien(previo) });
  }

  // 7. Agua: de dónde saca agua la finca contra lo que pide el cultivo.
  if (soloLluvia && necesitaMuchaAgua(cultivo)) puntos.push({ id: 'agua', estado: 'ojo', titulo: tr.agua.titulo, texto: tr.agua.exigente(nombre) });
  else if (soloLluvia) puntos.push({ id: 'agua', estado: 'info', titulo: tr.agua.titulo, texto: t.siembra.consejos.soloLluvia });
  else puntos.push({ id: 'agua', estado: 'ok', titulo: tr.agua.titulo, texto: tr.agua.bien });

  // 8. Lo que ya sembraron los vecinos del distrito (si todos cosechan a la vez, baja el precio).
  if (e.vecinos.error) puntos.push({ id: 'vecinos', estado: 'info', titulo: tr.vecinos.titulo, texto: tr.vecinos.error });
  else if (!e.vecinos.datos) puntos.push(cargando('vecinos', tr.vecinos.titulo));
  else {
    const v = e.vecinos.datos.find((s) => s.cultivo_id === cultivo.id);
    const haV = (n: number) => n.toLocaleString(t.locale, { maximumFractionDigits: 1 });
    if (v && v.hectareas >= HA_MUCHA_OFERTA) puntos.push({ id: 'vecinos', estado: 'ojo', titulo: tr.vecinos.titulo, texto: tr.vecinos.muchos(minus, haV(v.hectareas)) });
    else if (v) puntos.push({ id: 'vecinos', estado: 'ok', titulo: tr.vecinos.titulo, texto: tr.vecinos.pocos(minus, haV(v.hectareas)) });
    else puntos.push({ id: 'vecinos', estado: 'ok', titulo: tr.vecinos.titulo, texto: tr.vecinos.ninguno(minus) });
  }

  // 9. Precio de hoy (dato, no aviso: el precio de hoy no dice cuánto valdrá a la cosecha).
  if (e.precio) {
    const p = e.precio;
    const pct = p.precio_anterior ? Math.abs(Math.round(((p.precio - p.precio_anterior) / p.precio_anterior) * 100)) : 0;
    const cambio = p.tendencia === 'sube' ? tr.precio.sube(pct) : p.tendencia === 'baja' ? tr.precio.baja(pct) : '';
    puntos.push({ id: 'precio', estado: 'info', titulo: tr.precio.titulo, texto: tr.precio.texto(colones(p.precio), porUnidad(t, p.unidad), cambio), enlace: { a: `/cultivo/${cultivo.id}`, texto: tr.precio.ver } });
  }

  return puntos;
}

/** Carga lo que falta (avisos, pronóstico, vecinos y precio) y arma la revisión. */
// `punto`: coordenadas del distrito de la finca; undefined mientras carga la lista de lugares, null si no se encontró.
export function useRevisionSiembra(e: Omit<Entrada, 't' | 'alertas' | 'pronostico' | 'vecinos' | 'precio' | 'altitud'> & { punto: { lat: number; lng: number } | null | undefined }): PuntoRevision[] {
  const t = useT();
  const codigo = e.finca.codigo_distrito;
  const alertas = useCargar(() => algolia.alertas(codigo), [codigo], `tf-copia-alertas-${codigo}`);
  const vecinos = useCargar(() => algolia.siembrasZona(codigo), [codigo], `tf-copia-vecinos-${codigo}`);
  const precio = useCargar(() => algolia.precioDeCultivo(e.cultivo.id), [e.cultivo.id]);
  const zona = useCargar(() => algolia.zona(codigo), [codigo]);
  const siembraHoy = e.fechaSiembra === hoy();
  const lat = e.punto ? aproximar(e.punto.lat) : null;
  const lng = e.punto ? aproximar(e.punto.lng) : null;
  const pronostico = useCargar(
    () => (siembraHoy && lat != null && lng != null ? pedirPronostico(lat, lng) : Promise.resolve(null)),
    [siembraHoy, lat, lng],
  );
  return revisarSiembra({
    ...e,
    t,
    alertas: { datos: alertas.datos, error: !!alertas.error && !alertas.datos },
    vecinos: { datos: vecinos.datos, error: !!vecinos.error && !vecinos.datos },
    // Mientras carga la lista de lugares el pronóstico queda "revisando"; si el distrito no tiene coordenadas, no se puede.
    pronostico: !siembraHoy ? null : { datos: pronostico.datos, error: !!pronostico.error || e.punto === null },
    precio: precio.datos ?? null,
    altitud: zona.cargando ? undefined : zona.datos?.altitud_m ?? null,
  });
}

const ICONO: Record<EstadoPunto, NombreIcono> = { ok: 'check', ojo: 'alertas', info: 'pregunta', cargando: 'reloj' };

/** La lista "Antes de sembrar", con un resumen arriba. */
export default function RevisionSiembra({ puntos, aptitud }: { puntos: PuntoRevision[]; aptitud?: RegistroAptitud }) {
  const t = useT();
  const tr = t.siembra.revision;
  const ojos = puntos.filter((p) => p.estado === 'ojo').length;
  const cargando = puntos.some((p) => p.estado === 'cargando');
  const resumen = ojos ? tr.paraRevisar(ojos) : cargando ? tr.revisando : tr.todoBien;
  return (
    <section className="tarjeta revision-siembra" aria-labelledby="revision-titulo">
      <div className="revision-cabecera">
        <h2 id="revision-titulo">{tr.titulo}</h2>
        {aptitud && aptitud.nivel !== 'descartado' && <InsigniaNivel nivel={aptitud.nivel} />}
      </div>
      <p className={`revision-resumen${ojos ? ' revision-resumen-ojo' : ''}`} role="status">{resumen}</p>
      <ul className="revision-lista">
        {puntos.map((p) => (
          <li key={p.id} className={`revision-punto revision-${p.estado}`}>
            <span className="revision-icono" aria-hidden><Icono nombre={ICONO[p.estado]} tam={18} /></span>
            <div>
              <strong>
                <span className="oculto">{tr.estado[p.estado]}: </span>
                {p.titulo}
              </strong>
              <p>
                {p.texto}
                {p.enlace && <> <Link to={p.enlace.a}>{p.enlace.texto}</Link></>}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
