/**
 * Asistente de la app, sin IA (decisión del 28 de noviembre de 2026: en la presentación final habrá
 * unas 80 personas y una IA gratis se quedaría sin cupo). Es un árbol de temas con opciones: cada
 * respuesta está escrita aquí o sale del glosario y de los atajos del buscador, así que no inventa
 * nada. Lo que se escribe a mano se responde con el buscador. Todo corre en el teléfono: no usa el
 * servidor y funciona sin internet.
 */
import { ATAJOS, buscarEnApp, mismaRaiz, palabrasDeBusqueda, type Atajo } from './buscador.ts';
import { normalizarBusqueda, type TerminoGlosario } from './glosario.ts';
import type { FertilizanteReferencia } from './referencias.ts';

export type Bloque =
  | { tipo: 'texto'; texto: string }
  /** Definición del glosario (se muestra tal como está en el glosario). */
  | { tipo: 'glosario'; id: string }
  /** "Cómo hacerlo" del buscador, con su botón (en los pasos del lote, uno por lote). */
  | { tipo: 'atajo'; id: string }
  /** En qué paso va cada lote de la persona y qué le falta. */
  | { tipo: 'mis-lotes' }
  /** El plan de cada lote y su costo estimado. */
  | { tipo: 'costos' }
  /** La zona de cada lote y la que le corresponde según su departamento. */
  | { tipo: 'zonas' };

export interface Tema {
  id: string;
  /** Texto del botón con que se elige el tema. */
  boton: string;
  /** Palabras con que se pregunta por el tema (además del botón), para sugerirlo al escribir. */
  claves?: string;
  respuesta: Bloque[];
  /** Temas que se ofrecen después de la respuesta. */
  opciones: string[];
}

const t = (texto: string): Bloque => ({ tipo: 'texto', texto });
const g = (id: string): Bloque => ({ tipo: 'glosario', id });
const a = (id: string): Bloque => ({ tipo: 'atajo', id });

export const INICIO = 'inicio';

/** Temas del asistente. Los textos describen lo que hace la app; lo técnico sale del glosario. */
export const TEMAS: ReadonlyArray<Tema> = [
  { id: INICIO, boton: 'Volver al inicio', respuesta: [t('Hola, soy el asistente de AgroFerti MIC. Elige un tema o escribe tu pregunta abajo.')],
    opciones: ['que-es', 'mi-lote', 'pasos', 'analisis', 'plan', 'precios', 'seguimiento', 'cuenta', 'palabra'] },

  { id: 'que-es', boton: '¿Qué es AgroFerti y para qué me sirve?', claves: 'app sirve beneficio para que',
    respuesta: [
      t('AgroFerti MIC organiza la información de cada lote de papa: el análisis de suelo, el plan de fertilización, lo que aplicas y la cosecha.'),
      t('Con tu análisis de suelo, la app te propone cuánto fertilizar (según referencias técnicas citadas, para papa Castro Franco, 2005), te sugiere fertilizantes con registro ICA y precio del DANE, y calcula cuántos kilos y bultos comprar y cuánto cuestan, mostrando cada operación. Así sabes el costo antes de comprar.'),
      g('prescripcion'),
      t('Funciona en el celular y en el computador, también sin internet.')
    ],
    opciones: ['pasos', 'plan', 'mi-lote'] },

  { id: 'mi-lote', boton: '¿Qué le falta a mi lote?', claves: 'lote lotes falta sigue pendiente tareas avance',
    respuesta: [{ tipo: 'mis-lotes' }], opciones: ['pasos', 'plan-costo'] },

  { id: 'pasos', boton: '¿Cómo se usa? (los 5 pasos)', claves: 'usar empezar pasos funciona comenzar',
    respuesta: [
      t('Cada lote se trabaja en cinco pasos: 1) registrar el lote (área, siembra y ubicación); 2) registrar el análisis de suelo; 3) preparar el plan de fertilización, que se revisa y se aprueba; 4) aplicar y hacer seguimiento; 5) cosechar y cerrar el ciclo.'),
      t('Al abrir un lote ves los cinco pasos con lo que tiene cada uno; el que dice «Ahora» es el que te toca.'),
      a('crear-lote')
    ],
    opciones: ['mi-lote', 'analisis', 'plan'] },

  { id: 'analisis', boton: 'Análisis de suelo', claves: 'analisis suelo laboratorio informe',
    respuesta: [g('analisis-de-suelo'), t('Es el paso 2 de cada lote. Con él, la app te propone las metas del plan.'), a('analisis')],
    opciones: ['analisis-leer', 'analisis-metodo', 'analisis-kgha', 'p-p2o5'] },
  { id: 'analisis-leer', boton: '¿Cómo leo el informe desde un PDF o una foto?', claves: 'pdf foto archivo leer subir escaneado',
    respuesta: [g('leer-archivo'), a('analisis')], opciones: ['analisis-metodo', 'analisis'] },
  { id: 'analisis-metodo', boton: '¿Qué es el método del fósforo (Bray II)?', claves: 'metodo bray fosforo olsen',
    respuesta: [g('bray-ii'), g('metodo-laboratorio')], opciones: ['analisis-leer', 'analisis'] },
  { id: 'analisis-kgha', boton: '¿Qué son los kg/ha del análisis?', claves: 'kg ha kilos hectarea equivalencia capa arable',
    respuesta: [g('equivalencia-dimensional'), g('capa-arable')], opciones: ['analisis', 'plan-calculo'] },
  { id: 'p-p2o5', boton: 'P y P₂O₅, K y K₂O', claves: 'p2o5 k2o fosforo potasio conversion convertir forma',
    respuesta: [g('p-p2o5'), g('k-k2o'), g('formas-distintas')], opciones: ['plan-calculo', 'analisis'] },

  { id: 'plan', boton: 'Plan, cantidades y costos', claves: 'plan metas cantidad cuanto bultos costo cuesta fertilizar',
    respuesta: [
      t('El plan es el paso 3. La app propone las metas de nitrógeno, fósforo y potasio según tu análisis y la zona del lote, y sugiere fertilizantes con registro ICA para cubrirlas. Calcula cuánto aplicar por hectárea, los kilos para tu lote, los bultos y el costo, y explica cada operación en «Ver cómo se calculó».'),
      a('plan')
    ],
    opciones: ['plan-costo', 'plan-zona', 'plan-calculo', 'p-p2o5', 'plan-estados'] },
  { id: 'plan-zona', boton: '¿Qué zona elijo para mi lote?', claves: 'zona zonas region subparamo altiplano paramo altura elegir cual escoger',
    respuesta: [
      t('La zona cambia cuánto fertilizante te propone la tabla de metas de papa. Así van tus lotes:'),
      { tipo: 'zonas' },
      g('zona'),
      a('editar-lote')
    ],
    opciones: ['plan', 'plan-calculo'] },
  { id: 'plan-costo', boton: '¿Cuánto cuesta el plan de mi lote?', claves: 'costo cuesta precio plata plan lote',
    respuesta: [{ tipo: 'costos' }, g('costo-estimado')], opciones: ['precios', 'plan-calculo'] },
  { id: 'plan-calculo', boton: '¿Cómo calcula la cantidad?', claves: 'calcula calculo formula dosis kilos bultos cantidad',
    respuesta: [g('dosis'), g('kg-ha'), g('bulto')], opciones: ['p-p2o5', 'plan-costo'] },
  { id: 'plan-estados', boton: 'Propuesta, revisado y aprobado', claves: 'propuesta revisado aprobado aprobar estado',
    respuesta: [g('propuesta'), g('revisado'), g('aprobado'), a('aprobar')], opciones: ['plan', 'seguimiento'] },

  { id: 'precios', boton: 'Fertilizantes y precios', claves: 'fertilizantes precios precio dane comprar',
    respuesta: [
      t('La app trae los fertilizantes con registro ICA que tienen precio promedio del DANE por departamento, y los precios se actualizan cada mes. Si el DANE no publica el precio en tu departamento, usa el del departamento más cercano. También puedes escribir el precio de tu almacén.'),
      t('Para saber el precio de uno, escribe su nombre o su grado abajo (por ejemplo urea o 15-15-15).'),
      a('fertilizantes')
    ],
    opciones: ['precios-dane', 'precios-propio', 'plan-costo'] },
  { id: 'precios-dane', boton: '¿De dónde salen los precios?', claves: 'dane sipsa fuente precio mes',
    respuesta: [g('dane'), g('sipsa'), g('precio-departamento')], opciones: ['precios-propio', 'precios'] },
  { id: 'precios-propio', boton: 'Quiero usar el precio de mi almacén', claves: 'almacen propio mi precio cambiar',
    respuesta: [g('mis-productos'), t('En Productos, abre el producto y escribe el precio del bulto y su fecha: los planes nuevos usan ese precio.'), a('productos')],
    opciones: ['precios-dane', 'precios'] },

  { id: 'seguimiento', boton: 'Aplicaciones, tareas y cosecha', claves: 'seguimiento aplicaciones tareas cosecha informe',
    respuesta: [t('El paso 4 es aplicar y hacer seguimiento: registra cada aplicación del plan aprobado, tus observaciones y tus tareas. El paso 5 es cerrar el ciclo al cosechar.')],
    opciones: ['seg-aplicacion', 'seg-tareas', 'seg-cosecha', 'seg-informe'] },
  { id: 'seg-aplicacion', boton: '¿Cómo registro lo que apliqué?', claves: 'aplicacion aplique aplicar registrar partes',
    respuesta: [g('aplicacion'), g('fracciones'), a('aplicacion')], opciones: ['seg-tareas', 'seguimiento'] },
  { id: 'seg-tareas', boton: 'Observaciones y tareas', claves: 'observacion tarea pendiente nota plaga',
    respuesta: [g('observacion'), g('tarea'), a('observacion')], opciones: ['seg-aplicacion', 'seguimiento'] },
  { id: 'seg-cosecha', boton: 'Cosechar y cerrar el ciclo', claves: 'cosecha cosechar cerrar ciclo historial',
    respuesta: [g('cerrar-ciclo'), a('cerrar-ciclo')], opciones: ['seg-informe', 'seguimiento'] },
  { id: 'seg-informe', boton: 'Informe en PDF', claves: 'informe pdf imprimir reporte',
    respuesta: [g('informe-productor'), a('informe'), a('informe-todos')], opciones: ['seg-cosecha', 'seguimiento'] },

  { id: 'cuenta', boton: 'Mi cuenta, la nube y sin internet', claves: 'cuenta nube internet sincronizar sesion datos',
    respuesta: [g('sin-internet'), g('sincronizar'), a('cuenta')], opciones: ['cuenta-practica', 'cuenta-datos'] },
  { id: 'cuenta-practica', boton: 'Modo práctica (EJEMPLO)', claves: 'practica ejemplo presentar',
    respuesta: [g('modo-practica'), a('practica')], opciones: ['cuenta', 'cuenta-datos'] },
  { id: 'cuenta-datos', boton: '¿Qué pasa con mis datos?', claves: 'datos privacidad autorizacion ley borrar',
    respuesta: [g('ley-1581'), g('borrar-nube'), a('cuenta')], opciones: ['cuenta', 'cuenta-practica'] },

  { id: 'palabra', boton: '¿Qué significa una palabra?', claves: 'significa palabra termino glosario',
    respuesta: [t('Escribe la palabra abajo, por ejemplo bulto, P₂O₅ o Bray, y te digo qué significa.'), a('glosario')],
    opciones: ['analisis-metodo', 'p-p2o5'] }
];

const POR_ID = new Map(TEMAS.map(x => [x.id, x]));
export const tema = (id: string): Tema => POR_ID.get(id) ?? POR_ID.get(INICIO)!;
export const atajoPorId = (id: string): Atajo | undefined => ATAJOS.find(x => x.id === id);

/** Temas que tienen que ver con lo escrito (por el botón y sus claves), para ofrecerlos como opciones. */
export function temasParecidos(texto: string, maximo = 3): string[] {
  const palabras = palabrasDeBusqueda(texto);
  if (!palabras.length) return [];
  return TEMAS.filter(x => x.id !== INICIO).map((x, orden) => {
    const claves = palabrasDeBusqueda(`${x.boton} ${x.claves ?? ''}`);
    return { id: x.id, orden, halladas: palabras.filter(p => claves.some(c => mismaRaiz(p, c))).length };
  }).filter(x => x.halladas > 0)
    .sort((x, y) => y.halladas - x.halladas || x.orden - y.orden)
    .slice(0, maximo).map(x => x.id);
}

export interface RespuestaLibre<L> {
  atajo?: Atajo;
  termino?: TerminoGlosario;
  fertilizantes: FertilizanteReferencia[];
  lotes: L[];
  /** Temas del asistente que se parecen a lo escrito. */
  temas: string[];
  /** Cuántos resultados más hay en el buscador. */
  enBuscador: number;
}

/**
 * Respuesta a lo que la persona escribe: lo mejor del buscador (un atajo, una definición, hasta 3
 * fertilizantes con precio y sus lotes) y los temas del asistente que se parecen. Sin nada, se
 * responde que no se encontró (no se adivina).
 */
export function responderTexto<L extends { id: string; nombre: string; ubicacion?: string; departamento?: string }>(
  texto: string,
  datos: { lotes: ReadonlyArray<L>; productos: ReadonlyArray<{ id: string; nombre: string }>; fertilizantes: ReadonlyArray<FertilizanteReferencia> }
): RespuestaLibre<L> {
  const r = buscarEnApp(texto, datos);
  const fertilizantes = r.fertilizantes.slice(0, 3);
  const mostrados = (r.atajos.length ? 1 : 0) + (r.glosario.length ? 1 : 0) + fertilizantes.length + r.lotes.length;
  return { atajo: r.atajos[0], termino: r.glosario[0], fertilizantes, lotes: r.lotes, temas: temasParecidos(texto), enBuscador: Math.max(0, r.total - mostrados) };
}

/* ---------------------------------------------------------------------------------------------
 * Charla: saludos, gracias, despedidas y frases cortas (28 de noviembre de 2026). Se reconocen por
 * frases escritas aquí, sin tildes ni mayúsculas y aunque se repitan letras ("holaaa", "graciasss").
 * Si además hay una pregunta ("hola, ¿cuánto cuesta la urea?"), se saluda y se responde la pregunta.
 * --------------------------------------------------------------------------------------------- */

export type TipoCharla = 'saludo' | 'estado' | 'gracias' | 'despedida' | 'afirmacion' | 'negacion' | 'ayuda' | 'quien' | 'queja';

const FRASES: Record<TipoCharla, string[]> = {
  saludo: ['hola', 'holi', 'buenas', 'buenos dias', 'buen dia', 'buenas tardes', 'buenas noches', 'hey', 'ey', 'quiubo', 'quihubo', 'que mas', 'saludos', 'alo', 'hello', 'hi'],
  estado: ['como estas', 'como esta', 'como esta usted', 'que tal', 'como vas', 'como te va', 'como le va', 'todo bien'],
  gracias: ['gracias', 'muchas gracias', 'mil gracias', 'te agradezco', 'le agradezco', 'agradecido', 'agradecida', 'muy amable', 'que amable', 'thanks', 'grax'],
  despedida: ['chao', 'chau', 'adios', 'hasta luego', 'hasta pronto', 'hasta manana', 'hasta la proxima', 'nos vemos', 'bye', 'me voy', 'feliz dia', 'feliz tarde', 'feliz noche', 'que te vaya bien', 'que le vaya bien'],
  afirmacion: ['ok', 'okey', 'okay', 'listo', 'vale', 'dale', 'bueno', 'bien', 'muy bien', 'perfecto', 'entendido', 'entiendo', 'ya entendi', 'claro', 'si', 'de una', 'excelente', 'genial', 'super', 'chevere', 'bacano'],
  negacion: ['no', 'nada', 'nada mas', 'no gracias', 'ya no', 'eso es todo', 'es todo', 'ninguno', 'ninguna'],
  ayuda: ['ayuda', 'ayudame', 'ayudeme', 'auxilio', 'no entiendo', 'no se', 'no se que hacer', 'estoy perdido', 'estoy perdida', 'que hago', 'por donde empiezo', 'necesito ayuda'],
  quien: ['quien eres', 'quien es usted', 'que eres', 'como te llamas', 'como se llama', 'eres un robot', 'eres una ia', 'eres inteligencia artificial', 'eres humano', 'eres una persona', 'eres real'],
  queja: ['no sirve', 'no funciona', 'no entiendes', 'no me entiendes', 'no me entiende', 'malo', 'mala', 'pesimo', 'que mal', 'no me sirve']
};

/** Palabras que acompañan la charla y no son una pregunta ("gracias a la app", "hola asistente"). */
const RELLENO = new Set(['app', 'asistente', 'agroferti', 'mic', 'favor', 'porfa', 'porfavor', 'muy', 'pues', 'amigo', 'amiga', 'senor', 'senora', 'don', 'dona', 'todo', 'todos', 'ayuda', 'otra', 'vez', 'tambien', 'igualmente']);

/** Si hay varias, cuál se responde (las demás se suman como saludo o agradecimiento al comienzo). */
const PRIORIDAD: TipoCharla[] = ['despedida', 'gracias', 'queja', 'quien', 'ayuda', 'estado', 'negacion', 'afirmacion', 'saludo'];

/** Sin letras repetidas seguidas ("holaaa" → "hola"); se aplica igual a lo escrito y a las frases. */
const colapsar = (p: string) => p.replace(/(.)\1+/g, '$1');
const palabrasSueltas = (texto: string) => normalizarBusqueda(texto).split(/[^a-z0-9]+/).filter(Boolean);

/** Frases de cada tipo en palabras ya colapsadas, de la más larga a la más corta. */
const FRASES_ORDENADAS = (Object.entries(FRASES) as Array<[TipoCharla, string[]]>)
  .flatMap(([tipo, frases]) => frases.map(f => ({ tipo, palabras: f.split(' ').map(colapsar) })))
  .sort((a, b) => b.palabras.length - a.palabras.length);

export interface Charla { tipo: TipoCharla; texto: string; opciones: string[] }

/** Saludo según la hora que la persona nombró ("buenas tardes" → "¡Buenas tardes!"). */
function saludoDe(palabras: string[]): string {
  if (palabras.includes('dias') || palabras.includes('dia')) return '¡Buenos días!';
  if (palabras.includes('tardes')) return '¡Buenas tardes!';
  if (palabras.includes('noches')) return '¡Buenas noches!';
  return '¡Hola!';
}

const OPCIONES_INICIO = (): string[] => tema(INICIO).opciones;

function respuestaCharla(tipo: TipoCharla, tipos: Set<TipoCharla>, palabras: string[]): Charla {
  const saludo = saludoDe(palabras);
  switch (tipo) {
    case 'saludo': return { tipo, texto: `${saludo} Soy el asistente de AgroFerti MIC. ¿En qué te ayudo? Elige un tema o escribe tu pregunta.`, opciones: OPCIONES_INICIO() };
    case 'estado': return { tipo, texto: `${tipos.has('saludo') ? `${saludo} ` : ''}¡Muy bien, gracias por preguntar! ¿En qué te ayudo con tu cultivo?`, opciones: OPCIONES_INICIO() };
    case 'gracias': return { tipo, texto: '¡Con gusto! Si necesitas algo más, aquí estoy.', opciones: ['mi-lote', 'pasos'] };
    case 'despedida': return { tipo, texto: `${tipos.has('gracias') ? '¡Con gusto! ' : ''}¡Hasta pronto! Que te vaya muy bien con tu cultivo. Cuando quieras, toca «Asistente» otra vez.`, opciones: [] };
    case 'afirmacion': return { tipo, texto: 'Listo. ¿Algo más? Elige un tema o escribe tu pregunta.', opciones: OPCIONES_INICIO() };
    case 'negacion': return { tipo, texto: 'Está bien. Si después tienes una duda, aquí estoy.', opciones: [] };
    case 'ayuda': return { tipo, texto: `${tipos.has('saludo') ? `${saludo} ` : ''}Tranquilo, te ayudo. Para empezar, mira qué le falta a tu lote o cómo se usa la app. También puedes escribir una palabra, por ejemplo «urea» o «bulto».`, opciones: ['mi-lote', 'pasos', 'que-es'] };
    case 'quien': return { tipo, texto: 'Soy el asistente de AgroFerti MIC. No soy una inteligencia artificial: respondo con lo que está en la app (el glosario, cómo hacer cada cosa y los datos de tus lotes); por eso no invento respuestas.', opciones: ['que-es', 'pasos'] };
    case 'queja': return { tipo, texto: 'Lo siento, no te entendí. Prueba con pocas palabras, por ejemplo «urea», «bulto» o «cerrar ciclo», o elige un tema.', opciones: OPCIONES_INICIO() };
  }
}

/**
 * Separa la charla de la pregunta. Solo charla ("gracias a la app"): `charla` con la respuesta. Charla
 * y pregunta ("hola, ¿cuánto cuesta la urea?"): `prefijo` para saludar o agradecer y `resto` con la
 * pregunta. Sin charla: `resto` es lo escrito.
 */
export function entenderCharla(texto: string): { charla?: Charla; prefijo?: string; resto: string } {
  const originales = palabrasSueltas(texto);
  const palabras = originales.map(colapsar);
  const usada = palabras.map(() => false);
  const tipos = new Set<TipoCharla>();
  for (const f of FRASES_ORDENADAS) {
    for (let i = 0; i + f.palabras.length <= palabras.length; i++) {
      if (f.palabras.every((p, j) => !usada[i + j] && palabras[i + j] === p)) {
        f.palabras.forEach((_, j) => { usada[i + j] = true; });
        tipos.add(f.tipo);
      }
    }
  }
  const resto = originales.filter((_, i) => !usada[i]).join(' ');
  if (!tipos.size) return { resto: texto };
  const contenido = palabrasDeBusqueda(resto).filter(p => !RELLENO.has(p));
  if (!contenido.length) {
    const tipo = PRIORIDAD.find(t => tipos.has(t))!;
    return { charla: respuestaCharla(tipo, tipos, palabras), resto: '' };
  }
  const prefijo = tipos.has('saludo') ? saludoDe(palabras) : tipos.has('gracias') ? '¡Con gusto!' : tipos.has('ayuda') ? 'Te ayudo.' : undefined;
  return { prefijo, resto };
}
