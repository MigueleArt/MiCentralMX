import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, Check, Rocket, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useSesionActiva } from '../../auth/SesionContext';
import { db } from '../../db/db';
import { calcularPrimerosPasos, estaGuiaOculta, ocultarGuia } from './logicaPrimerosPasos';
import './primeros-pasos.css';

/**
 * Guía paso a paso para negocios nuevos: detecta automáticamente qué falta configurar
 * (productos → ranchos/proveedores → carga del día → clientes → primera venta).
 */
export function PrimerosPasos() {
  const { sesion, puede } = useSesionActiva();
  const negocioId = sesion.negocio.id;
  const [oculta, setOculta] = useState(() => estaGuiaOculta(negocioId));

  const conteos = useLiveQuery(async () => {
    const [productos, proveedores, cargas, compras, clientes, ventas] = await Promise.all([
      db.productos.toArray(),
      db.proveedores.toArray(),
      db.cargas.count(),
      db.compras.count(),
      db.clientes.toArray(),
      db.ventas.count(),
    ]);
    return {
      productos: productos.filter((p) => !p.archivadoEn).length,
      proveedores: proveedores.filter((p) => !p.archivadoEn).length,
      cargasOCompras: cargas + compras,
      clientes: clientes.filter((c) => !c.archivadoEn).length,
      ventas,
    };
  }, [negocioId]);

  if (oculta || !conteos) return null;

  const estado = calcularPrimerosPasos(conteos, puede);
  // Si el negocio ya completó todo el flujo inicial o el usuario no tiene pasos visibles, no ocupa espacio.
  if (estado.total === 0 || estado.todoListo) return null;

  const cerrar = () => {
    ocultarGuia(negocioId);
    setOculta(true);
  };

  return (
    <section className="card guia-inicial" aria-labelledby="guia-inicial-titulo">
      <div className="guia-inicial-top">
        <div style={{ minWidth: 0 }}>
          <span className="guia-inicial-badge">
            <Rocket className="ic" style={{ width: 14, height: 14 }} />
            Primeros pasos · {estado.completados} de {estado.total}
          </span>
          <h2 id="guia-inicial-titulo" className="t-sec" style={{ fontSize: 18 }}>
            Configura {sesion.negocio.nombre} en orden
          </h2>
          <p className="t-aux" style={{ marginTop: 2 }}>
            Sigue este flujo para dejar lista tu bodega y empezar a vender sin enredos.
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={cerrar} aria-label="Ocultar guía de primeros pasos" title="Ocultar guía">
          <X className="ic" />
        </button>
      </div>

      <div className="guia-barra" role="progressbar" aria-valuenow={estado.porcentaje} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${estado.porcentaje}%` }} />
      </div>

      <div className="guia-lista">
        {estado.pasos.map((paso) => {
          const esSiguiente = estado.siguiente?.id === paso.id;
          return (
            <div key={paso.id} className={`guia-paso${paso.completado ? ' hecho' : esSiguiente ? ' actual' : ''}`}>
              <span className="guia-num" aria-hidden="true">
                {paso.completado ? <Check className="ic" style={{ width: 16, height: 16 }} /> : paso.numero}
              </span>
              <div className="guia-paso-cuerpo">
                <p className="guia-paso-titulo">{paso.titulo}</p>
                <p className="guia-paso-desc">{paso.descripcion}</p>
              </div>
              {!paso.completado && (
                <Link
                  to={paso.ruta}
                  className={esSiguiente ? 'btn btn-p btn-sm' : 'btn btn-q btn-sm'}
                >
                  {paso.accion}
                  <ArrowRight className="ic" style={{ width: 15, height: 15 }} />
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
