// Cola de reportes hechos sin señal. Se guardan en el celular y se envían solos
// cuando vuelve la conexión.
//
// Cada reporte recuerda de qué cuenta es (`dueno`). Si en el mismo teléfono se cierra sesión y entra otra
// persona, los reportes de la primera NO se envían con el nombre de la segunda: esperan a que vuelva su dueño.
import type { CodigoError } from '../errores';
import { datos } from '../servicios/supabase';
import { guardar, leer } from '../servicios/almacen';
import type { ReportePlaga } from '../tipos';

export type Reporte = Omit<ReportePlaga, 'id' | 'usuario_id' | 'estado'>;
/** `id` es solo del teléfono (para corregir o borrar uno); `motivo` dice por qué el servidor lo rechazó. */
export type ReporteEnCola = Reporte & { id: string; dueno?: string; fallos?: number; motivo?: CodigoError };
const CLAVE = 'tf-cola-reportes';
const MAX_FALLOS = 5;
/** Reportes que el servidor rechazó varias veces: se guardan aquí para no perderlos. */
const CLAVE_RECHAZADOS = 'tf-cola-rechazados';

const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Correccion - Poll: los reportes guardados no tenian id, asi que no se podia corregir ni borrar uno solo. Los que
// quedaron de antes reciben uno la primera vez que se leen.
function lista(clave: string): ReporteEnCola[] {
  const l = leer<(Omit<ReporteEnCola, 'id'> & { id?: string })[]>(clave, []);
  if (l.every((r) => r.id)) return l as ReporteEnCola[];
  const conId = l.map((r) => ({ ...r, id: r.id ?? nuevoId() }));
  guardar(clave, conId);
  return conId;
}
const todos = () => lista(CLAVE);
const rechazadosTodos = () => lista(CLAVE_RECHAZADOS);
const avisarCambio = () => window.dispatchEvent(new Event('tf-cola'));
/** Lo que se envía a la base: sin los datos que son solo del teléfono. */
const paraEnviar = ({ id: _id, dueno: _dueno, fallos: _fallos, motivo: _motivo, ...reporte }: ReporteEnCola): Reporte => reporte;
const esSinSenal = (e: unknown) => (e as { codigo?: string })?.codigo === 'sin_conexion' || !navigator.onLine;
const motivoDe = (e: unknown): CodigoError => ((e as { codigo?: CodigoError })?.codigo ?? 'servidor');
/** Los reportes viejos (de antes de guardar el dueño) cuentan para quien tenga la sesión abierta. */
const esDe = (r: ReporteEnCola, dueno: string) => !r.dueno || r.dueno === dueno;

export const cola = {
  /** Reportes sin enviar de esa cuenta (sin cuenta: ninguno). */
  pendientes: (dueno?: string | null): ReporteEnCola[] => (dueno ? todos().filter((r) => esDe(r, dueno)) : []),

  /** Reportes de esa cuenta que el servidor rechazó varias veces, con el motivo. */
  rechazados: (dueno?: string | null): ReporteEnCola[] => (dueno ? rechazadosTodos().filter((r) => esDe(r, dueno)) : []),

  /** Un reporte guardado (pendiente o rechazado) de esa cuenta, para corregirlo. */
  buscar: (id: string, dueno: string): ReporteEnCola | undefined =>
    [...todos(), ...rechazadosTodos()].find((r) => r.id === id && esDe(r, dueno)),

  agregar: (r: Reporte, dueno: string) => {
    guardar(CLAVE, [...todos(), { ...r, id: nuevoId(), dueno }]);
    avisarCambio();
  },

  /** Borra un reporte guardado, esté pendiente o rechazado. */
  quitar: (id: string) => {
    guardar(CLAVE, todos().filter((r) => r.id !== id));
    guardar(CLAVE_RECHAZADOS, rechazadosTodos().filter((r) => r.id !== id));
    avisarCambio();
  },

  /**
   * Vuelve a enviar un reporte rechazado. Si se envía, sale de la lista; si falta señal, pasa a los pendientes para
   * enviarse solo; si el servidor lo rechaza otra vez, queda con el motivo nuevo.
   */
  reenviar: async (id: string, dueno: string): Promise<'enviado' | 'en_cola' | CodigoError> => {
    const r = rechazadosTodos().find((x) => x.id === id && esDe(x, dueno));
    if (!r) return 'servidor';
    try {
      await datos.reportarPlaga(paraEnviar(r));
      cola.quitar(id);
      return 'enviado';
    } catch (e) {
      if (esSinSenal(e)) {
        guardar(CLAVE_RECHAZADOS, rechazadosTodos().filter((x) => x.id !== id));
        guardar(CLAVE, [...todos(), { ...r, fallos: 0, motivo: undefined }]);
        avisarCambio();
        return 'en_cola';
      }
      const motivo = motivoDe(e);
      guardar(CLAVE_RECHAZADOS, rechazadosTodos().map((x) => (x.id === id ? { ...x, motivo } : x)));
      avisarCambio();
      return motivo;
    }
  },

  // Correccion - Poll: antes se enviaba toda la cola con la sesion que estuviera abierta, asi que si otra persona
  // entraba en el mismo telefono, los reportes pendientes salian a su nombre. Ahora solo se envian los del dueño.
  /** Intenta enviar lo pendiente de esa cuenta; lo que falle (o sea de otra cuenta) se queda en la cola. */
  enviar: async (dueno: string): Promise<{ enviados: number; rechazados: number }> => {
    const quedan: ReporteEnCola[] = [];
    let enviados = 0;
    let rechazados = 0;
    for (const r of todos()) {
      if (!esDe(r, dueno)) {
        quedan.push(r);
        continue;
      }
      const fallos = r.fallos ?? 0;
      const reporte = paraEnviar(r); // `id`, `dueno` y `fallos` son solo del teléfono: no van a la base
      try {
        await datos.reportarPlaga(reporte);
        enviados++;
      } catch (e) {
        // Correccion - Poll: un reporte que el servidor rechazaba (no por falta de senal) se reintentaba para siempre
        // en cada vuelta de la senal. Ahora la falta de senal no cuenta, y tras 5 rechazos del servidor se deja.
        const sinSenal = esSinSenal(e);
        if (sinSenal || fallos + 1 < MAX_FALLOS) quedan.push({ ...r, fallos: sinSenal ? fallos : fallos + 1 });
        else {
          // Correccion - Poll: tras 5 rechazos el reporte se borraba sin avisar; ahora se guarda aparte con el motivo
          // y se puede corregir o volver a enviar desde Mi finca.
          console.error('Reporte rechazado varias veces por el servidor', reporte, e);
          guardar(CLAVE_RECHAZADOS, [...rechazadosTodos(), { ...r, motivo: motivoDe(e) }]);
          rechazados++;
        }
      }
    }
    guardar(CLAVE, quedan);
    if (enviados || rechazados) avisarCambio();
    return { enviados, rechazados };
  },
};
