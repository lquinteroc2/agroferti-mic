import { Fragment, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, leerReferencias, repositorioProductos } from '../lib/db';
import { buscarEnApp, type Atajo, type GrupoBusqueda } from '../lib/buscador';
import { posicionPaso, type AvanceLote, type IdPaso } from '../lib/avance';
import { formatearNumero, pesos } from '../lib/formato';
import { departamentoPreferido, nombreMes, precioParaDepartamento, resumenComposicion, type FertilizanteReferencia } from '../lib/referencias';
import type { Lote } from '../types';

/** A dónde puede llevar un resultado (App hace la navegación). */
export type DestinoBusqueda =
  | { vista: 'inicio' | 'nuevo' | 'ayuda' | 'cuenta' | 'informe-general' }
  | { vista: 'detalle'; loteId: string; paso?: IdPaso }
  | { vista: 'informe'; loteId: string }
  | { vista: 'productos'; catalogo?: string; productoId?: string }
  | { vista: 'glosario'; texto?: string }
  /** El buscador con algo ya escrito (desde el asistente). */
  | { vista: 'buscar'; texto: string };

const SUGERENCIAS = ['¿Cómo registro una aplicación?', 'Bulto', 'Urea', 'P₂O₅', '¿Cuánto cuesta fertilizar?', 'Cerrar el ciclo'];
const MAXIMO = 5;

/**
 * Buscador general: cómo hacer cada cosa, los lotes, el glosario, los fertilizantes con precio del
 * DANE y Mis productos. Todo se busca en el teléfono (funciona sin internet y no usa el servidor).
 */
export function Buscador({ texto, onTexto, avances, onIr }: {
  texto: string;
  onTexto: (t: string) => void;
  avances?: Map<string, AvanceLote>;
  onIr: (d: DestinoBusqueda) => void;
}) {
  const lotes = useLiveQuery(() => db.lotes.orderBy('createdAt').reverse().toArray(), [], [] as Lote[]);
  const productos = useLiveQuery(async () => (await repositorioProductos.listar()).filter(p => p.id), [], []);
  const fertilizantes = useLiveQuery(async () => (await leerReferencias())?.conjunto.fertilizantes ?? [], [], [] as FertilizanteReferencia[]);
  const departamento = useMemo(() => departamentoPreferido(lotes), [lotes]);
  const r = useMemo(() => buscarEnApp(texto, { lotes, productos, fertilizantes }), [texto, lotes, productos, fertilizantes]);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => { campo.current?.focus(); }, []);
  const buscando = texto.trim().length > 0;
  const mostrados = Math.min(r.atajos.length, 3) + Math.min(r.lotes.length, MAXIMO) + Math.min(r.glosario.length, 3) + Math.min(r.fertilizantes.length, MAXIMO) + Math.min(r.productos.length, MAXIMO);
  /** Cada grupo de resultados; se muestran en el orden que da el buscador (primero el que mejor responde). */
  const grupos: Record<GrupoBusqueda, ReactNode> = {
    atajos: r.atajos.length > 0 && <section className="buscador-grupo" aria-labelledby="b-atajos">
      <h2 id="b-atajos">Cómo hacerlo en la app</h2>
      <ul className="buscador-lista">{r.atajos.slice(0, 3).map(a => <li key={a.id}><AtajoResultado a={a} lotes={lotes} onIr={onIr} /></li>)}</ul>
    </section>,
    lotes: r.lotes.length > 0 && <section className="buscador-grupo" aria-labelledby="b-lotes">
      <h2 id="b-lotes">Tus lotes</h2>
      <ul className="buscador-lista">{r.lotes.slice(0, MAXIMO).map(l => <li key={l.id}>
        <button type="button" className="lot-card resultado" onClick={() => onIr({ vista: 'detalle', loteId: l.id })}>
          <span className="lot-card-content"><strong>{l.nombre}</strong><span>{formatearNumero(l.areaM2)} m²{l.departamento ? ` · ${l.departamento}` : ''}</span>
            {avances?.get(l.id) && <small>{avances.get(l.id)!.siguiente.corto}</small>}</span>
          <span className="arrow" aria-hidden="true">›</span>
        </button>
      </li>)}</ul>
    </section>,
    glosario: r.glosario.length > 0 && <section className="buscador-grupo" aria-labelledby="b-glosario">
      <h2 id="b-glosario">Glosario</h2>
      <dl className="glosario-lista">{r.glosario.slice(0, 3).map(t => <div key={t.id} className="glosario-termino">
        <dt>{t.termino}</dt>
        <dd>{t.definicion}{t.ejemplo && <span className="termino-ejemplo">Por ejemplo: {t.ejemplo}</span>}{t.donde && <small className="glosario-donde">Dónde aparece: {t.donde}</small>}</dd>
      </div>)}</dl>
      {r.glosario.length > 3 && <button type="button" className="link-button" onClick={() => onIr({ vista: 'glosario', texto: r.consultas.glosario })}>Ver los {r.glosario.length} términos en el glosario</button>}
    </section>,
    fertilizantes: r.fertilizantes.length > 0 && <section className="buscador-grupo" aria-labelledby="b-fertilizantes">
      <h2 id="b-fertilizantes">Fertilizantes con precio del DANE</h2>
      <ul className="buscador-lista">{r.fertilizantes.slice(0, MAXIMO).map(f => {
        const eleccion = precioParaDepartamento(f, departamento) ?? (f.precios[0] ? { precio: f.precios[0] } : undefined);
        return <li key={f.id}><button type="button" className="lot-card resultado" onClick={() => onIr({ vista: 'productos', catalogo: f.nombre })}>
          <span className="lot-card-content"><strong>{f.nombre}</strong><span>{resumenComposicion(f)} · {f.empresa}</span>
            {eleccion && <small>{pesos(Math.round(eleccion.precio.precioPromedioCop))} por {eleccion.precio.presentacion} en {eleccion.precio.departamento} ({nombreMes(eleccion.precio.periodo)}, DANE)</small>}</span>
          <span className="arrow" aria-hidden="true">›</span>
        </button></li>;
      })}</ul>
      {r.fertilizantes.length > MAXIMO && <button type="button" className="link-button" onClick={() => onIr({ vista: 'productos', catalogo: r.consultas.fertilizantes })}>Ver los {r.fertilizantes.length} en Buscar fertilizantes</button>}
    </section>,
    productos: r.productos.length > 0 && <section className="buscador-grupo" aria-labelledby="b-productos">
      <h2 id="b-productos">Mis productos</h2>
      <ul className="buscador-lista">{r.productos.slice(0, MAXIMO).map(p => <li key={p.id}>
        <button type="button" className="lot-card resultado" onClick={() => onIr({ vista: 'productos', productoId: p.id })}>
          <span className="lot-card-content"><strong>{p.nombre}</strong>{p.producto && <span>{p.producto.contenido.map(c => `${c.forma} ${formatearNumero(c.porcentaje)}`).join(' · ')}</span>}</span>
          <span className="arrow" aria-hidden="true">›</span>
        </button>
      </li>)}</ul>
    </section>
  };

  return (
    <div className="page-narrow buscador">
      <div className="section-kicker">BUSCAR EN LA APP</div>
      <h1>¿Qué necesitas?</h1>
      <form role="search" onSubmit={e => e.preventDefault()}>
        <label className="catalogo-buscar">Escribe una palabra o una pregunta
          <input ref={campo} type="search" value={texto} onChange={e => onTexto(e.target.value)} placeholder="Ej. urea, bulto, ¿cómo registro una aplicación?" autoComplete="off" enterKeyHint="search" />
        </label>
      </form>
      {!buscando && <div className="buscador-inicio">
        <p className="muted">Busca cómo hacer algo en la app, tus lotes, las palabras del glosario, los fertilizantes con precio del DANE y tus productos. Funciona sin internet.</p>
        <div className="glosario-temas" role="group" aria-label="Ejemplos de búsqueda">
          {SUGERENCIAS.map(s => <button key={s} type="button" className="termino-chip" onClick={() => onTexto(s)}>{s}</button>)}
        </div>
      </div>}
      {buscando && <p className="hint" role="status">{mostrados === 0
        ? 'No encontré nada con esas palabras. Prueba con otra palabra, por ejemplo el nombre del producto o lo que quieres hacer.'
        : `${mostrados} ${mostrados === 1 ? 'resultado' : 'resultados'}, primero lo que más se parece`}</p>}

      {r.orden.map(g => <Fragment key={g}>{grupos[g]}</Fragment>)}
    </div>
  );
}

/** Un "cómo hacerlo": qué se hace y el botón que lleva allí (en los pasos del lote, uno por lote). */
export function AtajoResultado({ a, lotes, onIr }: { a: Atajo; lotes: ReadonlyArray<Lote>; onIr: (d: DestinoBusqueda) => void }) {
  const d = a.destino;
  const porLote = d.tipo === 'paso' || d.tipo === 'informe';
  const irALote = (l: Lote) => onIr(d.tipo === 'paso' ? { vista: 'detalle', loteId: l.id, paso: d.paso } : { vista: 'informe', loteId: l.id });
  const etiqueta = d.tipo === 'paso' ? `Abrir el paso ${posicionPaso(d.paso).numero}` : 'Abrir el informe';
  return (
    <div className="atajo">
      <strong>{a.titulo}</strong>
      <p>{a.texto}</p>
      <div className="atajo-botones">
        {!porLote && d.tipo === 'pantalla' && <button type="button" className="btn btn-outline btn-small" onClick={() => onIr(d.vista === 'catalogo' ? { vista: 'productos', catalogo: '' } : d.vista === 'productos' ? { vista: 'productos' } : d.vista === 'glosario' ? { vista: 'glosario' } : { vista: d.vista })}>Ir allí →</button>}
        {porLote && lotes.length === 0 && <button type="button" className="btn btn-outline btn-small" onClick={() => onIr({ vista: 'nuevo' })}>Primero crea un lote →</button>}
        {porLote && lotes.length === 1 && <button type="button" className="btn btn-outline btn-small" onClick={() => irALote(lotes[0])}>{etiqueta} de «{lotes[0].nombre}» →</button>}
        {porLote && lotes.length > 1 && <>
          <span className="hint">{etiqueta} de:</span>
          {lotes.slice(0, 4).map(l => <button key={l.id} type="button" className="btn btn-outline btn-small" onClick={() => irALote(l)}>{l.nombre}</button>)}
          {lotes.length > 4 && <button type="button" className="btn btn-outline btn-small" onClick={() => onIr({ vista: 'inicio' })}>Ver todos los lotes</button>}
        </>}
      </div>
    </div>
  );
}
