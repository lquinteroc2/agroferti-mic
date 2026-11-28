/**
 * Buscador general de la app (28 de noviembre de 2026). Busca en el teléfono, sin servidor y sin
 * internet: cómo hacer cada cosa en la app, los lotes, el glosario, los fertilizantes con precio del
 * DANE y los productos de la persona. Entiende preguntas escritas como se hablan ("¿cómo registro una
 * aplicación?"): ignora palabras como "cómo", "el" o "una" y compara por la raíz de cada palabra
 * ("registro" encuentra "registrar"). No responde nada que no esté escrito en la app.
 */
import type { IdPaso } from './avance.ts';
import { buscarEnGlosario, normalizarBusqueda, type TerminoGlosario } from './glosario.ts';
import { filtrarCatalogo, type FertilizanteReferencia } from './referencias.ts';

export type DestinoAtajo =
  | { tipo: 'pantalla'; vista: 'inicio' | 'nuevo' | 'productos' | 'catalogo' | 'glosario' | 'ayuda' | 'cuenta' | 'informe-general' }
  /** Un paso de la ficha del lote (se elige el lote). */
  | { tipo: 'paso'; paso: IdPaso }
  /** El informe de un lote (se elige el lote). */
  | { tipo: 'informe' };

export interface Atajo { id: string; titulo: string; texto: string; claves: string; destino: DestinoAtajo }

/** Cómo hacer cada cosa en la app y a dónde lleva. `claves`: palabras con que la gente lo pregunta. */
export const ATAJOS: ReadonlyArray<Atajo> = [
  { id: 'crear-lote', titulo: 'Crear un lote', texto: 'Registra el terreno: nombre, área, fecha de siembra y ubicación.', claves: 'crear nuevo agregar lote terreno finca parcela', destino: { tipo: 'pantalla', vista: 'nuevo' } },
  { id: 'ver-lotes', titulo: 'Ver mis lotes', texto: 'Todos tus lotes, con lo que le falta a cada uno y las tareas pendientes.', claves: 'lotes terrenos fincas parcelas inicio tareas pendientes', destino: { tipo: 'pantalla', vista: 'inicio' } },
  { id: 'analisis', titulo: 'Registrar el análisis de suelo', texto: 'Paso 2 del lote: adjunta el informe del laboratorio (PDF o foto) o copia sus resultados.', claves: 'registrar agregar subir leer analisis suelo laboratorio informe pdf foto archivo resultados', destino: { tipo: 'paso', paso: 'analisis' } },
  { id: 'plan', titulo: 'Preparar el plan de fertilización', texto: 'Paso 3: la app propone las metas y los fertilizantes, y calcula cuántos kilos y bultos comprar y cuánto cuestan.', claves: 'plan fertilizacion fertilizar abonar abono propuesta metas cuanto comprar bultos kilos costo cuesta valor plata recomendacion', destino: { tipo: 'paso', paso: 'plan' } },
  { id: 'aprobar', titulo: 'Revisar y aprobar el plan', texto: 'Paso 3: al final del plan, márcalo como revisado (idealmente con tu asistente técnico) y después apruébalo.', claves: 'revisar revisado aprobar aprobado estado plan asistente tecnico', destino: { tipo: 'paso', paso: 'plan' } },
  { id: 'aplicacion', titulo: 'Registrar una aplicación', texto: 'Paso 4: anota cada vez que aplicas un producto del plan aprobado; la app lo compara con lo planeado.', claves: 'registrar anotar aplicacion aplique aplicar aplicado abone avance seguimiento', destino: { tipo: 'paso', paso: 'aplicar' } },
  { id: 'observacion', titulo: 'Anotar una observación o una tarea', texto: 'Paso 4: lo que ves en el lote (plagas, cómo nació) y lo que falta por hacer, con su fecha.', claves: 'observacion nota anotar tarea pendiente recordatorio plaga enfermedad seguimiento', destino: { tipo: 'paso', paso: 'aplicar' } },
  { id: 'cerrar-ciclo', titulo: 'Cerrar el ciclo al cosechar', texto: 'Paso 5: guarda el cultivo en el historial del lote y empieza el siguiente sin perder nada.', claves: 'cerrar ciclo cosecha cosechar historial cultivo anterior terminar', destino: { tipo: 'paso', paso: 'cosechar' } },
  { id: 'editar-lote', titulo: 'Cambiar o eliminar los datos del lote', texto: 'Paso 1: «Editar información» para corregir el área, la siembra, el departamento o la zona.', claves: 'editar cambiar corregir eliminar borrar lote area zona departamento siembra fecha', destino: { tipo: 'paso', paso: 'lote' } },
  { id: 'informe', titulo: 'Informe del lote en PDF', texto: 'Resumen del lote para imprimir o guardar en PDF: análisis, plan aprobado, lo aplicado y el seguimiento.', claves: 'informe pdf imprimir reporte resumen descargar', destino: { tipo: 'informe' } },
  { id: 'informe-todos', titulo: 'Informe de todos los lotes (PDF)', texto: 'El informe de cada lote, con una tabla de resumen al inicio.', claves: 'informe todos lotes pdf imprimir reporte general', destino: { tipo: 'pantalla', vista: 'informe-general' } },
  { id: 'fertilizantes', titulo: 'Buscar fertilizantes con precio', texto: 'Los fertilizantes con registro ICA que tienen precio del DANE; se agregan a Mis productos con un toque.', claves: 'buscar fertilizantes catalogo ica precio precios dane sipsa mercado', destino: { tipo: 'pantalla', vista: 'catalogo' } },
  { id: 'productos', titulo: 'Mis productos', texto: 'Los fertilizantes que usas, con su composición y su precio. Puedes escribir el precio del almacén.', claves: 'productos producto agregar etiqueta precio almacen bulto', destino: { tipo: 'pantalla', vista: 'productos' } },
  { id: 'cuenta', titulo: 'Mi cuenta y sincronización', texto: 'Revisa si tus datos están en la nube, cierra sesión o borra tus datos.', claves: 'cuenta sincronizar sincronizacion nube respaldo cerrar sesion salir borrar datos', destino: { tipo: 'pantalla', vista: 'cuenta' } },
  { id: 'practica', titulo: 'Modo práctica (EJEMPLO)', texto: 'En Mi cuenta: lo nuevo que registres se marca como EJEMPLO, para practicar o presentar.', claves: 'modo practica ejemplo practicar presentar demostracion', destino: { tipo: 'pantalla', vista: 'cuenta' } },
  { id: 'glosario', titulo: 'Glosario', texto: 'Qué quiere decir cada palabra de la app, en pocas líneas.', claves: 'glosario palabra palabras termino terminos significa significado definicion', destino: { tipo: 'pantalla', vista: 'glosario' } },
  { id: 'como-funciona', titulo: 'Cómo funciona la app', texto: 'Los cinco pasos de cada lote, explicados.', claves: 'funciona ayuda guia pasos usar empezar', destino: { tipo: 'pantalla', vista: 'ayuda' } }
];

/** Palabras que no ayudan a buscar ("¿cómo hago para…?"). */
const VACIAS = new Set([
  'a', 'al', 'como', 'con', 'cual', 'cuales', 'de', 'del', 'donde', 'el', 'en', 'es', 'esta', 'este', 'esto', 'hacer', 'hago', 'hay',
  'la', 'las', 'le', 'lo', 'los', 'me', 'mi', 'mis', 'o', 'para', 'por', 'puedo', 'que', 'quiero', 'se', 'ser', 'son', 'su', 'sus',
  'tengo', 'un', 'una', 'uno', 'unos', 'unas', 'veo', 'ver', 'y', 'ya', 'yo', 'necesito', 'debo', 'tu', 'tus'
]);

/** Palabras de la búsqueda, sin tildes ni signos y sin las palabras vacías. */
export function palabrasDeBusqueda(texto: string): string[] {
  return normalizarBusqueda(texto).split(/[^a-z0-9ñ]+/).filter(p => p && !VACIAS.has(p));
}

/** La búsqueda sin las palabras vacías, conservando los signos de cada palabra ("K+", "15-15-15", "meq/100g"). */
function consultaLimpia(texto: string): string {
  return texto.trim().split(/\s+/).filter(t => {
    const p = normalizarBusqueda(t).replace(/[¿?¡!.,;:]/g, '');
    return p && !VACIAS.has(p);
  }).map(t => t.replace(/^[¿¡]+|[?!.,;:]+$/g, '')).filter(Boolean).join(' ');
}

/** Misma raíz: iguales, una empieza por la otra o comparten las primeras 5 letras ("registro" y "registrar"). */
export function mismaRaiz(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  if (a.startsWith(b) || b.startsWith(a)) return true;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i >= 5;
}

/**
 * Atajos que responden a la búsqueda: al menos la mitad de sus palabras deben estar en el atajo, y
 * solo los que se acercan al mejor (con "registro una aplicación", no "Registrar el análisis").
 */
export function buscarAtajos(texto: string): Atajo[] {
  return atajosPuntuados(texto).map(x => x.a);
}

/** Atajos con su puntaje (1 = tiene todas las palabras buscadas). */
function atajosPuntuados(texto: string): Array<{ a: Atajo; puntos: number }> {
  const palabras = palabrasDeBusqueda(texto);
  if (!palabras.length) return [];
  const puntuados = ATAJOS.map((a, orden) => {
    const claves = palabrasDeBusqueda(`${a.titulo} ${a.claves}`);
    const halladas = palabras.filter(p => claves.some(c => mismaRaiz(p, c))).length;
    return { a, orden, puntos: halladas / palabras.length, halladas };
  }).filter(x => x.halladas > 0);
  const mejor = Math.max(0, ...puntuados.map(x => x.puntos));
  return puntuados.filter(x => x.puntos >= Math.max(0.5, mejor - 0.25))
    .sort((x, y) => y.puntos - x.puntos || y.halladas - x.halladas || x.orden - y.orden);
}

/** Palabras con que se pregunta por la app ("precio", "registrar", "plan"): no sirven para buscar un fertilizante o un lote. */
const VOCABULARIO_APP = new Set(ATAJOS.flatMap(a => palabrasDeBusqueda(`${a.titulo} ${a.claves}`)));
const esDeLaApp = (p: string) => [...VOCABULARIO_APP].some(c => mismaRaiz(p, c));

/**
 * Si nada tiene todas las palabras ("precio urea"), lo que tiene alguna de las palabras propias (las
 * que no son de la app: "urea"), primero lo que tiene más. `buscar` da la lista para una palabra.
 */
function porPalabras<T>(piezas: string[], buscar: (pieza: string) => T[]): T[] {
  const propias = piezas.filter(p => !esDeLaApp(palabrasDeBusqueda(p)[0] ?? p));
  const cuenta = new Map<T, number>();
  for (const p of propias) for (const t of buscar(p)) cuenta.set(t, (cuenta.get(t) ?? 0) + 1);
  return [...cuenta].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/**
 * Términos del glosario. Van primero los que se llaman como lo buscado (por la raíz: "aplicación"
 * encuentra el término «Aplicación»; su nombre cuenta más que sus otros nombres), después los que
 * tienen todas las palabras en su texto (como el
 * buscador del glosario). Con varias palabras, un término que solo tiene una en su texto no se muestra.
 * A igual puntaje, primero las palabras que no son de la app ("urea" antes que "precio").
 */
export function buscarGlosario(texto: string): TerminoGlosario[] {
  const limpio = consultaLimpia(texto);
  const palabras = palabrasDeBusqueda(texto);
  if (!limpio || !palabras.length) return [];
  const piezas = limpio.split(/\s+/);
  const propiasPrimero = [...piezas].sort((a, b) => Number(esDeLaApp(palabrasDeBusqueda(a)[0] ?? a)) - Number(esDeLaApp(palabrasDeBusqueda(b)[0] ?? b)));
  const conTodas = buscarEnGlosario(limpio);
  const enTodas = new Set(conTodas);
  const orden = new Map<TerminoGlosario, number>();
  for (const t of [...conTodas, ...propiasPrimero.flatMap(p => buscarEnGlosario(p))]) if (!orden.has(t)) orden.set(t, orden.size);
  return [...orden.keys()].map(t => {
    // El nombre del término pesa más que sus otros nombres (alias).
    const esta = (nombres: string) => { const n = palabrasDeBusqueda(nombres); return (p: string) => n.some(x => mismaRaiz(p, x)); };
    const enTermino = esta(t.termino), enAlias = esta((t.alias ?? []).join(' '));
    // Un término que se llama exactamente así ("Aplicación") va antes que uno que lo incluye ("Época o frecuencia de aplicación").
    const exacto = palabrasDeBusqueda(t.termino).every(n => palabras.some(p => mismaRaiz(p, n)));
    const puntos = palabras.reduce((suma, p) => suma + (enTermino(p) ? 10 : enAlias(p) ? 6 : 0), 0) + (enTodas.has(t) ? 5 : 0) + (exacto ? 8 : 0);
    return { t, puntos, i: orden.get(t)! };
  }).filter(x => x.puntos > 0).sort((a, b) => b.puntos - a.puntos || a.i - b.i).map(x => x.t);
}

interface LoteBuscable { id: string; nombre: string; ubicacion?: string; departamento?: string }
interface ProductoBuscable { id: string; nombre: string }

export type GrupoBusqueda = 'lotes' | 'atajos' | 'glosario' | 'fertilizantes' | 'productos';

export interface ResultadoBusqueda<L, P> {
  /** En qué orden mostrar los grupos: primero el que mejor responde. */
  orden: GrupoBusqueda[];
  atajos: Atajo[];
  lotes: L[];
  glosario: TerminoGlosario[];
  fertilizantes: FertilizanteReferencia[];
  productos: P[];
  total: number;
  /** Qué escribir en el glosario y en Buscar fertilizantes para ver allí todos estos resultados. */
  consultas: { glosario: string; fertilizantes: string };
}

/** Todo lo que coincide con la búsqueda, por grupos. Sin texto (o solo palabras vacías), nada. */
export function buscarEnApp<L extends LoteBuscable, P extends ProductoBuscable>(
  texto: string,
  datos: { lotes: ReadonlyArray<L>; productos: ReadonlyArray<P>; fertilizantes: ReadonlyArray<FertilizanteReferencia> }
): ResultadoBusqueda<L, P> {
  const palabras = palabrasDeBusqueda(texto);
  const limpio = consultaLimpia(texto);
  if (!palabras.length || !limpio) return { orden: [], atajos: [], lotes: [], glosario: [], fertilizantes: [], productos: [], total: 0, consultas: { glosario: '', fertilizantes: '' } };
  const piezas = limpio.split(/\s+/);
  const conTodas = <T>(lista: ReadonlyArray<T>, texto: (t: T) => string) => {
    const coincide = (t: T, pieza: string) => palabrasDeBusqueda(pieza).every(p => normalizarBusqueda(texto(t)).includes(p));
    const todas = lista.filter(t => piezas.every(p => coincide(t, p)));
    return todas.length ? todas : porPalabras(piezas, p => lista.filter(t => coincide(t, p)));
  };
  const puntuados = atajosPuntuados(texto);
  const atajos = puntuados.map(x => x.a);
  const lotes = conTodas(datos.lotes, l => `${l.nombre} ${l.ubicacion ?? ''} ${l.departamento ?? ''}`);
  const glosario = buscarGlosario(texto);
  const todos = filtrarCatalogo(datos.fertilizantes, { texto: limpio });
  const fertilizantes = todos.length ? todos : porPalabras(piezas, p => filtrarCatalogo(datos.fertilizantes, { texto: p }));
  const productos = conTodas(datos.productos, p => p.nombre);
  // Si se buscó palabra por palabra, la primera palabra propia que encuentra algo.
  const primeraCon = (hay: (pieza: string) => boolean) => piezas.find(p => !esDeLaApp(palabrasDeBusqueda(p)[0] ?? p) && hay(p)) ?? limpio;
  const consultas = {
    glosario: buscarEnGlosario(limpio).length ? limpio : primeraCon(p => buscarEnGlosario(p).length > 0),
    fertilizantes: todos.length ? limpio : primeraCon(p => filtrarCatalogo(datos.fertilizantes, { texto: p }).length > 0)
  };
  // Orden de los grupos: los lotes de la persona primero; el glosario sube si un término se llama
  // exactamente así ("bulto"); los productos y fertilizantes suben si ningún atajo tiene todas las
  // palabras ("precio de la urea" es sobre la urea, no sobre cómo usar la app).
  const primero = glosario[0];
  const nombre = primero ? palabrasDeBusqueda(primero.termino) : [];
  const glosarioExacto = !!primero && nombre.every(n => palabras.some(p => mismaRaiz(p, n))) && palabras.every(p => nombre.some(n => mismaRaiz(p, n)));
  const atajoCompleto = (puntuados[0]?.puntos ?? 0) === 1;
  const orden: GrupoBusqueda[] = ['lotes', ...(glosarioExacto ? ['glosario' as const] : []),
    ...(atajoCompleto ? ['atajos', 'productos', 'fertilizantes'] as const : ['productos', 'fertilizantes', 'atajos'] as const),
    ...(glosarioExacto ? [] : ['glosario' as const])];
  return { orden, atajos, lotes, glosario, fertilizantes, productos, total: atajos.length + lotes.length + glosario.length + fertilizantes.length + productos.length, consultas };
}
