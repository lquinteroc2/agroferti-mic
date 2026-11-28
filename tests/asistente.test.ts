/**
 * Asistente sin IA (28 de noviembre de 2026): árbol de temas con opciones. Todo lo técnico sale del
 * glosario y de los atajos del buscador; lo escrito a mano se responde con el buscador. Datos de EJEMPLO.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INICIO, TEMAS, atajoPorId, responderTexto, tema, temasParecidos } from '../src/lib/asistente.ts';
import { terminoGlosario } from '../src/lib/glosario.ts';
import { ARCHIVOS_REFERENCIAS, filasParaLaApp, validarReferencias } from '../src/lib/paqueteReferencias.ts';
import type { FertilizanteReferencia } from '../src/lib/referencias.ts';

const leer = (archivo: string): unknown[] => JSON.parse(readFileSync(new URL(`../data/referencias/${archivo}`, import.meta.url), 'utf8'));
const fertilizantes: FertilizanteReferencia[] = filasParaLaApp(validarReferencias(ARCHIVOS_REFERENCIAS.map(x => ({ ...x, items: leer(x.archivo) }))).filas)
  .filter(f => f.tipo === 'fertilizante').map(f => JSON.parse(f.datos) as FertilizanteReferencia);
const datos = { lotes: [{ id: 'l1', nombre: 'La Esperanza', departamento: 'Cundinamarca' }], productos: [], fertilizantes };

test('asistente: cada opción lleva a un tema, y cada término y atajo existe', () => {
  const ids = new Set(TEMAS.map(x => x.id));
  assert.equal(ids.size, TEMAS.length, 'sin temas repetidos');
  for (const x of TEMAS) {
    assert.ok(x.boton.trim() && x.respuesta.length > 0, x.id);
    for (const o of x.opciones) assert.ok(ids.has(o), `${x.id} ofrece "${o}", que no existe`);
    for (const b of x.respuesta) {
      if (b.tipo === 'glosario') assert.ok(terminoGlosario(b.id), `${x.id}: término "${b.id}" no está en el glosario`);
      if (b.tipo === 'atajo') assert.ok(atajoPorId(b.id), `${x.id}: atajo "${b.id}" no existe`);
    }
  }
});

test('asistente: desde el inicio se llega a todos los temas', () => {
  const vistos = new Set<string>([INICIO]);
  const cola = [INICIO];
  while (cola.length) for (const o of tema(cola.shift()!).opciones) if (!vistos.has(o)) { vistos.add(o); cola.push(o); }
  assert.deepEqual(TEMAS.map(x => x.id).filter(id => !vistos.has(id)), []);
  assert.equal(tema('no-existe').id, INICIO, 'un tema desconocido vuelve al inicio');
});

test('asistente: lo escrito se responde con el buscador y sugiere temas parecidos', () => {
  const aplicacion = responderTexto('¿Cómo registro una aplicación?', datos);
  assert.equal(aplicacion.atajo?.id, 'aplicacion');
  assert.equal(aplicacion.termino?.id, 'aplicacion');
  assert.ok(aplicacion.temas.includes('seg-aplicacion'));

  const urea = responderTexto('precio de la urea', datos);
  assert.ok(urea.fertilizantes.length > 0 && urea.fertilizantes.length <= 3);
  assert.equal(urea.termino?.id, 'urea');

  assert.ok(temasParecidos('cuánto cuesta').includes('plan-costo'));
  assert.ok(temasParecidos('bray').includes('analisis-metodo'));

  const nada = responderTexto('zzzz qqqq', datos);
  assert.equal(nada.atajo, undefined);
  assert.equal(nada.termino, undefined);
  assert.deepEqual([nada.fertilizantes.length, nada.lotes.length, nada.temas.length], [0, 0, 0], 'sin coincidencias no adivina');
});
