/**
 * Guía para elegir la zona del lote (28 de noviembre de 2026): las zonas de la Tabla 2 de Castro
 * Franco (2005) explicadas en palabras simples, con un consejo según el departamento del lote.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEPARTAMENTOS_COLOMBIA } from '../src/lib/departamentos.ts';
import { terminoGlosario } from '../src/lib/glosario.ts';
import { etiquetaZona, guiaZona, resumenZonaLote, textoGuiaZona, ZONAS_PAPA } from '../src/lib/zonas.ts';

interface Regla { cultivo: string; region: string | null; condicion: { nutriente: string | null; min: number | null; max: number | null }; recomendacion: { forma: string; minKgHa: number; maxKgHa: number }[] }
const reglas: Regla[] = JSON.parse(readFileSync(new URL('../data/referencias/dosis.json', import.meta.url), 'utf8'));
const regiones = [...new Set(reglas.filter(r => r.cultivo === 'papa' && r.region).map(r => r.region!))];
const SUBPARAMO = 'Subpáramos de Cundinamarca y Boyacá';
const ALTIPLANO = 'Altiplano Cundiboyacense, Nariño y Antioquia';

test('zonas: cada región de las referencias de papa tiene su explicación, con departamentos que existen', () => {
  assert.deepEqual(regiones, [SUBPARAMO, ALTIPLANO]);
  for (const r of regiones) assert.ok(ZONAS_PAPA[r], `falta la explicación de "${r}"`);
  for (const z of Object.values(ZONAS_PAPA)) for (const d of z.departamentos) assert.ok(DEPARTAMENTOS_COLOMBIA.includes(d), d);
});

test('zonas: "el subpáramo pide más" coincide con la tabla (cada rango del subpáramo es igual o mayor)', () => {
  const clave = (r: Regla) => `${r.condicion.nutriente}|${r.condicion.min}|${r.condicion.max}`;
  const sub = reglas.filter(r => r.region === SUBPARAMO);
  const alt = new Map(reglas.filter(r => r.region === ALTIPLANO).map(r => [clave(r), r]));
  assert.equal(sub.length, 7);
  for (const s of sub) {
    const a = alt.get(clave(s));
    assert.ok(a, clave(s));
    const [rs, ra] = [s.recomendacion[0], a.recomendacion[0]];
    assert.equal(rs.forma, ra.forma);
    assert.ok(rs.minKgHa >= ra.minKgHa && rs.maxKgHa >= ra.maxKgHa, `${rs.forma}: ${rs.minKgHa}-${rs.maxKgHa} frente a ${ra.minKgHa}-${ra.maxKgHa}`);
  }
  // El ejemplo del glosario sale de la tabla (P bajo: menos de 40 ppm).
  const pBajo = (region: string) => reglas.find(r => r.region === region && r.condicion.nutriente === 'P' && r.condicion.max === 40)!.recomendacion[0];
  assert.deepEqual([pBajo(SUBPARAMO).minKgHa, pBajo(SUBPARAMO).maxKgHa, pBajo(ALTIPLANO).minKgHa, pBajo(ALTIPLANO).maxKgHa], [350, 400, 300, 375]);
  assert.match(terminoGlosario('zona')!.ejemplo!, /350 a 400 kg\/ha en el subpáramo y de 300 a 375 kg\/ha en el altiplano/);
});

test('zonas: qué zona le corresponde según el departamento', () => {
  assert.deepEqual(guiaZona('Nariño', regiones), { tipo: 'una', departamento: 'Nariño', zona: ALTIPLANO });
  assert.deepEqual(guiaZona('Antioquia', regiones), { tipo: 'una', departamento: 'Antioquia', zona: ALTIPLANO });
  for (const d of ['Cundinamarca', 'Boyacá', 'Bogotá, D.C.']) assert.deepEqual(guiaZona(d, regiones), { tipo: 'varias', departamento: d, zonas: [SUBPARAMO, ALTIPLANO] });
  assert.deepEqual(guiaZona('Cauca', regiones), { tipo: 'ninguna', departamento: 'Cauca' });
  assert.deepEqual(guiaZona(undefined, regiones), { tipo: 'sin-departamento' });
  assert.equal(guiaZona('Nariño', []), undefined, 'sin referencias no aconseja');
  assert.equal(guiaZona('Nariño', [...regiones, 'Otra región nueva']), undefined, 'con una región que no conoce, no adivina');
});

test('zonas: los consejos dicen lo que dice la fuente, sin inventar una altura', () => {
  assert.match(textoGuiaZona(guiaZona('Nariño', regiones)!, regiones), /^Nariño solo está en la zona «Altiplano»/);
  const cundinamarca = textoGuiaZona(guiaZona('Cundinamarca', regiones)!, regiones);
  assert.match(cundinamarca, /^En Cundinamarca hay dos zonas: «Subpáramo» y «Altiplano»\. Elige según dónde está el lote\./);
  assert.match(cundinamarca, /no da una altura exacta/);
  assert.match(cundinamarca, /pregúntale a tu asistente técnico o a la UMATA/);
  const cauca = textoGuiaZona(guiaZona('Cauca', regiones)!, regiones);
  assert.match(cauca, /solo tiene zonas de Cundinamarca, Boyacá, Nariño y Antioquia; no incluye Cauca/);

  const guia = guiaZona('Nariño', regiones);
  assert.deepEqual(etiquetaZona(ALTIPLANO, guia), { texto: 'Le corresponde a Nariño', corresponde: true });
  assert.deepEqual(etiquetaZona(SUBPARAMO, guia), { texto: 'No incluye Nariño', corresponde: false });
  assert.equal(etiquetaZona(SUBPARAMO, guiaZona('Boyacá', regiones)), undefined, 'si las dos sirven, no marca ninguna');
});

test('zonas: resumen de cada lote para el asistente', () => {
  assert.equal(resumenZonaLote(guiaZona('Nariño', regiones), ALTIPLANO), 'Zona guardada: «Altiplano». En Nariño le corresponde «Altiplano».');
  assert.equal(resumenZonaLote(guiaZona('Boyacá', regiones)), 'Sin zona guardada. En Boyacá depende de dónde esté: «Subpáramo» o «Altiplano».');
  assert.match(resumenZonaLote(guiaZona(undefined, regiones)), /No tiene departamento: guárdalo en el paso 1/);
  assert.match(resumenZonaLote(guiaZona('Cauca', regiones)), /La tabla no incluye Cauca/);
});
