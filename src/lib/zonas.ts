/**
 * Guía para elegir la zona del lote (28 de noviembre de 2026). La tabla de metas de papa (Castro
 * Franco, 2005, Tabla 2, pág. 34) separa dos regiones, pero sus nombres solos no le dicen al
 * productor cuál le corresponde. Esta guía usa solo lo que dice la fuente:
 * - Qué departamentos nombra cada región. "Cundiboyacense" es Cundinamarca y Boyacá; Bogotá, D.C. se
 *   trata como parte de Cundinamarca, porque la tabla habla de regiones y no de divisiones políticas.
 * - Que el subpáramo necesita más fertilizante y los lotes por debajo de 2.900 m necesitan menos
 *   (pág. 37). La fuente no da una altura exacta que separe las dos regiones, así que la app no la inventa.
 */

export interface DescripcionZona {
  /** Nombre corto para el botón. */
  corto: string;
  /** Cómo reconocer la zona, en palabras simples. */
  descripcion: string;
  /** Departamentos que incluye la región según su nombre en la tabla. */
  departamentos: ReadonlyArray<string>;
}

/** Zonas de la Tabla 2 de Castro Franco (2005), por el nombre exacto de la región en las referencias. */
export const ZONAS_PAPA: Readonly<Record<string, DescripcionZona>> = {
  'Subpáramos de Cundinamarca y Boyacá': {
    corto: 'Subpáramo',
    descripcion: 'Las partes más altas y frías de Cundinamarca y Boyacá, cerca del páramo. Aquí la tabla pide más fertilizante.',
    departamentos: ['Cundinamarca', 'Bogotá, D.C.', 'Boyacá']
  },
  'Altiplano Cundiboyacense, Nariño y Antioquia': {
    corto: 'Altiplano',
    descripcion: 'El altiplano de clima frío de Cundinamarca y Boyacá, y las zonas paperas de Nariño y Antioquia. Aquí la tabla pide algo menos.',
    departamentos: ['Cundinamarca', 'Bogotá, D.C.', 'Boyacá', 'Nariño', 'Antioquia']
  }
};

/** A quién preguntar si la persona no sabe qué zona elegir ("pregúntale …"). */
export const A_QUIEN_PREGUNTAR = 'a tu asistente técnico o a la UMATA de tu municipio';
/** Quién define la meta cuando la tabla no sirve ("que la defina …"). */
export const QUIEN_DEFINE = 'tu asistente técnico o la UMATA de tu municipio';

/** Lo que dice la fuente sobre la altura: no hay un límite exacto entre las dos zonas. */
export const NOTA_ALTURA = 'La fuente solo dice que los lotes por debajo de 2.900 m suelen necesitar menos fertilizante y los de subpáramo, más; no da una altura exacta que separe las zonas.';

export const descripcionZona = (zona: string): DescripcionZona | undefined => ZONAS_PAPA[zona];

/**
 * Qué zona le corresponde al departamento del lote:
 * - 'una': solo una región nombra el departamento (Nariño o Antioquia).
 * - 'varias': más de una (Cundinamarca y Boyacá: depende de dónde esté el lote).
 * - 'ninguna': la tabla no incluye el departamento.
 * - 'sin-departamento': el lote no tiene departamento.
 * undefined si alguna región de las referencias no está en esta guía (la app no adivina).
 */
export type GuiaZona =
  | { tipo: 'sin-departamento' }
  | { tipo: 'una'; departamento: string; zona: string }
  | { tipo: 'varias'; departamento: string; zonas: string[] }
  | { tipo: 'ninguna'; departamento: string };

export function guiaZona(departamento: string | undefined, regiones: ReadonlyArray<string>): GuiaZona | undefined {
  if (!regiones.length || regiones.some(r => !ZONAS_PAPA[r])) return undefined;
  if (!departamento) return { tipo: 'sin-departamento' };
  const zonas = regiones.filter(r => ZONAS_PAPA[r].departamentos.includes(departamento));
  if (zonas.length === 1) return { tipo: 'una', departamento, zona: zonas[0] };
  if (zonas.length > 1) return { tipo: 'varias', departamento, zonas };
  return { tipo: 'ninguna', departamento };
}

/** Departamentos que nombra alguna región, en orden y sin repetir (sin Bogotá, que va con Cundinamarca). */
function departamentosDeLaTabla(regiones: ReadonlyArray<string>): string[] {
  const todos = regiones.flatMap(r => ZONAS_PAPA[r]?.departamentos ?? []).filter(d => d !== 'Bogotá, D.C.');
  return [...new Set(todos)];
}

/** "a, b, c y d" (o "a, b o c"). */
function enumerar(xs: ReadonlyArray<string>, conjuncion = 'y'): string {
  return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${conjuncion} ${xs[xs.length - 1]}`;
}

/** El consejo para el departamento del lote, en una o dos frases. */
export function textoGuiaZona(guia: GuiaZona, regiones: ReadonlyArray<string>): string {
  if (guia.tipo === 'sin-departamento') return 'Si eliges el departamento del lote, la app te dice qué zona le corresponde.';
  if (guia.tipo === 'una') return `${guia.departamento} solo está en la zona «${ZONAS_PAPA[guia.zona].corto}»: esa es la que le corresponde a tu lote.`;
  if (guia.tipo === 'varias') {
    const nombres = guia.zonas.map(z => `«${ZONAS_PAPA[z].corto}»`);
    return `En ${guia.departamento} hay ${guia.zonas.length === 2 ? 'dos zonas' : `${guia.zonas.length} zonas`}: ${enumerar(nombres)}. Elige según dónde está el lote. ${NOTA_ALTURA} Si dudas, pregúntale ${A_QUIEN_PREGUNTAR}.`;
  }
  return `La tabla de metas solo tiene zonas de ${enumerar(departamentosDeLaTabla(regiones))}; no incluye ${guia.departamento}. Las metas que te proponga serían de otra zona: es mejor que la meta la defina ${QUIEN_DEFINE}.`;
}

/** Etiqueta de cada opción cuando al departamento le corresponde una sola zona (en los demás casos no distingue). */
export function etiquetaZona(zona: string, guia: GuiaZona | undefined): { texto: string; corresponde: boolean } | undefined {
  if (guia?.tipo !== 'una') return undefined;
  return zona === guia.zona
    ? { texto: `Le corresponde a ${guia.departamento}`, corresponde: true }
    : { texto: `No incluye ${guia.departamento}`, corresponde: false };
}

/** Lo que le toca a un lote, en una frase corta (para la lista de lotes del asistente). */
export function resumenZonaLote(guia: GuiaZona | undefined, zonaGuardada?: string): string {
  const guardada = zonaGuardada ? `Zona guardada: «${ZONAS_PAPA[zonaGuardada]?.corto ?? zonaGuardada}».` : 'Sin zona guardada.';
  if (!guia) return guardada;
  if (guia.tipo === 'sin-departamento') return `${guardada} No tiene departamento: guárdalo en el paso 1 y la app te dice qué zona le corresponde.`;
  if (guia.tipo === 'una') return `${guardada} En ${guia.departamento} le corresponde «${ZONAS_PAPA[guia.zona].corto}».`;
  if (guia.tipo === 'varias') return `${guardada} En ${guia.departamento} depende de dónde esté: ${enumerar(guia.zonas.map(z => `«${ZONAS_PAPA[z].corto}»`), 'o')}.`;
  return `${guardada} La tabla no incluye ${guia.departamento}: la meta debe definirla ${QUIEN_DEFINE}.`;
}
