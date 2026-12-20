import { DollarSign, PackagePlus, Pencil, Tag, Truck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useSesionActiva } from '../../auth/SesionContext';
import { EstadoVacio, Esqueleto } from '../../componentes/Estados';
import { Buscador } from '../../componentes/Formulario';
import { BannerSinConexion } from '../../componentes/Sincronizacion';
import { useCatalogo } from '../../hooks/useDatosLocales';
import { useFormato } from '../../hooks/useFormato';
import { EncabezadoPagina } from '../../layout/Encabezados';
import { D, formatoMXN } from '../../lib/dinero';

/**
 * Catálogo de productos y clasificaciones (separado del stock operativo de Carga del día / Inventario).
 * Permite dar de alta productos y tipos/calidades sin exigir precio fijo ni existencia inicial.
 */
export default function Productos() {
  const { puede } = useSesionActiva();
  const formato = useFormato();
  const catalogo = useCatalogo();
  const [q, setQ] = useState('');

  const lista = useMemo(() => {
    if (!catalogo) return [];
    const term = q.trim().toLowerCase();
    if (!term) return catalogo;
    return catalogo.filter(
      (p) =>
        p.producto.nombre.toLowerCase().includes(term) ||
        p.unidad.nombre.toLowerCase().includes(term) ||
        p.clasificaciones.some((c) => c.clasificacion.nombre.toLowerCase().includes(term)),
    );
  }, [catalogo, q]);

  if (!catalogo) {
    return (
      <>
        <EncabezadoPagina titulo="Productos" />
        <main className="pag-main"><Esqueleto texto="Cargando catálogo de productos…" /></main>
      </>
    );
  }

  const totalClasificaciones = catalogo.reduce((acc, p) => acc + p.clasificaciones.length, 0);

  const acciones = (
    <>
      {puede('catalogo.editar') && (
        <Link className="btn btn-p" to="/inventario/nuevo?desde=productos">
          <PackagePlus className="ic" />
          Agregar producto
        </Link>
      )}
      {puede('catalogo.editar_precios') && (
        <Link className="btn btn-s" to="/inventario/precios">
          <DollarSign className="ic" />
          Precios de hoy
        </Link>
      )}
      {puede('compras.crear') && (
        <Link className="btn btn-q" to="/carga/nueva">
          <Truck className="ic" />
          Cargar mercancía
        </Link>
      )}
    </>
  );

  let contenido;
  if (catalogo.length === 0) {
    contenido = (
      <EstadoVacio
        icono={Tag}
        titulo="Tu catálogo está vacío"
        texto="Registra aquí tus productos y sus clasificaciones (Primera, Segunda, etc.). No necesitas poner precio ni stock; la mercancía entra después en Carga del día."
        acciones={
          puede('catalogo.editar') && (
            <Link className="btn btn-p" to="/inventario/nuevo?desde=productos">
              <PackagePlus className="ic" />
              Agregar primer producto
            </Link>
          )
        }
      />
    );
  } else if (lista.length === 0) {
    contenido = (
      <EstadoVacio
        titulo="No encontramos productos"
        texto={`No hay productos ni clasificaciones que coincidan con “${q}”.`}
      />
    );
  } else if (formato === 'telefono') {
    contenido = (
      <section className="pila" aria-label="Catálogo de productos">
        {lista.map((p) => (
          <article key={p.producto.id} className="card" style={{ overflow: 'hidden' }}>
            <div className="fila-sep" style={{ padding: '12px 14px 8px' }}>
              <Link
                to={puede('catalogo.editar') ? `/inventario/${p.producto.id}/editar?desde=productos` : `/inventario/${p.producto.id}`}
                style={{ textDecoration: 'none', color: 'var(--texto)', minWidth: 0, flex: 1 }}
              >
                <h3 style={{ fontSize: 16, fontWeight: 600 }}>{p.producto.nombre}</h3>
                <p className="t-aux">
                  Por {p.unidad.nombre}
                  {p.producto.kilogramosPorUnidad ? ` · ${p.producto.kilogramosPorUnidad} kg` : ''}
                </p>
              </Link>
              {puede('catalogo.editar') && (
                <Link
                  className="icon-btn"
                  to={`/inventario/${p.producto.id}/editar?desde=productos`}
                  aria-label={`Editar ${p.producto.nombre}`}
                >
                  <Pencil className="ic-sm" />
                </Link>
              )}
            </div>
            {p.clasificaciones.map((c) => {
              const esVariable = D(c.clasificacion.precio).eq(0);
              return (
                <div key={c.clasificacion.id} className="fila-sep" style={{ padding: '8px 14px', borderTop: '1px solid var(--gris-1)', gap: 8 }}>
                  <span style={{ fontSize: 15, minWidth: 0 }}>{c.clasificacion.nombre}</span>
                  {esVariable ? (
                    <span className="pill pill-gris" style={{ fontSize: 12 }}>Precio variable</span>
                  ) : (
                    <span className="num" style={{ fontWeight: 600 }}>{formatoMXN(c.clasificacion.precio)}</span>
                  )}
                </div>
              );
            })}
          </article>
        ))}
      </section>
    );
  } else {
    contenido = (
      <div className="card tabla-card">
        <div className="tabla-scroll">
          <table className="tbl">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Se vende por</th>
                <th>Clasificaciones</th>
                <th>Precio de referencia</th>
                <th className="r">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.producto.id}>
                  <td>
                    <Link
                      to={`/inventario/${p.producto.id}`}
                      style={{ textDecoration: 'none', color: 'var(--texto)', fontWeight: 600 }}
                    >
                      {p.producto.nombre}
                    </Link>
                    {p.producto.kilogramosPorUnidad && (
                      <p className="t-aux">{p.producto.kilogramosPorUnidad} kg por {p.unidad.nombre}</p>
                    )}
                  </td>
                  <td style={{ textTransform: 'capitalize' }}>{p.unidad.nombre}</td>
                  <td>
                    <div className="fila" style={{ flexWrap: 'wrap', gap: 6 }}>
                      {p.clasificaciones.map((c) => (
                        <span key={c.clasificacion.id} className="pill pill-gris" style={{ fontSize: 12 }}>
                          {c.clasificacion.nombre}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <div className="pila" style={{ gap: 4 }}>
                      {p.clasificaciones.map((c) => {
                        const esVariable = D(c.clasificacion.precio).eq(0);
                        return (
                          <div key={c.clasificacion.id} className="fila" style={{ gap: 6, fontSize: 13 }}>
                            <span className="t-2">{c.clasificacion.nombre}:</span>
                            {esVariable ? (
                              <span className="t-aux" style={{ fontStyle: 'italic' }}>Variable</span>
                            ) : (
                              <span className="num" style={{ fontWeight: 600 }}>{formatoMXN(c.clasificacion.precio)}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </td>
                  <td className="r">
                    <div className="fila" style={{ justifyContent: 'flex-end', gap: 6 }}>
                      {puede('catalogo.editar') && (
                        <Link className="btn btn-q btn-sm" to={`/inventario/${p.producto.id}/editar?desde=productos`}>
                          <Pencil className="ic-sm" />
                          Editar
                        </Link>
                      )}
                      <Link className="btn btn-g btn-sm" to={`/inventario/${p.producto.id}`}>
                        Ver stock
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <>
      <EncabezadoPagina
        titulo="Productos"
        subtitulo={`${catalogo.length} ${catalogo.length === 1 ? 'producto' : 'productos'} · ${totalClasificaciones} clasificaciones`}
        acciones={acciones}
      />
      <main className="pag-main">
        <div className="pila-16">
          <BannerSinConexion />
          <div className="fila-sep" style={{ gap: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px' }}>
              <Buscador valor={q} alCambiar={setQ} etiqueta="Buscar producto" marcador="Buscar producto o clasificación…" />
            </div>
            {formato === 'telefono' && puede('catalogo.editar') && (
              <Link className="btn btn-p btn-sm" to="/inventario/nuevo?desde=productos">
                <PackagePlus className="ic-sm" />
                Agregar
              </Link>
            )}
          </div>
          {contenido}
        </div>
      </main>
    </>
  );
}
