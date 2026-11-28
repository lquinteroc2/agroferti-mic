/**
 * Buscador general (28 de noviembre de 2026): busca en el teléfono, sin servidor, en cómo hacer cada
 * cosa, los lotes, el glosario, los fertilizantes con precio y Mis productos. Datos de EJEMPLO.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATAJOS, buscarAtajos, buscarEnApp, buscarGlosario, mismaRaiz, palabrasDeBusqueda } from '../src/lib/buscador.ts';
import { ARCHIVOS_REFERENCIAS, filasParaLaApp, validarReferencias } from '../src/lib/paqueteReferencias.ts';
import type { FertilizanteReferencia } from '../src/lib/referencias.ts';

const leer = (archivo: string): unknown[] => JSON.parse(readFileSync(new URL(`../data/referencias/${archivo}`, import.meta.url), 'utf8'));
const fertilizantes: FertilizanteReferencia[] = filasParaLaApp(validarReferencias(ARCHIVOS_REFERENCIAS.map(a => ({ ...a, items: leer(a.archivo) }))).filas)
  .filter(f => f.tipo === 'fertilizante').map(f => JSON.parse(f.datos) as FertilizanteReferencia);
const lotes = [
  { id: 'l1', nombre: 'La Esperanza', ubicacion: 'Vereda de EJEMPLO', departamento: 'Cundinamarca' },
  { id: 'l2', nombre: 'El Mirador', departamento: 'Boyacá' }
];
const productos = [{ id: 'p1', nombre: 'Urea EJEMPLO' }, { id: 'p2', nombre: 'DAP EJEMPLO' }];
const datos = { lotes, productos, fertilizantes };

test('buscador: entiende la pregunta como se habla (sin "cómo", "una"…) y compara por la raíz', () => {
  assert.deepEqual(palabrasDeBusqueda('¿Cómo registro una aplicación?'), ['registro', 'aplicacion']);
  assert.ok(mismaRaiz('registro', 'registrar'));
  assert.ok(mismaRaiz('aplicacion', 'aplicar'));
  assert.ok(mismaRaiz('cosecha', 'cosechar'));
  assert.ok(!mismaRaiz('dap', 'datos'), 'las palabras cortas solo valen completas');
  assert.ok(!mismaRaiz('plan', 'plaga'));
});

test('buscador: las preguntas de la app llevan al paso que es', () => {
  assert.equal(buscarAtajos('¿Cómo registro una aplicación?')[0].id, 'aplicacion');
  assert.equal(buscarAtajos('cuánto cuesta fertilizar')[0].id, 'plan');
  assert.equal(buscarAtajos('subir el pdf del laboratorio')[0].id, 'analisis');
  assert.equal(buscarAtajos('cerrar el ciclo')[0].id, 'cerrar-ciclo');
  assert.equal(buscarAtajos('cosecha')[0].id, 'cerrar-ciclo');
  assert.equal(buscarAtajos('modo práctica')[0].id, 'practica');
  assert.equal(buscarAtajos('crear un lote')[0].id, 'crear-lote');
  assert.deepEqual(buscarAtajos('¿qué es?'), [], 'solo palabras vacías: nada');
  // Cada atajo se encuentra por su propio título.
  for (const a of ATAJOS) assert.ok(buscarAtajos(a.titulo).some(x => x.id === a.id), a.titulo);
});

test('buscador: glosario con signos y preguntas ("¿qué es un bulto?", P2O5, K+)', () => {
  assert.equal(buscarGlosario('¿Qué es un bulto?')[0].id, 'bulto');
  assert.ok(buscarGlosario('P2O5').some(t => t.id === 'p-p2o5'));
  assert.ok(buscarGlosario('K+').length > 0);
  assert.equal(buscarGlosario('precio de la urea')[0].id, 'urea', 'sin términos con las dos palabras: primero la palabra propia');
  assert.equal(buscarGlosario('¿Cómo registro una aplicación?')[0].id, 'aplicacion', 'primero el término que se llama así');
  assert.deepEqual(buscarAtajos('¿Cómo registro una aplicación?').map(a => a.id), ['aplicacion'], 'sin atajos que solo comparten "registrar"');
});

test('buscador: lotes, fertilizantes con precio y Mis productos', () => {
  const esperanza = buscarEnApp('esperanza', datos);
  assert.deepEqual(esperanza.lotes.map(l => l.id), ['l1']);
  assert.deepEqual(buscarEnApp('lote la esperanza', datos).lotes.map(l => l.id), ['l1'], '"lote" es una palabra de la app');
  assert.deepEqual(buscarEnApp('boyaca', datos).lotes.map(l => l.id), ['l2'], 'sin tildes');

  const urea = buscarEnApp('urea', datos);
  assert.ok(urea.fertilizantes.length > 0 && urea.fertilizantes.every(f => f.precios.length > 0), 'solo los del catálogo con precio');
  assert.deepEqual(urea.productos.map(p => p.id), ['p1']);
  assert.ok(buscarEnApp('precio de la urea', datos).fertilizantes.length > 0, '"precio" no impide encontrar la urea');
  assert.equal(buscarEnApp('cómo registro una aplicación', datos).fertilizantes.length, 0, 'las palabras de la app no traen fertilizantes');
  assert.ok(buscarEnApp('15-15-15', datos).fertilizantes.length > 0, 'por grado');

  assert.equal(buscarEnApp('precio de la urea', datos).consultas.fertilizantes, 'urea', 'para ver todos en Buscar fertilizantes');
  assert.equal(buscarEnApp('¿Qué es un bulto?', datos).consultas.glosario, 'bulto');
  assert.deepEqual(buscarEnApp('¿Qué es un bulto?', datos).orden.slice(0, 2), ['lotes', 'glosario'], 'el término que se llama así va primero');
  assert.deepEqual(buscarEnApp('¿Cómo registro una aplicación?', datos).orden.slice(1, 2), ['atajos']);
  assert.deepEqual(buscarEnApp('precio de la urea', datos).orden.slice(1, 3), ['productos', 'fertilizantes'], 'la urea antes que cómo usar la app');
  const vacio = buscarEnApp('   ', datos);
  assert.equal(vacio.total, 0);
  assert.equal(urea.total, urea.atajos.length + urea.lotes.length + urea.glosario.length + urea.fertilizantes.length + urea.productos.length);
});
