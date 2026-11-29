import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, leerReferencias, repositorioProductos } from '../lib/db';
import { atajoPorId, entenderCharla, INICIO, responderTexto, tema, type Bloque } from '../lib/asistente';
import { nombrePaso, pasoActual, posicionPaso, type AvanceLote } from '../lib/avance';
import { pesos } from '../lib/formato';
import { terminoGlosario } from '../lib/glosario';
import { useCapaAtras } from '../lib/navegacion';
import { regionesDelCultivo } from '../lib/sugerencias';
import { guiaZona, resumenZonaLote } from '../lib/zonas';
import { departamentoNombrado, departamentoPreferido, nombreMes, precioParaDepartamento, resumenComposicion, type FertilizanteReferencia } from '../lib/referencias';
import type { Lote } from '../types';
import { AtajoResultado, type DestinoBusqueda } from './Buscador';

type Contenido = { de: 'asistente'; tema: string } | { de: 'asistente'; consulta: string } | { de: 'persona'; texto: string };
type Mensaje = Contenido & { id: number };

/** Mensajes que se conservan (la conversación sigue al cerrar y abrir el asistente). */
const MAXIMO_MENSAJES = 40;

/**
 * Asistente sin IA: un botón fijo abre una conversación con temas para elegir y una casilla para
 * escribir. Responde con textos de la app, el glosario, los atajos del buscador y los datos de la
 * persona (sus lotes y el costo de sus planes). Corre en el teléfono: no usa el servidor.
 */
export function Asistente({ avances, onIr }: { avances?: Map<string, AvanceLote>; onIr: (d: DestinoBusqueda) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([{ id: 0, de: 'asistente', tema: INICIO }]);
  const [texto, setTexto] = useState('');
  const siguienteId = useRef(1);
  const ultimo = useRef<HTMLDivElement>(null);
  const conversacion = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const lotes = useLiveQuery(() => db.lotes.orderBy('createdAt').reverse().toArray(), [], [] as Lote[]);
  const productos = useLiveQuery(async () => (await repositorioProductos.listar()).filter(p => p.id), [], []);
  const conjunto = useLiveQuery(async () => (await leerReferencias())?.conjunto ?? null, [], null);
  const fertilizantes = useMemo(() => conjunto?.fertilizantes ?? [] as FertilizanteReferencia[], [conjunto]);
  const regiones = useMemo(() => regionesDelCultivo(conjunto?.reglasDosis ?? [], 'papa'), [conjunto]);
  const departamento = useMemo(() => departamentoPreferido(lotes), [lotes]);

  // "Atrás" en el celular cierra el asistente.
  useCapaAtras(abierto, () => setAbierto(false), undefined, false);
  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierto]);
  // La respuesta nueva se ve desde su comienzo (se desplaza solo la conversación, no la página).
  const idUltimo = mensajes[mensajes.length - 1].id;
  useEffect(() => {
    const m = ultimo.current, lista = conversacion.current;
    if (abierto && m && lista) lista.scrollTop = m.offsetTop - lista.offsetTop - 8;
  }, [idUltimo, abierto]);

  function abrir() {
    setAbierto(true);
    // El foco va al título (no a la casilla): en el celular, el teclado taparía las opciones.
    requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
  }
  function cerrar() {
    setAbierto(false);
    requestAnimationFrame(() => boton.current?.focus());
  }
  function agregar(...nuevos: Contenido[]) {
    setMensajes(ms => [...ms, ...nuevos.map(m => ({ ...m, id: siguienteId.current++ }))].slice(-MAXIMO_MENSAJES));
  }
  function elegir(id: string) {
    agregar({ de: 'persona', texto: tema(id).boton }, { de: 'asistente', tema: id });
  }
  function enviar() {
    const t = texto.trim();
    if (!t) return;
    setTexto('');
    agregar({ de: 'persona', texto: t }, { de: 'asistente', consulta: t });
  }
  /** Ir a una pantalla cierra el asistente (la conversación se conserva). */
  function ir(d: DestinoBusqueda) {
    setAbierto(false);
    onIr(d);
  }

  const datos = { lotes, productos, fertilizantes };

  function bloque(b: Bloque, i: number) {
    if (b.tipo === 'texto') return <p key={i}>{b.texto}</p>;
    if (b.tipo === 'glosario') {
      const t = terminoGlosario(b.id);
      return t && <p key={i} className="asistente-termino"><strong>{t.termino}:</strong> {t.definicion}{t.ejemplo && <> Por ejemplo: {t.ejemplo}</>}</p>;
    }
    if (b.tipo === 'atajo') {
      const a = atajoPorId(b.id);
      return a && <AtajoResultado key={i} a={a} lotes={lotes} onIr={ir} />;
    }
    if (!lotes.length) return <div key={i}><p>Aún no tienes lotes. Empieza por crear uno.</p><AtajoResultado a={atajoPorId('crear-lote')!} lotes={lotes} onIr={ir} /></div>;
    return <ul key={i} className="asistente-lotes">{lotes.map(l => {
      if (b.tipo === 'zonas') {
        const dep = departamentoNombrado(l);
        return <li key={l.id}>
          <span><strong>{l.nombre}</strong>{dep && <> ({dep})</>}: {resumenZonaLote(guiaZona(dep, regiones), l.zona)}</span>
          <button type="button" className="btn btn-outline btn-small" onClick={() => ir({ vista: 'detalle', loteId: l.id, paso: 'lote' })}>Abrir el paso 1 →</button>
        </li>;
      }
      const av = avances?.get(l.id);
      if (!av) return null;
      if (b.tipo === 'mis-lotes') {
        const p = pasoActual(av);
        return <li key={l.id}>
          <span><strong>{l.nombre}</strong>: va en el paso {posicionPaso(p).numero}, {nombrePaso(p)}. {av.siguiente.texto}
            {av.tareas.pendientes > 0 && <> Tiene {av.tareas.pendientes} {av.tareas.pendientes === 1 ? 'tarea pendiente' : 'tareas pendientes'}.</>}</span>
          <button type="button" className="btn btn-outline btn-small" onClick={() => ir({ vista: 'detalle', loteId: l.id, paso: p })}>Abrir el paso {posicionPaso(p).numero} →</button>
        </li>;
      }
      return <li key={l.id}>
        <span><strong>{l.nombre}</strong>: {av.resumen.plan}.</span>
        <button type="button" className="btn btn-outline btn-small" onClick={() => ir({ vista: 'detalle', loteId: l.id, paso: 'plan' })}>Abrir el plan →</button>
      </li>;
    })}</ul>;
  }

  /** Lo escrito: primero la charla (saludos, gracias, despedidas); si hay una pregunta, la responde el buscador. */
  function respuestaLibre(consulta: string) {
    const { charla, prefijo, resto } = entenderCharla(consulta);
    if (charla) return <p>{charla.texto}</p>;
    const r = responderTexto(resto, datos);
    const nada = !r.atajo && !r.termino && !r.fertilizantes.length && !r.lotes.length;
    return <>
      {prefijo && <p>{prefijo}</p>}
      {nada && <p>No encontré eso en la app. Prueba con otras palabras (por ejemplo el nombre del fertilizante o lo que quieres hacer) o elige un tema.</p>}
      {r.lotes.map(l => <p key={l.id}><strong>{l.nombre}</strong>{avances?.get(l.id) && <>: {avances.get(l.id)!.siguiente.texto}</>} <button type="button" className="link-button" onClick={() => ir({ vista: 'detalle', loteId: l.id })}>Abrir el lote</button></p>)}
      {r.termino && <p className="asistente-termino"><strong>{r.termino.termino}:</strong> {r.termino.definicion}{r.termino.ejemplo && <> Por ejemplo: {r.termino.ejemplo}</>}</p>}
      {r.atajo && <AtajoResultado a={r.atajo} lotes={lotes} onIr={ir} />}
      {r.fertilizantes.length > 0 && <ul className="asistente-lotes">{r.fertilizantes.map(f => {
        const e = precioParaDepartamento(f, departamento) ?? (f.precios[0] ? { precio: f.precios[0] } : undefined);
        return <li key={f.id}><span><strong>{f.nombre}</strong> ({resumenComposicion(f)}){e && <>: {pesos(Math.round(e.precio.precioPromedioCop))} por {e.precio.presentacion} en {e.precio.departamento} ({nombreMes(e.precio.periodo)}, DANE).</>}</span></li>;
      })}</ul>}
    </>;
  }

  const ultimoMensaje = mensajes[mensajes.length - 1];
  const entendido = ultimoMensaje.de === 'asistente' && 'consulta' in ultimoMensaje ? entenderCharla(ultimoMensaje.consulta) : undefined;
  const opciones = ultimoMensaje.de !== 'asistente' ? [] : 'tema' in ultimoMensaje
    ? tema(ultimoMensaje.tema).opciones
    : entendido?.charla ? entendido.charla.opciones : responderTexto(entendido?.resto ?? '', datos).temas;
  const enBuscador = entendido && !entendido.charla ? entendido.resto : undefined;
  const despedida = entendido?.charla?.tipo === 'despedida';

  return <>
    {!abierto && <button ref={boton} type="button" className="asistente-boton" aria-expanded={false} aria-controls="asistente" onClick={abrir}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /></svg>
      Asistente
    </button>}
    {abierto && <section id="asistente" className="asistente-panel" role="dialog" aria-labelledby="asistente-titulo">
      <header className="asistente-cabeza">
        <div><strong id="asistente-titulo" ref={titulo} tabIndex={-1}>Asistente AgroFerti</strong><small>Responde con lo que está en la app. Funciona sin internet.</small></div>
        <button type="button" className="asistente-cerrar" aria-label="Cerrar el asistente" onClick={cerrar}>×</button>
      </header>
      <div ref={conversacion} className="asistente-mensajes" aria-live="polite">
        {mensajes.map(m => <div key={m.id} ref={m === ultimoMensaje ? ultimo : undefined} className={`asistente-msg asistente-msg-${m.de}`}>
          {m.de === 'persona' ? <p>{m.texto}</p> : 'tema' in m ? tema(m.tema).respuesta.map(bloque) : respuestaLibre(m.consulta)}
        </div>)}
        {ultimoMensaje.de === 'asistente' && <div className="asistente-opciones" role="group" aria-label="Elige un tema">
          {opciones.map(id => <button key={id} type="button" onClick={() => elegir(id)}>{tema(id).boton}</button>)}
          {enBuscador && <button type="button" onClick={() => ir({ vista: 'buscar', texto: enBuscador })}>Ver todo en el buscador</button>}
          {despedida && <button type="button" onClick={cerrar}>Cerrar el asistente</button>}
          {!('tema' in ultimoMensaje && ultimoMensaje.tema === INICIO) && <button type="button" className="asistente-inicio" onClick={() => elegir(INICIO)}>Volver al inicio</button>}
        </div>}
      </div>
      <form className="asistente-escribir" onSubmit={e => { e.preventDefault(); enviar(); }}>
        <label className="sr-only" htmlFor="asistente-texto">Escribe tu pregunta</label>
        <input id="asistente-texto" type="text" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Escribe tu pregunta…" autoComplete="off" enterKeyHint="send" />
        <button type="submit" className="btn btn-primary" disabled={!texto.trim()}>Enviar</button>
      </form>
    </section>}
  </>;
}
