/**
 * Asistente sin IA (28 de noviembre de 2026): árbol de temas con opciones. Todo lo técnico sale del
 * glosario y de los atajos del buscador; lo escrito a mano se responde con el buscador. Datos de EJEMPLO.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INICIO, TEMAS, atajoPorId, entenderCharla, responderTexto, tema, temasParecidos } from '../src/lib/asistente.ts';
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
  assert.ok(temasParecidos('¿qué zona elijo?').includes('plan-zona'));
  assert.ok(temasParecidos('subpáramo o altiplano').includes('plan-zona'));

  const nada = responderTexto('zzzz qqqq', datos);
  assert.equal(nada.atajo, undefined);
  assert.equal(nada.termino, undefined);
  assert.deepEqual([nada.fertilizantes.length, nada.lotes.length, nada.temas.length], [0, 0, 0], 'sin coincidencias no adivina');
});

test('asistente: entiende saludos, gracias, despedidas y frases cortas', () => {
  const tipo = (texto: string) => entenderCharla(texto).charla?.tipo;
  assert.equal(tipo('gracias a la app'), 'gracias', 'el mensaje que no entendía');
  assert.equal(tipo('Muchas gracias!!'), 'gracias');
  assert.equal(tipo('graciasss'), 'gracias', 'aunque se repitan letras');
  assert.equal(tipo('Hola'), 'saludo');
  assert.equal(tipo('holaaa asistente'), 'saludo');
  assert.match(entenderCharla('Buenas tardes').charla!.texto, /^¡Buenas tardes!/, 'responde con el mismo saludo');
  assert.equal(tipo('¿cómo estás?'), 'estado');
  assert.equal(tipo('chao'), 'despedida');
  assert.match(entenderCharla('gracias, chao').charla!.texto, /^¡Con gusto! ¡Hasta pronto!/);
  assert.equal(tipo('ok'), 'afirmacion');
  assert.equal(tipo('listo, perfecto'), 'afirmacion');
  assert.equal(tipo('no'), 'negacion');
  assert.equal(tipo('no gracias'), 'negacion');
  assert.equal(tipo('no entiendo'), 'ayuda');
  assert.equal(tipo('ayuda por favor'), 'ayuda');
  assert.equal(tipo('¿eres una IA?'), 'quien');
  assert.match(entenderCharla('¿eres una IA?').charla!.texto, /No soy una inteligencia artificial/);
  assert.equal(tipo('no sirve'), 'queja');
  for (const id of entenderCharla('hola').charla!.opciones) assert.ok(TEMAS.some(x => x.id === id));
});

test('asistente: con saludo y pregunta, saluda y responde la pregunta', () => {
  const r = entenderCharla('Hola, ¿cuánto cuesta la urea?');
  assert.equal(r.charla, undefined);
  assert.equal(r.prefijo, '¡Hola!');
  assert.ok(responderTexto(r.resto, datos).fertilizantes.length > 0);
  assert.equal(entenderCharla('buenos días, ¿qué es un bulto?').prefijo, '¡Buenos días!');
  // Sin charla, lo escrito pasa entero al buscador; "si" o "no" dentro de una pregunta no la cambian.
  assert.deepEqual(entenderCharla('urea'), { resto: 'urea' });
  assert.equal(entenderCharla('si aplico urea').charla, undefined);
  assert.equal(entenderCharla('no encuentro la urea').charla, undefined);
});
