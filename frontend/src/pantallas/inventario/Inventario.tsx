import { DollarSign, Ellipsis, Package, PackageMinus, PackagePlus, Pencil, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useSesionActiva } from '../../auth/SesionContext';
import { EstadoVacio, Esqueleto } from '../../componentes/Estados';
import { Buscador, Chips } from '../../componentes/Formulario';
import { InsigniaInventario } from '../../componentes/Insignias';
import { BannerSinConexion } from '../../componentes/Sincronizacion';
import type { ProductoVista } from '../../dominio/consultas';
import { cantidadConUnidad } from '../../dominio/formato';
import { useFormato } from '../../hooks/useFormato';
import { useCatalogo } from '../../hooks/useDatosLocales';
import { EncabezadoPagina } from '../../layout/Encabezados';
import { D, formatoMXN, sumar } from '../../lib/dinero';
import Decimal from 'decimal.js';
import { AlertasConciliacion } from './AlertasConciliacion';

import { buscarInventario, type FiltroInventario as Filtro } from '../../dominio/buscarInventario';
import './inventario.css';

/** Pantalla 15 (Inventario) e Inventario · PC 1440. */
export default function Inventario() {
  const { puede } = useSesionActiva();
  const formato = useFormato();
  const navegar = useNavigate();
  const catalogo = useCatalogo();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const filtro = (params.get('filtro') as Filtro) || 'todos';
  const setFiltro = (f: Filtro) => setParams(f === 'todos' ? {} : { filtro: f }, { replace: true });

  if (!catalogo) {
    return (
      <>
        <EncabezadoPagina titulo="Inventario" />
        <main className="pag-main"><Esqueleto texto="Cargando inventario…" /></main>
      </>
    );
  }

  const bajos = catalogo.filter((p) => p.clasificaciones.some((c) => c.bajo)).length;
  const sin = catalogo.filter((p) => p.clasificaciones.some((c) => c.sinExistencia)).length;
  const productosConKg = catalogo.filter((p) => p.producto.kilogramosPorUnidad);
  const totalKg = sumar(productosConKg.flatMap((p) => p.clasificaciones.map((c) => c.existencia.times(p.producto.kilogramosPorUnidad!))));
  const hayProductosSinPeso = catalogo.some((p) => !p.producto.kilogramosPorUnidad && p.clasificaciones.some((c) => c.existencia.gt(0)));
  const lista = buscarInventario(catalogo, q, filtro);
  const existencia = (p: ProductoVista, e: Decimal) => cantidadConUnidad(e.toString(), p.unidad);

  const acciones = (
    <>
      {puede('ventas.crear') && (
        <Link className="btn btn-p" to="/ventas/nueva">
          <ShoppingCart className="ic" />
          Venta rápida
        </Link>
      )}
      {puede('catalogo.editar_precios') && (
        <Link className="btn btn-s" to="/inventario/precios">
          <DollarSign className="ic" />
          Precios de hoy
        </Link>
      )}
      {puede('inventario.merma') && (
        <Link className="btn btn-q" to="/inventario/mermas">
          <PackageMinus className="ic" />
          Registrar merma
        </Link>
      )}
      {puede('catalogo.editar') && (
        <Link className="btn btn-p" to="/inventario/nuevo">
          <PackagePlus className="ic" />
          Agregar producto
        </Link>
      )}
    </>
  );

  let contenido;
  if (catalogo.length === 0)
    contenido = (
      <EstadoVacio
        icono={Package}
        titulo="Aún no hay productos"
        texto="Agrega tus productos con sus clasificaciones, existencia y precio."
        acciones={puede('catalogo.editar') && <Link className="btn btn-p" to="/inventario/nuevo">Agregar producto</Link>}
      />
    );
  else if (lista.length === 0)
    contenido = <EstadoVacio titulo="No encontramos productos" texto={q ? `No hay productos que coincidan con “${q}”.` : 'Ningún producto cumple este filtro.'} />;
  else if (formato === 'telefono')
    contenido = (
      <section className="pila" aria-label="Productos">
        <div className="fila t-aux" style={{ padding: '0 14px', fontWeight: 600 }}>
          <span style={{ flex: 1 }}>Clasificación</span>
          <span style={{ width: 92, textAlign: 'right' }}>Existencia</span>
          <span style={{ width: 64, textAlign: 'right' }}>Precio</span>
        </div>
        {lista.map((p) => (
          <article key={p.producto.id} className="card" style={{ overflow: 'hidden' }}>
            <Link to={`/inventario/${p.producto.id}`} style={{ display: 'block', padding: '12px 14px 6px', textDecoration: 'none', color: 'var(--texto)' }}>
              <h3 style={{ fontSize: 16, fontWeight: 600 }}>{p.producto.nombre}</h3>
            </Link>
            {p.clasificaciones.map((c) => (
              <div key={c.clasificacion.id} className="fila" style={{ padding: '8px 14px', borderTop: '1px solid var(--gris-1)', gap: 8 }}>
                <span style={{ flex: 1, minWidth: 0, fontSize: 15 }}>{c.clasificacion.nombre}</span>
                <span className="num" style={{ width: 92, textAlign: 'right', fontWeight: 600, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                  {existencia(p, c.existencia)}
                  <InsigniaInventario bajo={c.bajo} sin={c.sinExistencia} />
                </span>
                <span className="num" style={{ width: 64, textAlign: 'right' }}>
                  {D(c.clasificacion.precio).eq(0) ? <span className="t-aux">Variable</span> : formatoMXN(c.clasificacion.precio)}
                </span>
                {puede('ventas.crear') && c.existencia.gt(0) && (
                  <Link className="btn btn-p btn-sm" to={`/ventas/nueva?clasificacion=${c.clasificacion.id}`} aria-label={`Vender ${p.producto.nombre}, ${c.clasificacion.nombre}`} style={{ minHeight: 40, padding: '0 9px' }}>
                    Vender
                  </Link>
                )}
              </div>
            ))}
          </article>
        ))}
      </section>
    );
  else
    contenido = (
      <div className="card tabla-card">
        <div className="tabla-scroll">
          <table className="tbl">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Clasificación</th>
                <th className="r">Existencia</th>
                <th className="r">Precio</th>
                <th>Estado</th>
                <th className="r">Acción</th>
              </tr>
            </thead>
            <tbody>
              {lista.flatMap((p) =>
                p.clasificaciones.map((c) => (
                  <tr key={c.clasificacion.id}>
                    <td>
                      {(
                        <Link to={`/inventario/${p.producto.id}`} style={{ textDecoration: 'none', color: 'var(--texto)' }}>
                          <p style={{ fontWeight: 600 }}>{p.producto.nombre}</p>
                          <p className="t-aux">Por {p.unidad.nombre}</p>
                        </Link>
                      )}
                    </td>
                    <td><span className="inventario-clasificacion">{c.clasificacion.nombre}</span></td>
                    <td className="r num" style={{ fontWeight: 600 }}>{existencia(p, c.existencia)}</td>
                    <td className="r num">
                      {D(c.clasificacion.precio).eq(0) ? <span className="t-aux">Variable</span> : formatoMXN(c.clasificacion.precio)}
                    </td>
                    <td>
                      {c.sinExistencia || c.bajo ? (
                        <InsigniaInventario bajo={c.bajo} sin={c.sinExistencia} />
                      ) : (
                        <span className="bdg b-ok bdg-sm">Disponible</span>
                      )}
                    </td>
                    <td className="r">
                      <div className="fila" style={{ justifyContent: 'flex-end' }}>
                        {puede('ventas.crear') && c.existencia.gt(0) && (
                          <Link className="btn btn-p btn-sm" to={`/ventas/nueva?clasificacion=${c.clasificacion.id}`}>
                            <ShoppingCart className="ic" />
                            Vender
                          </Link>
                        )}
                        {(c.bajo || c.sinExistencia) && puede('compras.crear') && (
                          <Link className="btn btn-s btn-sm" to={`/compras/nueva?clasificacion=${c.clasificacion.id}`}>
                            <ShoppingCart className="ic" />
                            Registrar compra
                          </Link>
                        )}
                        {puede('catalogo.editar') && (
                          <Link className="btn btn-g btn-sm" to={`/inventario/${p.producto.id}/editar`}>
                            <Pencil className="ic" />
                            Editar
                          </Link>
                        )}
                        <button type="button" className="icon-btn" title="Más acciones" aria-label={`Ver ${p.producto.nombre}`} onClick={() => navegar(`/inventario/${p.producto.id}`)}>
                          <Ellipsis className="ic" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </div>
    );

  return (
    <>
      <EncabezadoPagina
        titulo="Inventario"
        subtitulo={`${catalogo.length} ${catalogo.length === 1 ? 'producto' : 'productos'}${formato === 'pc' && bajos ? ` · ${bajos} con inventario bajo` : ''}`}
        acciones={acciones}
      />
      <main className="pag-main inventario-mejorado" style={formato === 'telefono' ? { paddingBottom: 88 } : undefined}>
        <BannerSinConexion />
        <AlertasConciliacion />
        <div className="inventario-busqueda">
          <Buscador valor={q} alCambiar={setQ} etiqueta="Buscar producto" marcador="Buscar producto o clasificación…" />
          <p className="t-aux">Busca por nombre o clasificación, por ejemplo: jitomate o primera.</p>
        </div>
        {totalKg.gt(0) && (
          <section className="card fila-entre" aria-label="Total disponible en kilogramos" style={{ padding: 16, background: 'var(--primario-fondo)', gap: 12 }}>
            <div>
              <p className="t-aux" style={{ color: 'var(--primario)' }}>{hayProductosSinPeso ? 'Peso estimado (presentaciones configuradas)' : 'Peso total disponible estimado'}</p>
              <p className="num" style={{ color: 'var(--primario)', fontSize: 26, fontWeight: 800 }}>{totalKg.toString()} kg</p>
              {hayProductosSinPeso && <p className="t-aux">Configura los kg por unidad en los productos restantes para incluirlos.</p>}
            </div>
            <Package className="ic" style={{ width: 28, height: 28, color: 'var(--primario)' }} />
          </section>
        )}
        <Chips<Filtro>
          etiqueta="Filtrar inventario"
          valor={filtro}
          alCambiar={setFiltro}
          opciones={[
            { valor: 'todos', texto: 'Todos', cuenta: formato === 'pc' ? catalogo.length : undefined },
            { valor: 'bajo', texto: 'Inventario bajo', cuenta: bajos },
            { valor: 'sin', texto: 'Sin existencia', cuenta: sin },
          ]}
        />
        <p className="t-aux" role="status">
          {lista.length} {lista.length === 1 ? 'producto' : 'productos'} · {lista.reduce((n, p) => n + p.clasificaciones.length, 0)} clasificaciones visibles
        </p>
        {contenido}
        {formato === 'telefono' && puede('inventario.merma') && (
          <Link className="btn btn-q" to="/inventario/mermas">
            <PackageMinus className="ic" />
            Mermas / Ajustes
          </Link>
        )}
      </main>
      {formato === 'telefono' && puede('catalogo.editar') && (
        <Link className="btn btn-p btn-lg fab" to="/inventario/nuevo">
          <PackagePlus className="ic" />
          Agregar producto
        </Link>
      )}
    </>
  );
}
