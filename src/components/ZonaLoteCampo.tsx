import type { ReactNode } from 'react';
import { descripcionZona, etiquetaZona, guiaZona, textoGuiaZona } from '../lib/zonas';

/**
 * Pregunta "¿En qué zona está tu lote?" con las zonas de las referencias explicadas en palabras
 * simples y un consejo según el departamento del lote. Se usa en el formulario del lote y en las
 * metas del plan. La opción "Todavía no sé" deja la zona sin elegir.
 */
export function ZonaLoteCampo({ nombre, regiones, valor, onCambiar, departamento, extra, sinDepartamento, textoNoSe, children }: {
  /** Nombre del grupo de opciones (único en la pantalla). */
  nombre: string;
  /** Zonas de las referencias para el cultivo. */
  regiones: ReadonlyArray<string>;
  /** Zona elegida ('' = sin elegir). */
  valor: string;
  onCambiar: (zona: string) => void;
  departamento?: string;
  /** Zona guardada que ya no está en las referencias: se muestra para no perderla. */
  extra?: { zona: string; nota: string };
  /** Consejo cuando el lote no tiene departamento (por defecto, el de la guía). */
  sinDepartamento?: string;
  /** Qué pasa si se deja sin elegir. */
  textoNoSe: string;
  children?: ReactNode;
}) {
  const guia = guiaZona(departamento, regiones);
  const consejo = !guia ? undefined : guia.tipo === 'sin-departamento' && sinDepartamento ? sinDepartamento : textoGuiaZona(guia, regiones);
  const opciones = extra && !regiones.includes(extra.zona) ? [...regiones, extra.zona] : regiones;

  return (
    <fieldset className="zona-lote">
      <legend>¿En qué zona está tu lote?</legend>
      <p className="zona-intro">{guia
        ? 'La tabla de metas de papa (Castro Franco, 2005) divide las zonas paperas en dos y pide cantidades distintas en cada una.'
        : 'Las referencias técnicas piden cantidades distintas según la zona.'}</p>
      {consejo && <p className={`hint${guia?.tipo === 'ninguna' ? ' hint-warn' : ''}`} role="status">{consejo}</p>}
      <div className="zona-opciones">
        {opciones.map(z => {
          const d = descripcionZona(z);
          const e = etiquetaZona(z, guia);
          return <label key={z} className={`zona-opcion${valor === z ? ' elegida' : ''}`}>
            <input type="radio" name={nombre} checked={valor === z} onChange={() => onCambiar(z)} />
            <span>
              <strong>{d?.corto ?? z}</strong>
              {e && <em className={`zona-etiqueta${e.corresponde ? ' corresponde' : ''}`}>{e.texto}</em>}
              {d && <small className="zona-nombre">{z}</small>}
              {d && <small>{d.descripcion}</small>}
              {z === extra?.zona && !regiones.includes(z) && <small>{extra.nota}</small>}
            </span>
          </label>;
        })}
        <label className={`zona-opcion${valor === '' ? ' elegida' : ''}`}>
          <input type="radio" name={nombre} checked={valor === ''} onChange={() => onCambiar('')} />
          <span><strong>Todavía no sé</strong><small>{textoNoSe}</small></span>
        </label>
      </div>
      {children}
    </fieldset>
  );
}
