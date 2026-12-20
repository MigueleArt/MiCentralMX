import { Check, LoaderCircle, PackagePlus, Pencil, Plus, Tag, Truck, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { mensajeError } from '../../api/cliente';
import { useSesionActiva } from '../../auth/SesionContext';
import { useAvisos } from '../../componentes/Avisos';
import { EstadoVacio, Esqueleto } from '../../componentes/Estados';
import { Buscador } from '../../componentes/Formulario';
import { BannerSinConexion } from '../../componentes/Sincronizacion';
import type { ProductoVista } from '../../dominio/consultas';
import { editarProducto } from '../../dominio/enLinea';
import { useCatalogo } from '../../hooks/useDatosLocales';
import { useFormato } from '../../hooks/useFormato';
import { EncabezadoPagina } from '../../layout/Encabezados';
import { D } from '../../lib/dinero';
import { nuevoId } from '../../lib/ids';
import { useConectividad } from '../../sync/conectividad';

/**
 * Catálogo de productos y clasificaciones (separado del stock operativo de Carga del día / Inventario).
 * Sin precios ni existencias: permite registrar productos y agregar clasificaciones rápido en línea.
 */
export default function Productos() {
  const { puede } = useSesionActiva();
  const avisar = useAvisos();
  const { enLinea } = useConectividad();
  const formato = useFormato();
  const catalogo = useCatalogo();
  const [q, setQ] = useState('');

  const [agregandoEn, setAgregandoEn] = useState<string | null>(null);
  const [nuevaClas, setNuevaClas] = useState('');
  const [errorClas, setErrorClas] = useState<string | null>(null);
  const [guardandoClas, setGuardandoClas] = useState(false);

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
  const puedeEditar = puede('catalogo.editar');

  const abrirAgregarClas = (productoId: string) => {
    setAgregandoEn(productoId);
    setNuevaClas('');
    setErrorClas(null);
  };

  const cerrarAgregarClas = () => {
    if (guardandoClas) return;
    setAgregandoEn(null);
    setNuevaClas('');
    setErrorClas(null);
  };

  const guardarNuevaClas = async (ev: FormEvent, p: ProductoVista) => {
    ev.preventDefault();
    const nombreLimpio = nuevaClas.trim();
    if (!nombreLimpio) {
      setErrorClas('Escribe el nombre de la clasificación.');
      return;
    }
    const yaExiste = p.clasificaciones.some(
      (c) => !c.clasificacion.archivadoEn && c.clasificacion.nombre.trim().toLowerCase() === nombreLimpio.toLowerCase(),
    );
    if (yaExiste) {
      setErrorClas('Esa clasificación ya existe en este producto.');
      return;
    }
    setGuardandoClas(true);
    setErrorClas(null);
    try {
      const activas = p.clasificaciones.filter((c) => !c.clasificacion.archivadoEn);
      await editarProducto(p.producto.id, {
        nombre: p.producto.nombre,
        unidadId: p.producto.unidadId,
        umbralBajo: D(p.producto.umbralBajo || 0).toString(),
        kilogramosPorUnidad: p.producto.kilogramosPorUnidad ?? null,
        clasificaciones: [
          ...activas.map((c) => ({
            id: c.clasificacion.id,
            nombre: c.clasificacion.nombre,
            precio: D(c.clasificacion.precio).toString(),
          })),
          {
            id: nuevoId(),
            nombre: nombreLimpio,
            precio: '0',
          },
        ],
      });
      avisar(`Clasificación “${nombreLimpio}” agregada a ${p.producto.nombre}`);
      setAgregandoEn(null);
      setNuevaClas('');
    } catch (e) {
      setErrorClas(mensajeError(e));
    } finally {
      setGuardandoClas(false);
    }
  };

  const renderFormInline = (p: ProductoVista) => (
    <form
      onSubmit={(ev) => void guardarNuevaClas(ev, p)}
      className="pila-8"
      style={{
        marginTop: 10,
        padding: 10,
        borderRadius: 12,
        background: 'var(--primario-fondo, #f3f7f4)',
        border: '1px solid var(--borde)',
      }}
    >
      <div className="fila" style={{ gap: 8, alignItems: 'center' }}>
        <input
          type="text"
          className="inp"
          autoFocus
          placeholder="Ej. Tercera / Chico"
          aria-label={`Nueva clasificación para ${p.producto.nombre}`}
          value={nuevaClas}
          disabled={guardandoClas}
          onChange={(e) => {
            setNuevaClas(e.target.value);
            if (errorClas) setErrorClas(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') cerrarAgregarClas();
          }}
          style={{ flex: 1, minHeight: 40, padding: '6px 12px', fontSize: 14, background: 'var(--fondo-tarjeta, #fff)' }}
        />
        <button
          type="submit"
          className="btn btn-p btn-sm"
          disabled={guardandoClas || !enLinea}
          style={{ minHeight: 40, padding: '0 12px' }}
        >
          {guardandoClas ? <LoaderCircle className="ic-sm girar" /> : <Check className="ic-sm" />}
          Guardar
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Cancelar"
          disabled={guardandoClas}
          onClick={cerrarAgregarClas}
          style={{ width: 38, height: 38 }}
        >
          <X className="ic-sm" />
        </button>
      </div>
      {errorClas && <p className="err-msg" style={{ fontSize: 13 }}>{errorClas}</p>}
    </form>
  );

  const botonAgregarChip = (p: ProductoVista) =>
    puedeEditar ? (
      <button
        type="button"
        disabled={!enLinea}
        title={!enLinea ? 'Necesitas conexión para agregar clasificaciones' : `Agregar clasificación a ${p.producto.nombre}`}
        onClick={() => abrirAgregarClas(p.producto.id)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 10px',
          borderRadius: 999,
          border: '1px dashed var(--primario)',
          background: 'transparent',
          color: 'var(--primario)',
          fontSize: 12,
          fontWeight: 600,
          cursor: enLinea ? 'pointer' : 'not-allowed',
          opacity: enLinea ? 1 : 0.5,
        }}
      >
        <Plus size={14} />
        Clasificación
      </button>
    ) : null;

  const acciones = (
    <>
      {puedeEditar && (
        <Link className="btn btn-p" to="/inventario/nuevo?desde=productos">
          <PackagePlus className="ic" />
          Agregar producto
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
        texto="Registra aquí tus productos y sus clasificaciones (Primera, Segunda, etc.). La mercancía y el inventario entran después en Carga del día."
        acciones={
          puedeEditar && (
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
        {lista.map((p) => {
          const abierto = agregandoEn === p.producto.id;
          return (
            <article key={p.producto.id} className="card" style={{ padding: 14 }}>
              <div className="fila-sep" style={{ gap: 8, alignItems: 'flex-start' }}>
                <Link
                  to={puedeEditar ? `/inventario/${p.producto.id}/editar?desde=productos` : `/inventario/${p.producto.id}`}
                  style={{ textDecoration: 'none', color: 'var(--texto)', minWidth: 0, flex: 1 }}
                >
                  <h3 style={{ fontSize: 16, fontWeight: 600 }}>{p.producto.nombre}</h3>
                  <p className="t-aux">
                    Por {p.unidad.nombre}
                    {p.producto.kilogramosPorUnidad ? ` · ${p.producto.kilogramosPorUnidad} kg` : ''}
                  </p>
                </Link>
                {puedeEditar && (
                  <Link
                    className="icon-btn"
                    to={`/inventario/${p.producto.id}/editar?desde=productos`}
                    aria-label={`Editar ${p.producto.nombre}`}
                  >
                    <Pencil className="ic-sm" />
                  </Link>
                )}
              </div>
              <div className="fila" style={{ flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {p.clasificaciones.map((c) => (
                  <span key={c.clasificacion.id} className="pill pill-gris" style={{ fontSize: 13 }}>
                    {c.clasificacion.nombre}
                  </span>
                ))}
                {!abierto && botonAgregarChip(p)}
              </div>
              {abierto && renderFormInline(p)}
            </article>
          );
        })}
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
                <th className="r">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => {
                const abierto = agregandoEn === p.producto.id;
                return (
                  <tr key={p.producto.id}>
                    <td style={{ verticalAlign: 'top' }}>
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
                    <td style={{ textTransform: 'capitalize', verticalAlign: 'top' }}>{p.unidad.nombre}</td>
                    <td style={{ verticalAlign: 'top', minWidth: 280 }}>
                      <div className="fila" style={{ flexWrap: 'wrap', gap: 6 }}>
                        {p.clasificaciones.map((c) => (
                          <span key={c.clasificacion.id} className="pill pill-gris" style={{ fontSize: 13 }}>
                            {c.clasificacion.nombre}
                          </span>
                        ))}
                        {!abierto && botonAgregarChip(p)}
                      </div>
                      {abierto && renderFormInline(p)}
                    </td>
                    <td className="r" style={{ verticalAlign: 'top' }}>
                      <div className="fila" style={{ justifyContent: 'flex-end', gap: 6 }}>
                        {puedeEditar && (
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
                );
              })}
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
            {formato === 'telefono' && puedeEditar && (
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
