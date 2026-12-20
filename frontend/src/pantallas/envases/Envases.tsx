import { useLiveQuery } from 'dexie-react-hooks';
import type { FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, Boxes, Check, CircleAlert, LoaderCircle, Minus, Plus, Scale, Truck, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useSesionActiva } from '../../auth/SesionContext';
import { useAvisos } from '../../componentes/Avisos';
import { EstadoVacio, Esqueleto } from '../../componentes/Estados';
import { InsigniaSync } from '../../componentes/Insignias';
import { saldosEnvases, type SaldoEnvaseCliente, type TitularEnvaseTipo } from '../../dominio/envases';
import { ErrorAlmacenamiento, ErrorValidacion } from '../../dominio/errores';
import { registrarMovimientoEnvase } from '../../dominio/operaciones';
import { useClientes, useProveedores } from '../../hooks/useDatosLocales';
import { EncabezadoSecundario } from '../../layout/Encabezados';
import { formatoRelativo } from '../../lib/fechas';
import './envases.css';

type TipoMovimiento = 'entrega' | 'devolucion' | 'saldo_inicial' | 'ajuste';
type FiltroEstado = 'todos' | 'pendientes' | 'al_corriente';
type FiltroTitular = 'todos' | 'cliente' | 'proveedor';

const comunes = ['Caja', 'Tara', 'Reja', 'Arpilla'];
const nombreTipo: Record<TipoMovimiento, string> = {
  entrega: 'Préstamo / Entrega',
  devolucion: 'Devolución',
  saldo_inicial: 'Saldo contado',
  ajuste: 'Ajuste',
};

const aEntero = (v: string | number) => Math.round(Number(v) || 0);

export default function Envases() {
  const { puede } = useSesionActiva();
  const avisar = useAvisos();
  const clientes = useClientes();
  const proveedores = useProveedores();
  const [params] = useSearchParams();
  const saldos = useLiveQuery(saldosEnvases);

  const proveedorParam = params.get('proveedor') ?? '';
  const clienteParam = params.get('cliente') ?? '';

  const [abierto, setAbierto] = useState(false);
  const [titularTipo, setTitularTipo] = useState<TitularEnvaseTipo>(proveedorParam ? 'proveedor' : 'cliente');
  const [clienteId, setClienteId] = useState(clienteParam);
  const [proveedorId, setProveedorId] = useState(proveedorParam);
  const [envase, setEnvase] = useState(params.get('envase') ?? 'Caja');
  const [tipo, setTipo] = useState<TipoMovimiento>('entrega');
  const [direccion, setDireccion] = useState<'aumenta' | 'reduce'>('aumenta');
  const [cantidad, setCantidad] = useState('1');
  const [nota, setNota] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [filtroTitular, setFiltroTitular] = useState<FiltroTitular>('todos');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [rapidoEnCurso, setRapidoEnCurso] = useState<string | null>(null);

  const registrados = saldos ?? [];
  const grupos = new Map<string, SaldoEnvaseCliente>();
  for (const g of registrados) grupos.set(`${g.titularTipo}:${g.titularId}:${g.envase.toLocaleLowerCase()}`, g);

  const totalPendientes = registrados.filter((g) => !g.soloRechazados && g.saldo > 0).reduce((n, g) => n + aEntero(g.saldo), 0);
  const cuentasConPendientes = registrados.filter((g) => !g.soloRechazados && g.saldo > 0).length;

  const filtro = busqueda.trim().toLocaleLowerCase();
  const lista = registrados.filter((g) => {
    if (filtro && !`${g.titularNombre} ${g.envase}`.toLocaleLowerCase().includes(filtro)) return false;
    if (filtroTitular !== 'todos' && g.titularTipo !== filtroTitular) return false;
    if (filtroEstado === 'pendientes') return !g.soloRechazados && g.saldo > 0;
    if (filtroEstado === 'al_corriente') return !g.soloRechazados && g.saldo <= 0;
    return true;
  });

  const clienteSeleccionado = clientes?.find((x) => x.cliente.id === clienteId)?.cliente;
  const proveedorSeleccionado = proveedores?.find((p) => p.id === proveedorId);
  const titularIdActivo = titularTipo === 'cliente' ? clienteId : proveedorId;
  const titularNombreActivo = titularTipo === 'cliente' ? clienteSeleccionado?.nombre : proveedorSeleccionado?.nombre;

  const grupoActual = titularIdActivo && envase.trim() ? grupos.get(`${titularTipo}:${titularIdActivo}:${envase.trim().toLocaleLowerCase()}`) : undefined;
  const saldoActualGrupo = aEntero(grupoActual?.saldo ?? 0);
  const cantidadNum = Math.max(0, aEntero(cantidad));
  const saldoResultante =
    tipo === 'entrega'
      ? saldoActualGrupo + cantidadNum
      : tipo === 'devolucion'
        ? saldoActualGrupo - cantidadNum
        : tipo === 'saldo_inicial'
          ? cantidadNum
          : direccion === 'aumenta'
            ? saldoActualGrupo + cantidadNum
            : saldoActualGrupo - cantidadNum;

  const opcionesEnvase = [...new Set([...comunes, ...registrados.map((g) => g.envase)])];

  const ponerCantidadEntera = (valor: number) => {
    const minimo = tipo === 'saldo_inicial' ? 0 : 1;
    setCantidad(String(Math.max(minimo, Math.round(valor))));
  };

  const registrar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const enteroFinal = aEntero(cantidad);
    if (tipo !== 'saldo_inicial' && enteroFinal < 1) {
      setError('Escribe un número entero mayor a 0.');
      return;
    }
    setGuardando(true);
    try {
      await registrarMovimientoEnvase({
        clienteId: titularTipo === 'cliente' ? clienteId : null,
        proveedorId: titularTipo === 'proveedor' ? proveedorId : null,
        envase: envase.trim(),
        tipo,
        cantidad: String(enteroFinal),
        direccion: tipo === 'ajuste' ? direccion : null,
        nota: nota.trim() || null,
        ventaId: titularTipo === 'cliente' ? params.get('venta') : null,
      });
      avisar(
        tipo === 'entrega'
          ? `+${enteroFinal} ${envase.trim()} prestadas`
          : tipo === 'devolucion'
            ? `-${enteroFinal} ${envase.trim()} devueltas`
            : tipo === 'saldo_inicial'
              ? 'Saldo inicial guardado'
              : 'Ajuste registrado',
      );
      setCantidad('1');
      setNota('');
      setTipo('entrega');
      setAbierto(false);
    } catch (err) {
      if (err instanceof ErrorValidacion) setError(err.message);
      else if (err instanceof ErrorAlmacenamiento) setError('No se pudo guardar en este dispositivo. Conservamos el formulario para intentar otra vez.');
      else setError(err instanceof Error ? err.message : 'No se pudo guardar el movimiento.');
    } finally {
      setGuardando(false);
    }
  };

  /** Acción de 1 toque en la tarjeta (+1 prestada o -1 devuelta) sin abrir el formulario. */
  const movimientoRapido = async (g: SaldoEnvaseCliente, modo: 'entrega' | 'devolucion') => {
    const clave = `${g.titularTipo}:${g.titularId}:${g.envase}:${modo}`;
    setRapidoEnCurso(clave);
    try {
      await registrarMovimientoEnvase({
        clienteId: g.titularTipo === 'cliente' ? g.titularId : null,
        proveedorId: g.titularTipo === 'proveedor' ? g.titularId : null,
        envase: g.envase,
        tipo: modo,
        cantidad: '1',
        direccion: null,
        nota: null,
        ventaId: null,
      });
      avisar(modo === 'entrega' ? `+1 ${g.envase} a ${g.titularNombre}` : `-1 ${g.envase} devuelta por ${g.titularNombre}`);
    } catch (err) {
      avisar(err instanceof Error ? err.message : 'No se pudo registrar el movimiento.', 'error');
    } finally {
      setRapidoEnCurso(null);
    }
  };

  const iniciar = (g?: SaldoEnvaseCliente, modo: TipoMovimiento = 'entrega') => {
    if (g) {
      setTitularTipo(g.titularTipo);
      setClienteId(g.clienteId ?? '');
      setProveedorId(g.proveedorId ?? '');
      setEnvase(g.envase);
    } else {
      setTitularTipo(proveedorParam ? 'proveedor' : 'cliente');
      setClienteId(clienteParam);
      setProveedorId(proveedorParam);
      setEnvase('Caja');
    }
    setTipo(modo);
    setCantidad(modo === 'saldo_inicial' ? String(Math.max(0, aEntero(g?.saldo ?? 0))) : '1');
    setNota('');
    setError('');
    setAbierto(true);
    window.setTimeout(() => document.getElementById('form-envases')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  return (
    <>
      <EncabezadoSecundario
        titulo="Cajas por recuperar"
        subtitulo="Préstamo y devolución a clientes, proveedores y ranchos"
        volverA={
          params.get('venta')
            ? `/ventas/${params.get('venta')}`
            : clienteParam
              ? `/clientes/${clienteParam}`
              : proveedorParam
                ? `/proveedores/${proveedorParam}`
                : '/mas'
        }
        conSync
        acciones={
          puede('envases.gestionar') ? (
            <button className="icon-btn" type="button" aria-label="Registrar movimiento" onClick={() => iniciar()}>
              <Plus className="ic" />
            </button>
          ) : undefined
        }
      />

      <main className="pag-main con-enc-sec con-barra">
        <div className="pila-16" style={{ width: '100%', maxWidth: 900, margin: '0 auto' }}>
          <div className="rejilla-2">
            <section className="card kpi">
              <p className="t-2">Cajas por recuperar</p>
              <p className="num valor" style={{ color: 'var(--color-primario-osc)' }}>{totalPendientes}</p>
              <p className="t-aux">Entre clientes y proveedores</p>
            </section>
            <section className="card kpi">
              <p className="t-2">Cuentas con cajas</p>
              <p className="num valor" style={{ color: cuentasConPendientes ? 'var(--aviso-texto)' : 'var(--texto)' }}>{cuentasConPendientes}</p>
              <p className="t-aux">Con saldo pendiente</p>
            </section>
          </div>

          {params.get('venta') && (
            <div className="aviso-linea info">
              <Boxes className="ic" />
              <span>Movimiento relacionado con la venta. Selecciona el cliente de esa venta.</span>
            </div>
          )}

          {abierto && (
            <form id="form-envases" className="card pila-16" style={{ padding: 18, scrollMarginTop: 82 }} onSubmit={(e) => void registrar(e)}>
              <div className="fila-entre">
                <div>
                  <h2 className="t-sec">Registrar movimiento</h2>
                  <p className="t-aux">Solo números enteros · Funciona sin conexión.</p>
                </div>
                <button className="icon-btn" type="button" aria-label="Cerrar formulario" onClick={() => setAbierto(false)}>×</button>
              </div>

              {/* Selector visual grande: Prestar vs Devolver */}
              <div className="field">
                <span className="flabel">¿Qué vas a registrar?</span>
                <div className="env-acciones-tipo" role="group" aria-label="Tipo de movimiento">
                  <button
                    type="button"
                    className={`env-tipo-btn${tipo === 'entrega' ? ' activo-entrega' : ''}`}
                    aria-pressed={tipo === 'entrega'}
                    onClick={() => {
                      setTipo('entrega');
                      if (aEntero(cantidad) < 1) setCantidad('1');
                    }}
                  >
                    <ArrowUpRight className="ic" />
                    Prestar cajas
                  </button>
                  <button
                    type="button"
                    className={`env-tipo-btn${tipo === 'devolucion' ? ' activo-devolucion' : ''}`}
                    aria-pressed={tipo === 'devolucion'}
                    onClick={() => {
                      setTipo('devolucion');
                      if (aEntero(cantidad) < 1) setCantidad('1');
                    }}
                  >
                    <ArrowDownLeft className="ic" />
                    Recibir devolución
                  </button>
                </div>
                {puede('envases.ajustar') && (
                  <div className="env-tipo-secundarios" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className={`chip${tipo === 'saldo_inicial' ? ' on' : ''}`}
                      onClick={() => {
                        setTipo('saldo_inicial');
                        setCantidad(String(Math.max(0, saldoActualGrupo)));
                      }}
                    >
                      <Scale className="ic" style={{ width: 14, height: 14 }} />
                      Contar saldo inicial
                    </button>
                    <button
                      type="button"
                      className={`chip${tipo === 'ajuste' ? ' on' : ''}`}
                      onClick={() => {
                        setTipo('ajuste');
                        if (aEntero(cantidad) < 1) setCantidad('1');
                      }}
                    >
                      Ajuste manual
                    </button>
                  </div>
                )}
              </div>

              {/* Selector: ¿A quién se prestan/devuelven? Cliente vs Proveedor/Rancho */}
              {!params.get('venta') && (
                <div className="field">
                  <span className="flabel">¿Con quién es el movimiento?</span>
                  <div className="env-acciones-tipo" role="group" aria-label="Tipo de destinatario">
                    <button
                      type="button"
                      className={`env-tipo-btn${titularTipo === 'cliente' ? ' activo-entrega' : ''}`}
                      aria-pressed={titularTipo === 'cliente'}
                      onClick={() => setTitularTipo('cliente')}
                    >
                      <Users className="ic" />
                      Cliente
                    </button>
                    <button
                      type="button"
                      className={`env-tipo-btn${titularTipo === 'proveedor' ? ' activo-entrega' : ''}`}
                      aria-pressed={titularTipo === 'proveedor'}
                      onClick={() => setTitularTipo('proveedor')}
                    >
                      <Truck className="ic" />
                      Proveedor / Rancho
                    </button>
                  </div>
                </div>
              )}

              {titularTipo === 'cliente' ? (
                <div className="field">
                  <label className="flabel" htmlFor="envase-cliente">Cliente</label>
                  <select id="envase-cliente" className="inp" value={clienteId} onChange={(e) => setClienteId(e.target.value)} required disabled={!!params.get('venta')}>
                    <option value="">Seleccionar cliente…</option>
                    {(clientes ?? []).map((c) => <option key={c.cliente.id} value={c.cliente.id}>{c.cliente.nombre}</option>)}
                  </select>
                  {clienteSeleccionado && (
                    <span className="hint">
                      {params.get('venta') ? 'Cliente vinculado a la venta seleccionada.' : 'Solo mueve envases físicos, no modifica deudas de dinero.'}
                    </span>
                  )}
                </div>
              ) : (
                <div className="field">
                  <label className="flabel" htmlFor="envase-proveedor">Proveedor o rancho</label>
                  <select id="envase-proveedor" className="inp" value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} required>
                    <option value="">Seleccionar proveedor o rancho…</option>
                    {(proveedores ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({p.tipo === 'rancho_propio' ? 'Rancho propio' : 'Proveedor'})
                      </option>
                    ))}
                  </select>
                  {proveedorSeleccionado && (
                    <span className="hint">Cajas vacías prestadas para empaque o cosecha; separado de su liquidación en dinero.</span>
                  )}
                </div>
              )}

              <div className="field">
                <label className="flabel" htmlFor="envase-tipo">Tipo de envase</label>
                <div className="env-chips-rapidos" style={{ marginTop: 0, marginBottom: 6 }}>
                  {opcionesEnvase.map((x) => (
                    <button
                      key={x}
                      type="button"
                      className={`chip${envase.toLocaleLowerCase() === x.toLocaleLowerCase() ? ' on' : ''}`}
                      onClick={() => setEnvase(x)}
                    >
                      {x}
                    </button>
                  ))}
                </div>
                <input id="envase-tipo" className="inp" value={envase} onChange={(e) => setEnvase(e.target.value)} maxLength={60} placeholder="Otro tipo de envase" required />
              </div>

              {tipo === 'ajuste' && (
                <div className="field">
                  <span className="flabel">Efecto del ajuste</span>
                  <div className="seg" role="group" aria-label="Dirección del ajuste">
                    <button type="button" aria-pressed={direccion === 'aumenta'} onClick={() => setDireccion('aumenta')}>＋ Aumenta saldo</button>
                    <button type="button" aria-pressed={direccion === 'reduce'} onClick={() => setDireccion('reduce')}>− Reduce saldo</button>
                  </div>
                </div>
              )}

              {/* Stepper de cantidad estrictamente entera + botones rápidos */}
              <div className="field">
                <label className="flabel" htmlFor="envase-cantidad">
                  {tipo === 'saldo_inicial'
                    ? 'Cantidad contada actualmente'
                    : tipo === 'devolucion'
                      ? '¿Cuántas devolvió?'
                      : tipo === 'ajuste'
                        ? 'Cantidad a ajustar'
                        : '¿Cuántas se lleva?'}
                </label>
                <div className="env-stepper">
                  <button
                    type="button"
                    className="env-stepper-btn"
                    aria-label="Restar 1"
                    disabled={cantidadNum <= (tipo === 'saldo_inicial' ? 0 : 1)}
                    onClick={() => ponerCantidadEntera(cantidadNum - 1)}
                  >
                    <Minus className="ic" />
                  </button>
                  <input
                    id="envase-cantidad"
                    className="inp num"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value.replace(/\D/g, ''))}
                    required
                  />
                  <button
                    type="button"
                    className="env-stepper-btn"
                    aria-label="Sumar 1"
                    onClick={() => ponerCantidadEntera(cantidadNum + 1)}
                  >
                    <Plus className="ic" />
                  </button>
                </div>
                <div className="env-chips-rapidos">
                  {[2, 5, 10, 20].map((n) => (
                    <button key={n} type="button" className="chip" onClick={() => ponerCantidadEntera(cantidadNum + n)}>
                      +{n}
                    </button>
                  ))}
                  {tipo === 'devolucion' && saldoActualGrupo > 0 && (
                    <button
                      type="button"
                      className="chip on"
                      onClick={() => ponerCantidadEntera(saldoActualGrupo)}
                    >
                      Devolver todas ({saldoActualGrupo})
                    </button>
                  )}
                </div>
              </div>

              {/* Vista previa en vivo del saldo resultante */}
              {titularNombreActivo && envase.trim() && (
                <div className="env-preview-saldo">
                  <span>
                    {titularNombreActivo} ({envase.trim()}): tiene <b>{saldoActualGrupo}</b>
                  </span>
                  <strong>
                    → quedará con {saldoResultante} {saldoResultante === 0 ? '(al corriente)' : ''}
                  </strong>
                </div>
              )}

              <div className="field">
                <label className="flabel" htmlFor="envase-nota">
                  Nota <span style={{ fontWeight: 400 }}>{tipo === 'ajuste' ? '(obligatoria)' : '(opcional)'}</span>
                </label>
                <input
                  id="envase-nota"
                  className="inp"
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  maxLength={300}
                  placeholder={
                    tipo === 'ajuste'
                      ? 'Motivo del ajuste'
                      : titularTipo === 'proveedor'
                        ? 'Ej. Se llevó cajas vacías para el corte de mañana'
                        : 'Ej. Se las llevó con la compra de jitomate'
                  }
                  required={tipo === 'ajuste'}
                />
              </div>

              {error && (
                <div className="aviso-linea err" role="alert">
                  <CircleAlert className="ic" />
                  <span>{error}</span>
                </div>
              )}

              <div className="fila" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button className="btn btn-q" type="button" onClick={() => setAbierto(false)}>Cancelar</button>
                <button className="btn btn-p" type="submit" disabled={guardando || !puede('envases.gestionar')}>
                  {guardando ? <LoaderCircle className="ic girar" /> : <Check className="ic" />}
                  {tipo === 'entrega' ? `Prestar ${cantidadNum || 0}` : tipo === 'devolucion' ? `Descontar ${cantidadNum || 0}` : 'Guardar movimiento'}
                </button>
              </div>
            </form>
          )}

          {/* Buscador y filtros rápidos */}
          <div className="pila" style={{ gap: 10 }}>
            <label className="sr" htmlFor="buscar-envases">Buscar envases por cliente o proveedor</label>
            <input
              id="buscar-envases"
              className="inp"
              placeholder="Buscar cliente, proveedor, rancho o envase…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <div className="fila" style={{ flexWrap: 'wrap', gap: 6 }}>
              <button type="button" className={`chip${filtroTitular === 'todos' ? ' on' : ''}`} onClick={() => setFiltroTitular('todos')}>
                Todos ({registrados.length})
              </button>
              <button type="button" className={`chip${filtroTitular === 'cliente' ? ' on' : ''}`} onClick={() => setFiltroTitular('cliente')}>
                <Users className="ic" style={{ width: 14, height: 14 }} />
                Clientes
              </button>
              <button type="button" className={`chip${filtroTitular === 'proveedor' ? ' on' : ''}`} onClick={() => setFiltroTitular('proveedor')}>
                <Truck className="ic" style={{ width: 14, height: 14 }} />
                Proveedores / Ranchos
              </button>
              <button type="button" className={`chip${filtroEstado === 'pendientes' ? ' on' : ''}`} onClick={() => setFiltroEstado(filtroEstado === 'pendientes' ? 'todos' : 'pendientes')}>
                Por recuperar ({cuentasConPendientes})
              </button>
              <button type="button" className={`chip${filtroEstado === 'al_corriente' ? ' on' : ''}`} onClick={() => setFiltroEstado(filtroEstado === 'al_corriente' ? 'todos' : 'al_corriente')}>
                Al corriente
              </button>
            </div>
          </div>

          {!saldos ? (
            <Esqueleto filas={3} />
          ) : lista.length === 0 ? (
            <EstadoVacio
              icono={Boxes}
              titulo={registrados.length ? 'No hay coincidencias' : 'Sin movimientos de cajas'}
              texto={registrados.length ? 'Prueba con otro filtro o nombre.' : 'Registra cuántas cajas se llevó un cliente o un proveedor/rancho para comenzar a descontarlas cuando las devuelvan.'}
              acciones={puede('envases.gestionar') ? <button className="btn btn-p" onClick={() => iniciar()}><Plus className="ic" />Prestar cajas</button> : undefined}
            />
          ) : (
            <section className="pila" aria-label="Saldos de envases">
              {lista.map((g) => {
                const saldoEnt = aEntero(g.saldo);
                const claveMas = `${g.titularTipo}:${g.titularId}:${g.envase}:entrega`;
                const claveMenos = `${g.titularTipo}:${g.titularId}:${g.envase}:devolucion`;
                return (
                  <article className="card pila" key={`${g.titularTipo}:${g.titularId}:${g.envase}`} style={{ padding: 14, gap: 10 }}>
                    <div className="fila-entre" style={{ alignItems: 'flex-start' }}>
                      <div style={{ minWidth: 0 }}>
                        <div className="fila" style={{ flexWrap: 'wrap', gap: 6 }}>
                          <h2 style={{ fontSize: 16, lineHeight: '22px', fontWeight: 650 }}>{g.titularNombre}</h2>
                          <span className={`bdg bdg-sm ${g.titularTipo === 'proveedor' ? 'b-info' : 'b-neu'}`}>
                            {g.titularTipo === 'proveedor' ? 'Proveedor / Rancho' : 'Cliente'}
                          </span>
                        </div>
                        <p className="t-2">{g.envase} · {g.movimientos.length} {g.movimientos.length === 1 ? 'movimiento' : 'movimientos'}</p>
                      </div>
                      <div style={{ textAlign: 'right', flex: 'none' }}>
                        <p
                          className="num"
                          style={{
                            fontSize: 24,
                            lineHeight: '28px',
                            fontWeight: 750,
                            color: saldoEnt < 0 ? 'var(--info-texto)' : saldoEnt > 0 ? 'var(--color-primario-osc)' : 'var(--texto)',
                          }}
                        >
                          {g.soloRechazados ? '—' : `${Math.abs(saldoEnt)}`}
                          {!g.soloRechazados && <span style={{ fontSize: 14, fontWeight: 600, marginLeft: 4 }}>{g.envase}</span>}
                        </p>
                        {g.soloRechazados ? (
                          <span className="bdg bdg-sm b-errt">Movimiento rechazado</span>
                        ) : (
                          <span className={`bdg bdg-sm ${saldoEnt > 0 ? 'b-warn' : saldoEnt < 0 ? 'b-info' : 'b-ok'}`}>
                            {saldoEnt > 0 ? 'Por recuperar' : saldoEnt < 0 ? 'A favor' : 'Al corriente'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pila" style={{ gap: 4 }}>
                      {g.movimientos.slice(0, 3).map((m) => {
                        const icon = m.tipo === 'entrega' ? <ArrowUpRight className="ic" /> : m.tipo === 'devolucion' ? <ArrowDownLeft className="ic" /> : m.tipo === 'saldo_inicial' ? <Scale className="ic" /> : <Boxes className="ic" />;
                        const efecto = m.tipo === 'entrega' ? 'Prestadas' : m.tipo === 'devolucion' ? 'Devueltas' : m.tipo === 'saldo_inicial' ? 'Saldo contado' : m.direccion === 'aumenta' ? 'Ajuste +' : 'Ajuste −';
                        return (
                          <div className="fila" key={m.id} style={{ color: 'var(--texto-2)', fontSize: 13, minHeight: 24, flexWrap: 'wrap' }}>
                            {icon}
                            <span style={{ flex: 1 }}>
                              {efecto}: <strong style={{ color: 'var(--texto)' }}>{aEntero(m.cantidad)}</strong>
                              {m.nota ? ` · ${m.nota}` : ''}
                              <span className="t-aux"> · {m.usuarioNombre}</span>
                              {m.ventaId && <> · <Link to={`/ventas/${m.ventaId}`}>Ver venta</Link></>}
                            </span>
                            <InsigniaSync estado={m.sincronizacion} />
                            <span className="t-aux">{formatoRelativo(m.creadoEnDispositivo)}</span>
                          </div>
                        );
                      })}
                    </div>

                    {g.movimientos.length > 3 && (
                      <details>
                        <summary className="enlace" style={{ cursor: 'pointer', fontSize: 13.5 }}>
                          Ver historial completo ({g.movimientos.length})
                        </summary>
                        <div className="pila" style={{ gap: 4, marginTop: 8 }}>
                          {g.movimientos.slice(3).map((m) => (
                            <p className="t-aux" key={m.id}>
                              {nombreTipo[m.tipo]} · <strong>{aEntero(m.cantidad)}</strong> · {formatoRelativo(m.creadoEnDispositivo)}
                              {m.nota ? ` · ${m.nota}` : ''}
                            </p>
                          ))}
                        </div>
                      </details>
                    )}

                    {puede('envases.gestionar') && (
                      <div className="fila" style={{ flexWrap: 'wrap', gap: 6, borderTop: '1px solid var(--gris-1)', paddingTop: 10 }}>
                        <button
                          type="button"
                          className="env-rapido-card"
                          disabled={rapidoEnCurso === claveMas}
                          onClick={() => void movimientoRapido(g, 'entrega')}
                          title="Sumar 1 caja prestada"
                        >
                          +1
                        </button>
                        {saldoEnt > 0 && (
                          <button
                            type="button"
                            className="env-rapido-card"
                            disabled={rapidoEnCurso === claveMenos}
                            onClick={() => void movimientoRapido(g, 'devolucion')}
                            title="Descontar 1 caja devuelta"
                          >
                            −1
                          </button>
                        )}
                        <button className="btn btn-q btn-sm" type="button" onClick={() => iniciar(g, 'entrega')}>
                          <ArrowUpRight className="ic" />
                          Prestar más
                        </button>
                        <button className="btn btn-p btn-sm" type="button" onClick={() => iniciar(g, 'devolucion')}>
                          <ArrowDownLeft className="ic" />
                          Devolver
                        </button>
                        {puede('envases.ajustar') && (
                          <button className="btn btn-g btn-sm" type="button" onClick={() => iniciar(g, 'ajuste')}>
                            Ajustar
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          )}
        </div>
      </main>

      {puede('envases.gestionar') && (
        <div className="barra-accion">
          <button className="btn btn-p btn-lg" style={{ flex: 1 }} onClick={() => iniciar(undefined, 'entrega')}>
            <Plus className="ic" />
            Prestar o descontar cajas
          </button>
        </div>
      )}
    </>
  );
}
