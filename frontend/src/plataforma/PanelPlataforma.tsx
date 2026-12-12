import {
  MODULOS_CATALOGO,
  PLANES_CATALOGO,
  type EstadoSuscripcionBase,
  type EstadoSuscripcionVista,
  type MetodoPagoSuscripcion,
  type ModuloPlataforma,
  type NegocioPlataforma,
  type PagoSuscripcion,
  type PlanSuscripcion,
  type ResumenPlataforma,
} from '@micentralmx/shared/plataforma';
import {
  AlertTriangle,
  Building2,
  Check,
  CreditCard,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAvisos } from '../componentes/Avisos';
import { Marca } from '../componentes/Marca';
import { MODO_DEMO } from '../config';
import { formatoMXN } from '../lib/dinero';
import {
  actualizarNegocioPlataforma,
  crearNegocioPlataforma,
  guardarTokenPlataforma,
  leerTokenPlataforma,
  listarNegociosPlataforma,
  listarPagosPlataforma,
  obtenerResumenPlataforma,
  registrarPagoPlataforma,
} from './apiPlataforma';
import './plataforma.css';

type Seccion = 'resumen' | 'negocios' | 'pagos' | 'planes';

const ETIQUETA_ESTADO: Record<EstadoSuscripcionVista, string> = {
  activa: 'Activa',
  prueba: 'En prueba',
  por_vencer: 'Por vencer',
  vencida: 'Vencida',
  suspendida: 'Suspendida',
};

const ETIQUETA_PLAN: Record<PlanSuscripcion, string> = {
  prueba: 'Prueba 14 días',
  basico: 'Básico',
  profesional: 'Profesional',
  empresarial: 'Empresarial',
};

function fechaCorta(iso: string | null): string {
  if (!iso) return 'Sin fecha';
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

function isoAInputFecha(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toISOString().slice(0, 10);
}

export default function PanelPlataforma() {
  const avisar = useAvisos();
  const [token, setToken] = useState<string>(() => leerTokenPlataforma());
  const [tokenInput, setTokenInput] = useState('');
  const [errorLogin, setErrorLogin] = useState<string | null>(null);
  const [validando, setValidando] = useState(false);

  const [seccion, setSeccion] = useState<Seccion>('resumen');
  const [cargando, setCargando] = useState(false);
  const [resumen, setResumen] = useState<ResumenPlataforma | null>(null);
  const [negocios, setNegocios] = useState<NegocioPlataforma[]>([]);
  const [pagos, setPagos] = useState<PagoSuscripcion[]>([]);

  // Filtros de Negocios
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | EstadoSuscripcionVista>('todos');
  const [filtroPlan, setFiltroPlan] = useState<'todos' | PlanSuscripcion>('todos');

  // Modales
  const [modalNuevo, setModalNuevo] = useState<PlanSuscripcion | null>(null);
  const [modalEditar, setModalEditar] = useState<NegocioPlataforma | null>(null);
  const [modalPago, setModalPago] = useState<NegocioPlataforma | null>(null);

  const cargarTodo = useCallback(async (tok: string) => {
    setCargando(true);
    try {
      const [r, n, p] = await Promise.all([
        obtenerResumenPlataforma(tok),
        listarNegociosPlataforma(tok),
        listarPagosPlataforma(tok),
      ]);
      setResumen(r);
      setNegocios(n);
      setPagos(p);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    void cargarTodo(token).catch((e) => {
      guardarTokenPlataforma('');
      setToken('');
      setErrorLogin(e instanceof Error ? e.message : 'Sesión de plataforma inválida.');
    });
  }, [token, cargarTodo]);

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    const limpio = tokenInput.trim();
    if (!limpio) {
      setErrorLogin('Ingresa el token de plataforma (PLATAFORMA_TOKEN).');
      return;
    }
    setValidando(true);
    setErrorLogin(null);
    try {
      await obtenerResumenPlataforma(limpio);
      guardarTokenPlataforma(limpio);
      setToken(limpio);
      setTokenInput('');
    } catch (err) {
      setErrorLogin(err instanceof Error ? err.message : 'Token inválido.');
    } finally {
      setValidando(false);
    }
  };

  const entrarDemo = () => {
    guardarTokenPlataforma('demo-superadmin');
    setToken('demo-superadmin');
  };

  const cerrarSesion = () => {
    guardarTokenPlataforma('');
    setToken('');
    setResumen(null);
    setNegocios([]);
    setPagos([]);
  };

  const negociosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return negocios.filter((n) => {
      if (filtroEstado !== 'todos' && n.estadoCalculado !== filtroEstado) return false;
      if (filtroPlan !== 'todos' && n.plan !== filtroPlan) return false;
      if (!q) return true;
      return (
        n.nombre.toLowerCase().includes(q) ||
        (n.duenoNombre ?? '').toLowerCase().includes(q) ||
        (n.duenoUsuario ?? '').toLowerCase().includes(q) ||
        (n.ubicacion ?? '').toLowerCase().includes(q)
      );
    });
  }, [negocios, busqueda, filtroEstado, filtroPlan]);

  const alertasAtencion = useMemo(
    () => negocios.filter((n) => n.estadoCalculado === 'por_vencer' || n.estadoCalculado === 'vencida' || n.estadoCalculado === 'suspendida'),
    [negocios],
  );

  const alternarSuspension = async (n: NegocioPlataforma) => {
    const nuevoEstado: EstadoSuscripcionBase = n.estadoSuscripcion === 'suspendida' ? 'activa' : 'suspendida';
    try {
      await actualizarNegocioPlataforma(token, n.id, { estadoSuscripcion: nuevoEstado });
      avisar(nuevoEstado === 'suspendida' ? `${n.nombre} suspendido.` : `${n.nombre} reactivado.`, 'ok');
      await cargarTodo(token);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'No se pudo cambiar el estado.', 'error');
    }
  };

  /* -------------------- Pantalla de acceso Superadmin -------------------- */
  if (!token) {
    return (
      <div className="sa-login">
        <div className="sa-login-card">
          <span className="sa-badge-top">
            <ShieldCheck className="ic" style={{ width: 15, height: 15 }} />
            Consola Superadmin
          </span>
          <Marca tamano={38} texto={24} />
          <div>
            <h1 className="t-title" style={{ fontSize: 24 }}>Panel de Plataforma</h1>
            <p className="t-2" style={{ marginTop: 4 }}>
              Administra todos los negocios, suscripciones, módulos activos y cobros de MiCentralMX.
            </p>
          </div>

          <form className="pila-16" onSubmit={entrar}>
            <div className="pila">
              <label className="lbl" htmlFor="sa-token">Token de plataforma (PLATAFORMA_TOKEN)</label>
              <input
                id="sa-token"
                type="password"
                className="inp"
                placeholder="Pega tu PLATAFORMA_TOKEN"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                autoComplete="off"
              />
            </div>

            {errorLogin && (
              <p style={{ color: 'var(--error-texto)', fontSize: 13.5, fontWeight: 600 }}>{errorLogin}</p>
            )}

            <button type="submit" className="btn btn-p btn-lg btn-ancho" disabled={validando}>
              <KeyRound className="ic" />
              {validando ? 'Verificando…' : 'Entrar a la consola'}
            </button>

            {MODO_DEMO && (
              <button type="button" className="btn btn-q btn-lg btn-ancho" onClick={entrarDemo}>
                Entrar en modo demostración (4 bodegas de ejemplo)
              </button>
            )}
          </form>

          <Link to="/login" className="enlace" style={{ alignSelf: 'center', fontSize: 13.5 }}>
            ← Volver al inicio de sesión de bodega
          </Link>
        </div>
      </div>
    );
  }

  /* -------------------- Consola Superadmin activa -------------------- */
  return (
    <div className="sa-app">
      <aside className="sa-side" aria-label="Menú Superadmin">
        <div className="sa-side-marca">
          <Marca tamano={30} texto={18} />
          <p className="sa-side-sub">Superadmin · SaaS</p>
        </div>

        <button type="button" className={`sa-nav-btn${seccion === 'resumen' ? ' on' : ''}`} onClick={() => setSeccion('resumen')}>
          <LayoutDashboard className="ic" />
          Resumen Global
        </button>
        <button type="button" className={`sa-nav-btn${seccion === 'negocios' ? ' on' : ''}`} onClick={() => setSeccion('negocios')}>
          <Building2 className="ic" />
          Negocios y Cuentas
          <span className="bdg bdg-sm" style={{ marginLeft: 'auto', background: 'rgb(255 255 255 / 12%)', color: '#fff' }}>
            {negocios.length}
          </span>
        </button>
        <button type="button" className={`sa-nav-btn${seccion === 'pagos' ? ' on' : ''}`} onClick={() => setSeccion('pagos')}>
          <CreditCard className="ic" />
          Suscripciones y Cobros
        </button>
        <button type="button" className={`sa-nav-btn${seccion === 'planes' ? ' on' : ''}`} onClick={() => setSeccion('planes')}>
          <Layers className="ic" />
          Planes y Módulos
        </button>

        <div className="sa-side-pie">
          <Link to="/login" className="sa-nav-btn" style={{ textDecoration: 'none' }}>
            <Users className="ic" />
            Ir a app de bodega
          </Link>
          <button type="button" className="sa-nav-btn" onClick={cerrarSesion}>
            <LogOut className="ic" />
            Salir de plataforma
          </button>
        </div>
      </aside>

      <div className="sa-cuerpo">
        <nav className="sa-tabs-movil" aria-label="Secciones Superadmin">
          <button type="button" className={seccion === 'resumen' ? 'on' : ''} onClick={() => setSeccion('resumen')}>Resumen</button>
          <button type="button" className={seccion === 'negocios' ? 'on' : ''} onClick={() => setSeccion('negocios')}>Negocios ({negocios.length})</button>
          <button type="button" className={seccion === 'pagos' ? 'on' : ''} onClick={() => setSeccion('pagos')}>Cobros</button>
          <button type="button" className={seccion === 'planes' ? 'on' : ''} onClick={() => setSeccion('planes')}>Planes</button>
          <button type="button" onClick={cerrarSesion}>Salir</button>
        </nav>

        <header className="sa-header">
          <div>
            <h1 className="t-title" style={{ fontSize: 24 }}>
              {seccion === 'resumen' && 'Resumen Global de Plataforma'}
              {seccion === 'negocios' && 'Negocios y Cuentas Activas'}
              {seccion === 'pagos' && 'Suscripciones y Cobros SaaS'}
              {seccion === 'planes' && 'Planes y Módulos Disponibles'}
            </h1>
            <p className="t-aux">
              {MODO_DEMO ? 'Modo demostración · Datos simulados en memoria' : 'Conectado a PostgreSQL real (rol mc_plataforma)'}
            </p>
          </div>

          <div className="fila" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-q" onClick={() => void cargarTodo(token)} disabled={cargando}>
              <RefreshCw className={`ic${cargando ? ' girar' : ''}`} />
              Actualizar
            </button>
            <button type="button" className="btn btn-p" onClick={() => setModalNuevo('profesional')}>
              <Plus className="ic" />
              Nuevo negocio
            </button>
          </div>
        </header>

        <main className="sa-main">
          {/* ===================== VISTA 1: RESUMEN GLOBAL ===================== */}
          {seccion === 'resumen' && resumen && (
            <>
              <section className="sa-kpis">
                <div className="sa-kpi sa-kpi--verde">
                  <div className="sa-kpi-top">
                    <span>MRR Mensual Estimado</span>
                    <TrendingUp className="ic" style={{ width: 18, height: 18, color: '#0e5a47' }} />
                  </div>
                  <p className="sa-kpi-val num">{formatoMXN(resumen.mrrMensual)}</p>
                  <p className="t-aux">Cobrado este mes: <strong>{formatoMXN(resumen.cobradoMes)}</strong></p>
                </div>

                <div className="sa-kpi">
                  <div className="sa-kpi-top">
                    <span>Negocios Activos</span>
                    <Building2 className="ic" style={{ width: 18, height: 18 }} />
                  </div>
                  <p className="sa-kpi-val num">
                    {resumen.activos + resumen.porVencer} <span className="t-aux" style={{ fontSize: 15 }}>/ {resumen.totalNegocios}</span>
                  </p>
                  <p className="t-aux">{resumen.enPrueba} en prueba · {resumen.suspendidos} suspendidos</p>
                </div>

                <div className="sa-kpi">
                  <div className="sa-kpi-top">
                    <span>Ventas Globales (Mes)</span>
                    <CreditCard className="ic" style={{ width: 18, height: 18 }} />
                  </div>
                  <p className="sa-kpi-val num">{formatoMXN(resumen.ventasMesGlobalTotal)}</p>
                  <p className="t-aux">{resumen.ventasMesGlobalCantidad} ventas en todas las bodegas</p>
                </div>

                <div className="sa-kpi sa-kpi--ambar">
                  <div className="sa-kpi-top">
                    <span>Requieren Atención</span>
                    <AlertTriangle className="ic" style={{ width: 18, height: 18, color: '#8a5407' }} />
                  </div>
                  <p className="sa-kpi-val num">{resumen.porVencer + resumen.vencidos + resumen.suspendidos}</p>
                  <p className="t-aux">{resumen.porVencer} por vencer · {resumen.vencidos} vencidas · {resumen.usuariosTotales} usuarios</p>
                </div>
              </section>

              <div className="sa-grid-2">
                {/* Distribución por Plan */}
                <section className="card" style={{ padding: 20 }}>
                  <h2 className="t-sec" style={{ marginBottom: 14 }}>Distribución por Plan</h2>
                  <div className="pila-12">
                    {PLANES_CATALOGO.map((plan) => {
                      const cant = resumen.porPlan[plan.id] ?? 0;
                      const pct = resumen.totalNegocios > 0 ? Math.round((cant / resumen.totalNegocios) * 100) : 0;
                      return (
                        <div key={plan.id} className="pila" style={{ gap: 6 }}>
                          <div className="fila-entre">
                            <span style={{ fontWeight: 600, fontSize: 14 }}>{plan.nombre}</span>
                            <span className="t-aux num">{cant} negocios ({pct}%) · {formatoMXN(plan.precioMensual)}/mes</span>
                          </div>
                          <div className="sa-barra-plan">
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Cuentas con alertas */}
                <section className="card" style={{ padding: 20 }}>
                  <div className="fila-entre" style={{ marginBottom: 12 }}>
                    <h2 className="t-sec">Renovaciones y Alertas</h2>
                    <button type="button" className="enlace" onClick={() => setSeccion('negocios')}>Ver todos</button>
                  </div>
                  {alertasAtencion.length === 0 ? (
                    <p className="t-2">Todas las cuentas están al corriente.</p>
                  ) : (
                    <div className="pila">
                      {alertasAtencion.map((n) => (
                        <div key={n.id} className="fila-entre" style={{ padding: '10px 0', borderBottom: '1px solid var(--gris-1)' }}>
                          <div style={{ minWidth: 0 }}>
                            <p style={{ fontWeight: 600 }}>{n.nombre}</p>
                            <p className="t-aux">Vence: {fechaCorta(n.suscripcionVenceEn)} · {ETIQUETA_PLAN[n.plan]}</p>
                          </div>
                          <div className="fila">
                            <span className={`sa-pill sa-pill--${n.estadoCalculado}`}>{ETIQUETA_ESTADO[n.estadoCalculado]}</span>
                            <button type="button" className="btn btn-q btn-sm" onClick={() => setModalPago(n)}>
                              Cobrar
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Últimos cobros */}
              <section className="card tabla-card">
                <div className="fila-entre" style={{ padding: '16px 20px', borderBottom: '1px solid var(--gris-1)' }}>
                  <h2 className="t-sec">Últimos Cobros de Suscripción</h2>
                  <button type="button" className="enlace" onClick={() => setSeccion('pagos')}>Ver historial completo</button>
                </div>
                <div className="tabla-scroll">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Negocio</th>
                        <th>Plan</th>
                        <th>Meses</th>
                        <th>Método</th>
                        <th>Vigencia hasta</th>
                        <th style={{ textAlign: 'right' }}>Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagos.slice(0, 5).map((p) => (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 600 }}>{p.negocioNombre}</td>
                          <td><span className="sa-plan-tag">{ETIQUETA_PLAN[p.plan]}</span></td>
                          <td className="num">{p.meses}</td>
                          <td style={{ textTransform: 'capitalize' }}>{p.metodo}</td>
                          <td>{fechaCorta(p.periodoHasta)}</td>
                          <td className="num" style={{ textAlign: 'right', fontWeight: 700 }}>{formatoMXN(p.monto)}</td>
                        </tr>
                      ))}
                      {pagos.length === 0 && (
                        <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--texto-2)' }}>Aún no hay cobros de suscripción registrados.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* ===================== VISTA 2: NEGOCIOS Y CUENTAS ===================== */}
          {seccion === 'negocios' && (
            <>
              <div className="sa-filtros">
                <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 360 }}>
                  <Search className="ic" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', width: 18, height: 18, color: 'var(--texto-2)' }} />
                  <input
                    className="inp"
                    style={{ paddingLeft: 38, maxWidth: '100%' }}
                    placeholder="Buscar negocio, dueño o ubicación…"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                </div>
                <select className="inp" style={{ maxWidth: 180 }} value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as 'todos' | EstadoSuscripcionVista)}>
                  <option value="todos">Todos los estados</option>
                  <option value="activa">Activas</option>
                  <option value="prueba">En prueba</option>
                  <option value="por_vencer">Por vencer</option>
                  <option value="vencida">Vencidas</option>
                  <option value="suspendida">Suspendidas</option>
                </select>
                <select className="inp" style={{ maxWidth: 180 }} value={filtroPlan} onChange={(e) => setFiltroPlan(e.target.value as 'todos' | PlanSuscripcion)}>
                  <option value="todos">Todos los planes</option>
                  {PLANES_CATALOGO.map((p) => (
                    <option key={p.id} value={p.id}>{p.nombre}</option>
                  ))}
                </select>
              </div>

              <section className="card tabla-card sa-tabla-escritorio">
                <div className="tabla-scroll">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Negocio / Bodega</th>
                        <th>Dueño</th>
                        <th>Plan y Cuota</th>
                        <th>Estado / Vigencia</th>
                        <th>Usuarios</th>
                        <th>Ventas Mes</th>
                        <th>Módulos</th>
                        <th style={{ textAlign: 'right' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {negociosFiltrados.map((n) => (
                        <tr key={n.id}>
                          <td>
                            <p style={{ fontWeight: 650 }}>{n.nombre}</p>
                            <p className="t-aux">{n.ubicacion || n.telefono || 'Sin ubicación'}</p>
                          </td>
                          <td>
                            <p style={{ fontWeight: 550 }}>{n.duenoNombre || '—'}</p>
                            <p className="t-aux">@{n.duenoUsuario || '—'}</p>
                          </td>
                          <td>
                            <span className="sa-plan-tag">{ETIQUETA_PLAN[n.plan]}</span>
                            <p className="t-aux num" style={{ marginTop: 4 }}>{formatoMXN(n.precioMensual)}/mes</p>
                          </td>
                          <td>
                            <span className={`sa-pill sa-pill--${n.estadoCalculado}`}>{ETIQUETA_ESTADO[n.estadoCalculado]}</span>
                            <p className="t-aux" style={{ marginTop: 4 }}>Hasta {fechaCorta(n.suscripcionVenceEn)}</p>
                          </td>
                          <td className="num">
                            <strong>{n.usuariosActivos}</strong> / {n.limiteUsuarios}
                          </td>
                          <td className="num">
                            <p style={{ fontWeight: 600 }}>{formatoMXN(n.ventasMesTotal)}</p>
                            <p className="t-aux">{n.ventasMesCantidad} ops</p>
                          </td>
                          <td className="num">{n.modulosActivos.length} / {MODULOS_CATALOGO.length}</td>
                          <td>
                            <div className="fila" style={{ justifyContent: 'flex-end' }}>
                              <button type="button" className="btn btn-q btn-sm" title="Registrar pago" onClick={() => setModalPago(n)}>
                                <CreditCard className="ic" style={{ width: 15, height: 15 }} />
                                Cobrar
                              </button>
                              <button type="button" className="btn btn-q btn-sm" title="Administrar plan y módulos" onClick={() => setModalEditar(n)}>
                                <Settings2 className="ic" style={{ width: 15, height: 15 }} />
                                Gestionar
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title={n.estadoSuscripcion === 'suspendida' ? 'Reactivar cuenta' : 'Suspender cuenta'}
                                onClick={() => void alternarSuspension(n)}
                              >
                                {n.estadoSuscripcion === 'suspendida' ? (
                                  <PlayCircle className="ic" style={{ color: 'var(--ok-texto)' }} />
                                ) : (
                                  <PauseCircle className="ic" style={{ color: 'var(--error-texto)' }} />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {negociosFiltrados.length === 0 && (
                        <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--texto-2)', padding: 28 }}>No se encontraron negocios con ese filtro.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="sa-lista-movil" aria-label="Lista de negocios">
                {negociosFiltrados.map((n) => (
                  <article key={n.id} className="sa-card-movil">
                    <div className="fila-entre" style={{ alignItems: 'flex-start' }}>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontWeight: 700, fontSize: 15.5 }}>{n.nombre}</p>
                        <p className="t-aux">{n.duenoNombre || 'Sin dueño'} (@{n.duenoUsuario || '—'})</p>
                      </div>
                      <span className={`sa-pill sa-pill--${n.estadoCalculado}`}>{ETIQUETA_ESTADO[n.estadoCalculado]}</span>
                    </div>

                    <div className="sa-card-movil-meta">
                      <div>
                        <span className="t-aux">Plan</span>
                        <p style={{ fontWeight: 650 }}>{ETIQUETA_PLAN[n.plan]} · {formatoMXN(n.precioMensual)}</p>
                      </div>
                      <div>
                        <span className="t-aux">Vigencia</span>
                        <p style={{ fontWeight: 650 }}>{fechaCorta(n.suscripcionVenceEn)}</p>
                      </div>
                      <div>
                        <span className="t-aux">Ventas mes</span>
                        <p className="num" style={{ fontWeight: 650 }}>{formatoMXN(n.ventasMesTotal)}</p>
                      </div>
                      <div>
                        <span className="t-aux">Usuarios / Módulos</span>
                        <p className="num" style={{ fontWeight: 650 }}>{n.usuariosActivos}/{n.limiteUsuarios} · {n.modulosActivos.length} mód.</p>
                      </div>
                    </div>

                    <div className="sa-card-movil-acciones">
                      <button type="button" className="btn btn-q btn-sm" onClick={() => setModalPago(n)}>
                        <CreditCard className="ic" style={{ width: 15, height: 15 }} />
                        Cobrar
                      </button>
                      <button type="button" className="btn btn-q btn-sm" onClick={() => setModalEditar(n)}>
                        <Settings2 className="ic" style={{ width: 15, height: 15 }} />
                        Gestionar
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title={n.estadoSuscripcion === 'suspendida' ? 'Reactivar cuenta' : 'Suspender cuenta'}
                        onClick={() => void alternarSuspension(n)}
                      >
                        {n.estadoSuscripcion === 'suspendida' ? (
                          <PlayCircle className="ic" style={{ color: 'var(--ok-texto)' }} />
                        ) : (
                          <PauseCircle className="ic" style={{ color: 'var(--error-texto)' }} />
                        )}
                      </button>
                    </div>
                  </article>
                ))}
                {negociosFiltrados.length === 0 && (
                  <p className="t-2" style={{ textAlign: 'center', padding: 20 }}>No se encontraron negocios con ese filtro.</p>
                )}
              </section>
            </>
          )}

          {/* ===================== VISTA 3: SUSCRIPCIONES Y COBROS ===================== */}
          {seccion === 'pagos' && (
            <>
              <div className="fila-entre" style={{ flexWrap: 'wrap', gap: 12 }}>
                <p className="t-2">
                  Cada cobro registrado extiende automáticamente la fecha de vigencia del negocio y reactiva cuentas vencidas o suspendidas.
                </p>
                {negocios.length > 0 && (
                  <button type="button" className="btn btn-p" onClick={() => setModalPago(negocios[0])}>
                    <Plus className="ic" />
                    Registrar pago de suscripción
                  </button>
                )}
              </div>

              <section className="card tabla-card sa-tabla-escritorio">
                <div className="tabla-scroll">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Negocio</th>
                        <th>Plan</th>
                        <th>Periodo</th>
                        <th>Método / Referencia</th>
                        <th>Notas</th>
                        <th style={{ textAlign: 'right' }}>Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagos.map((p) => (
                        <tr key={p.id}>
                          <td>{fechaCorta(p.registradoEn)}</td>
                          <td style={{ fontWeight: 600 }}>{p.negocioNombre}</td>
                          <td><span className="sa-plan-tag">{ETIQUETA_PLAN[p.plan]}</span></td>
                          <td>{p.meses} {p.meses === 1 ? 'mes' : 'meses'} (hasta {fechaCorta(p.periodoHasta)})</td>
                          <td>
                            <span style={{ textTransform: 'capitalize', fontWeight: 550 }}>{p.metodo}</span>
                            {p.referencia && <p className="t-aux">{p.referencia}</p>}
                          </td>
                          <td className="t-aux">{p.notas || '—'}</td>
                          <td className="num" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--ok-texto)' }}>
                            {formatoMXN(p.monto)}
                          </td>
                        </tr>
                      ))}
                      {pagos.length === 0 && (
                        <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--texto-2)', padding: 28 }}>No hay pagos registrados todavía.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="sa-lista-movil" aria-label="Historial de pagos">
                {pagos.map((p) => (
                  <article key={p.id} className="sa-card-movil">
                    <div className="fila-entre">
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontWeight: 700 }}>{p.negocioNombre}</p>
                        <p className="t-aux">{fechaCorta(p.registradoEn)} · {p.metodo}</p>
                      </div>
                      <p className="num" style={{ fontWeight: 750, fontSize: 17, color: 'var(--ok-texto)' }}>{formatoMXN(p.monto)}</p>
                    </div>
                    <div className="fila-entre" style={{ fontSize: 13 }}>
                      <span className="sa-plan-tag">{ETIQUETA_PLAN[p.plan]} · {p.meses}m</span>
                      <span className="t-aux">Hasta {fechaCorta(p.periodoHasta)}</span>
                    </div>
                    {(p.referencia || p.notas) && (
                      <p className="t-aux">{[p.referencia, p.notas].filter(Boolean).join(' · ')}</p>
                    )}
                  </article>
                ))}
                {pagos.length === 0 && (
                  <p className="t-2" style={{ textAlign: 'center', padding: 20 }}>No hay pagos registrados todavía.</p>
                )}
              </section>
            </>
          )}

          {/* ===================== VISTA 4: PLANES Y MÓDULOS ===================== */}
          {seccion === 'planes' && (
            <>
              <div className="sa-planes-grid">
                {PLANES_CATALOGO.map((plan) => (
                  <div key={plan.id} className={`sa-plan-card${plan.id === 'profesional' ? ' destacado' : ''}`}>
                    <div className="fila-entre">
                      <h2 className="t-sec">{plan.nombre}</h2>
                      {plan.id === 'profesional' && <span className="sa-pill sa-pill--activa">Recomendado</span>}
                    </div>
                    <p className="sa-kpi-val num">
                      {formatoMXN(plan.precioMensual)} <span className="t-aux" style={{ fontSize: 14 }}>/ mes</span>
                    </p>
                    <p className="t-aux">{plan.descripcion}</p>
                    <p style={{ fontSize: 13.5, fontWeight: 600 }}>Hasta {plan.limiteUsuarios} usuarios activos</p>
                    <div className="pila" style={{ gap: 6, flex: 1 }}>
                      {MODULOS_CATALOGO.map((m) => {
                        const incluido = plan.modulos.includes(m.id);
                        return (
                          <div key={m.id} className="fila" style={{ fontSize: 13, opacity: incluido ? 1 : 0.4 }}>
                            <Check className="ic" style={{ width: 15, height: 15, color: incluido ? 'var(--color-primario)' : 'var(--texto-3)' }} />
                            <span>{m.nombre}</span>
                          </div>
                        );
                      })}
                    </div>
                    <button type="button" className="btn btn-p btn-ancho" onClick={() => setModalNuevo(plan.id)}>
                      Dar de alta con {plan.nombre}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </main>
      </div>

      {/* ===================== MODAL: NUEVO NEGOCIO ===================== */}
      {modalNuevo && (
        <ModalNuevoNegocio
          planInicial={modalNuevo}
          alCerrar={() => setModalNuevo(null)}
          alGuardar={async (payload) => {
            await crearNegocioPlataforma(token, payload);
            avisar(`Negocio "${payload.nombre}" creado correctamente.`, 'ok');
            setModalNuevo(null);
            await cargarTodo(token);
          }}
        />
      )}

      {/* ===================== MODAL: ADMINISTRAR NEGOCIO ===================== */}
      {modalEditar && (
        <ModalAdministrarNegocio
          negocio={modalEditar}
          alCerrar={() => setModalEditar(null)}
          alGuardar={async (cambios) => {
            await actualizarNegocioPlataforma(token, modalEditar.id, cambios);
            avisar(`Cambios guardados en "${modalEditar.nombre}".`, 'ok');
            setModalEditar(null);
            await cargarTodo(token);
          }}
        />
      )}

      {/* ===================== MODAL: REGISTRAR PAGO ===================== */}
      {modalPago && (
        <ModalRegistrarPago
          negocioInicial={modalPago}
          negocios={negocios}
          alCerrar={() => setModalPago(null)}
          alGuardar={async (negocioId, payload) => {
            await registrarPagoPlataforma(token, negocioId, payload);
            avisar('Pago de suscripción registrado y vigencia extendida.', 'ok');
            setModalPago(null);
            await cargarTodo(token);
          }}
        />
      )}
    </div>
  );
}

/* ==========================================================================
   Subcomponentes de Modales
   ========================================================================== */
function ModalNuevoNegocio({
  planInicial,
  alCerrar,
  alGuardar,
}: {
  planInicial: PlanSuscripcion;
  alCerrar: () => void;
  alGuardar: (datos: Parameters<typeof crearNegocioPlataforma>[1]) => Promise<void>;
}) {
  const defInicial = PLANES_CATALOGO.find((p) => p.id === planInicial) ?? PLANES_CATALOGO[2];
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [plan, setPlan] = useState<PlanSuscripcion>(planInicial);
  const [precioMensual, setPrecioMensual] = useState(String(defInicial.precioMensual));
  const [limiteUsuarios, setLimiteUsuarios] = useState(String(defInicial.limiteUsuarios));
  const [modulosActivos, setModulosActivos] = useState<ModuloPlataforma[]>([...defInicial.modulos]);
  const [duenoNombre, setDuenoNombre] = useState('');
  const [duenoUsuario, setDuenoUsuario] = useState('');
  const [duenoContrasena, setDuenoContrasena] = useState('');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cambiarPlan = (nuevoPlan: PlanSuscripcion) => {
    setPlan(nuevoPlan);
    const def = PLANES_CATALOGO.find((p) => p.id === nuevoPlan) ?? PLANES_CATALOGO[2];
    setPrecioMensual(String(def.precioMensual));
    setLimiteUsuarios(String(def.limiteUsuarios));
    setModulosActivos([...def.modulos]);
  };

  const toggleModulo = (id: ModuloPlataforma) => {
    setModulosActivos((actual) => {
      if (actual.includes(id)) return actual.length > 1 ? actual.filter((m) => m !== id) : actual;
      return [...actual, id];
    });
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !duenoNombre.trim() || !duenoUsuario.trim() || duenoContrasena.length < 8) {
      setError('Completa el nombre del negocio, datos del dueño y una contraseña de al menos 8 caracteres.');
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await alGuardar({
        nombre: nombre.trim(),
        telefono: telefono.trim() || null,
        ubicacion: ubicacion.trim() || null,
        plan,
        estadoSuscripcion: plan === 'prueba' ? 'prueba' : 'activa',
        precioMensual: Number(precioMensual) || 0,
        limiteUsuarios: Math.max(1, Number(limiteUsuarios) || 1),
        modulosActivos,
        notasPlataforma: notas.trim() || null,
        dueno: {
          nombre: duenoNombre.trim(),
          usuario: duenoUsuario.trim(),
          contrasena: duenoContrasena,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el negocio.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="sa-modal-fondo" role="dialog" aria-modal="true" aria-label="Dar de alta nuevo negocio">
      <form className="sa-modal" onSubmit={enviar}>
        <div className="fila-entre">
          <h2 className="t-title" style={{ fontSize: 22 }}>Dar de alta nuevo negocio</h2>
          <button type="button" className="icon-btn" onClick={alCerrar} aria-label="Cerrar"><X className="ic" /></button>
        </div>

        <div className="sa-form-grid">
          <div className="pila">
            <label className="lbl">Nombre de la bodega *</label>
            <input className="inp" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Bodega San Miguel" required />
          </div>
          <div className="pila">
            <label className="lbl">Teléfono</label>
            <input className="inp" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Ej. 222 123 4567" />
          </div>
          <div className="pila" style={{ gridColumn: '1 / -1' }}>
            <label className="lbl">Ubicación / Nave</label>
            <input className="inp" value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} placeholder="Ej. Central de Abasto · Nave B, Local 10" />
          </div>
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--gris-1)' }} />

        <div className="sa-form-grid">
          <div className="pila">
            <label className="lbl">Plan de suscripción</label>
            <select className="inp" value={plan} onChange={(e) => cambiarPlan(e.target.value as PlanSuscripcion)}>
              {PLANES_CATALOGO.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre} ({formatoMXN(p.precioMensual)}/mes)</option>
              ))}
            </select>
          </div>
          <div className="pila">
            <label className="lbl">Cuota mensual (MXN)</label>
            <input className="inp" type="number" min="0" step="10" value={precioMensual} onChange={(e) => setPrecioMensual(e.target.value)} />
          </div>
          <div className="pila">
            <label className="lbl">Límite de usuarios</label>
            <input className="inp" type="number" min="1" max="500" value={limiteUsuarios} onChange={(e) => setLimiteUsuarios(e.target.value)} />
          </div>
          <div className="pila">
            <label className="lbl">Notas internas</label>
            <input className="inp" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ej. Referido por Nave I" />
          </div>
        </div>

        <div className="pila">
          <label className="lbl">Módulos habilitados ({modulosActivos.length})</label>
          <div className="sa-modulos-grid">
            {MODULOS_CATALOGO.map((m) => {
              const on = modulosActivos.includes(m.id);
              return (
                <button key={m.id} type="button" className={`sa-modulo-chip${on ? ' on' : ''}`} onClick={() => toggleModulo(m.id)}>
                  <Check className="ic" style={{ width: 15, height: 15, opacity: on ? 1 : 0.25 }} />
                  <span>{m.nombre}</span>
                </button>
              );
            })}
          </div>
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--gris-1)' }} />

        <p className="lbl">Usuario Dueño Inicial</p>
        <div className="sa-form-grid">
          <div className="pila">
            <label className="lbl">Nombre completo *</label>
            <input className="inp" value={duenoNombre} onChange={(e) => setDuenoNombre(e.target.value)} placeholder="Ej. Carlos Mendoza" required />
          </div>
          <div className="pila">
            <label className="lbl">Usuario de acceso *</label>
            <input className="inp" value={duenoUsuario} onChange={(e) => setDuenoUsuario(e.target.value)} placeholder="Ej. carlos.mendoza" required />
          </div>
          <div className="pila" style={{ gridColumn: '1 / -1' }}>
            <label className="lbl">Contraseña inicial (mín. 8 caracteres) *</label>
            <input className="inp" type="password" value={duenoContrasena} onChange={(e) => setDuenoContrasena(e.target.value)} placeholder="Mínimo 8 caracteres" required />
          </div>
        </div>

        {error && <p style={{ color: 'var(--error-texto)', fontSize: 13.5, fontWeight: 600 }}>{error}</p>}

        <div className="fila" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-q" onClick={alCerrar}>Cancelar</button>
          <button type="submit" className="btn btn-p" disabled={guardando}>
            {guardando ? 'Creando negocio…' : 'Crear negocio y dueño'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ModalAdministrarNegocio({
  negocio,
  alCerrar,
  alGuardar,
}: {
  negocio: NegocioPlataforma;
  alCerrar: () => void;
  alGuardar: (cambios: Parameters<typeof actualizarNegocioPlataforma>[2]) => Promise<void>;
}) {
  const [plan, setPlan] = useState<PlanSuscripcion>(negocio.plan);
  const [estado, setEstado] = useState<EstadoSuscripcionBase>(negocio.estadoSuscripcion);
  const [precioMensual, setPrecioMensual] = useState(String(negocio.precioMensual));
  const [limiteUsuarios, setLimiteUsuarios] = useState(String(negocio.limiteUsuarios));
  const [venceFecha, setVenceFecha] = useState(isoAInputFecha(negocio.suscripcionVenceEn));
  const [modulosActivos, setModulosActivos] = useState<ModuloPlataforma[]>([...negocio.modulosActivos]);
  const [notas, setNotas] = useState(negocio.notasPlataforma ?? '');
  const [guardando, setGuardando] = useState(false);

  const toggleModulo = (id: ModuloPlataforma) => {
    setModulosActivos((actual) => {
      if (actual.includes(id)) return actual.length > 1 ? actual.filter((m) => m !== id) : actual;
      return [...actual, id];
    });
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await alGuardar({
        plan,
        estadoSuscripcion: estado,
        precioMensual: Number(precioMensual) || 0,
        limiteUsuarios: Math.max(1, Number(limiteUsuarios) || 1),
        suscripcionVenceEn: venceFecha ? new Date(`${venceFecha}T23:59:59.000Z`).toISOString() : null,
        modulosActivos,
        notasPlataforma: notas.trim() || null,
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="sa-modal-fondo" role="dialog" aria-modal="true" aria-label={`Administrar ${negocio.nombre}`}>
      <form className="sa-modal" onSubmit={enviar}>
        <div className="fila-entre">
          <div>
            <h2 className="t-title" style={{ fontSize: 22 }}>{negocio.nombre}</h2>
            <p className="t-aux">Dueño: {negocio.duenoNombre || '—'} (@{negocio.duenoUsuario || '—'})</p>
          </div>
          <button type="button" className="icon-btn" onClick={alCerrar} aria-label="Cerrar"><X className="ic" /></button>
        </div>

        <div className="sa-form-grid">
          <div className="pila">
            <label className="lbl">Plan</label>
            <select
              className="inp"
              value={plan}
              onChange={(e) => {
                const p = e.target.value as PlanSuscripcion;
                setPlan(p);
                const def = PLANES_CATALOGO.find((x) => x.id === p);
                if (def) {
                  setPrecioMensual(String(def.precioMensual));
                  setLimiteUsuarios(String(def.limiteUsuarios));
                }
              }}
            >
              {PLANES_CATALOGO.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </div>
          <div className="pila">
            <label className="lbl">Estado de la cuenta</label>
            <select className="inp" value={estado} onChange={(e) => setEstado(e.target.value as EstadoSuscripcionBase)}>
              <option value="activa">Activa</option>
              <option value="prueba">En prueba</option>
              <option value="vencida">Vencida</option>
              <option value="suspendida">Suspendida (bloquea acceso)</option>
            </select>
          </div>
          <div className="pila">
            <label className="lbl">Precio mensual (MXN)</label>
            <input className="inp" type="number" min="0" step="10" value={precioMensual} onChange={(e) => setPrecioMensual(e.target.value)} />
          </div>
          <div className="pila">
            <label className="lbl">Límite de usuarios</label>
            <input className="inp" type="number" min="1" max="500" value={limiteUsuarios} onChange={(e) => setLimiteUsuarios(e.target.value)} />
          </div>
          <div className="pila" style={{ gridColumn: '1 / -1' }}>
            <label className="lbl">Suscripción vigente hasta</label>
            <input className="inp" type="date" value={venceFecha} onChange={(e) => setVenceFecha(e.target.value)} />
          </div>
        </div>

        <div className="pila">
          <label className="lbl">Módulos habilitados para este negocio ({modulosActivos.length})</label>
          <div className="sa-modulos-grid">
            {MODULOS_CATALOGO.map((m) => {
              const on = modulosActivos.includes(m.id);
              return (
                <button key={m.id} type="button" className={`sa-modulo-chip${on ? ' on' : ''}`} onClick={() => toggleModulo(m.id)}>
                  <Check className="ic" style={{ width: 15, height: 15, opacity: on ? 1 : 0.25 }} />
                  <span>{m.nombre}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pila">
          <label className="lbl">Notas internas de plataforma</label>
          <textarea className="inp" rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Acuerdos, recordatorios de cobro, etc." />
        </div>

        <div className="fila" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-q" onClick={alCerrar}>Cancelar</button>
          <button type="submit" className="btn btn-p" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ModalRegistrarPago({
  negocioInicial,
  negocios,
  alCerrar,
  alGuardar,
}: {
  negocioInicial: NegocioPlataforma;
  negocios: NegocioPlataforma[];
  alCerrar: () => void;
  alGuardar: (negocioId: string, payload: Parameters<typeof registrarPagoPlataforma>[2]) => Promise<void>;
}) {
  const [negocioId, setNegocioId] = useState(negocioInicial.id);
  const [plan, setPlan] = useState<PlanSuscripcion>(negocioInicial.plan === 'prueba' ? 'profesional' : negocioInicial.plan);
  const [meses, setMeses] = useState(1);
  const [monto, setMonto] = useState(String(negocioInicial.precioMensual || 990));
  const [metodo, setMetodo] = useState<MetodoPagoSuscripcion>('transferencia');
  const [referencia, setReferencia] = useState('');
  const [notas, setNotas] = useState('');
  const [guardando, setGuardando] = useState(false);

  const recalcularMonto = (p: PlanSuscripcion, m: number) => {
    const def = PLANES_CATALOGO.find((x) => x.id === p);
    if (def) setMonto(String(def.precioMensual * m));
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await alGuardar(negocioId, {
        plan,
        meses,
        monto: Number(monto),
        metodo,
        referencia: referencia.trim() || null,
        notas: notas.trim() || null,
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="sa-modal-fondo" role="dialog" aria-modal="true" aria-label="Registrar pago de suscripción">
      <form className="sa-modal" style={{ maxWidth: 520 }} onSubmit={enviar}>
        <div className="fila-entre">
          <h2 className="t-title" style={{ fontSize: 22 }}>Registrar cobro de suscripción</h2>
          <button type="button" className="icon-btn" onClick={alCerrar} aria-label="Cerrar"><X className="ic" /></button>
        </div>

        <div className="pila-12">
          <div className="pila">
            <label className="lbl">Negocio</label>
            <select className="inp" value={negocioId} onChange={(e) => setNegocioId(e.target.value)}>
              {negocios.map((n) => (
                <option key={n.id} value={n.id}>{n.nombre}</option>
              ))}
            </select>
          </div>

          <div className="sa-form-grid">
            <div className="pila">
              <label className="lbl">Plan contratado</label>
              <select
                className="inp"
                value={plan}
                onChange={(e) => {
                  const p = e.target.value as PlanSuscripcion;
                  setPlan(p);
                  recalcularMonto(p, meses);
                }}
              >
                {PLANES_CATALOGO.filter((p) => p.id !== 'prueba').map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre} ({formatoMXN(p.precioMensual)}/mes)</option>
                ))}
              </select>
            </div>
            <div className="pila">
              <label className="lbl">Meses a cubrir</label>
              <select
                className="inp"
                value={meses}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setMeses(m);
                  recalcularMonto(plan, m);
                }}
              >
                <option value={1}>1 mes</option>
                <option value={3}>3 meses (trimestral)</option>
                <option value={6}>6 meses (semestral)</option>
                <option value={12}>12 meses (anual)</option>
              </select>
            </div>
          </div>

          <div className="sa-form-grid">
            <div className="pila">
              <label className="lbl">Monto recibido (MXN)</label>
              <input className="inp" type="number" min="1" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} required />
            </div>
            <div className="pila">
              <label className="lbl">Método de pago</label>
              <select className="inp" value={metodo} onChange={(e) => setMetodo(e.target.value as MetodoPagoSuscripcion)}>
                <option value="transferencia">Transferencia SPEI</option>
                <option value="efectivo">Efectivo</option>
                <option value="tarjeta">Tarjeta</option>
                <option value="otro">Otro</option>
              </select>
            </div>
          </div>

          <div className="pila">
            <label className="lbl">Referencia / Folio</label>
            <input className="inp" value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Ej. SPEI-994102" />
          </div>

          <div className="pila">
            <label className="lbl">Notas</label>
            <input className="inp" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional" />
          </div>
        </div>

        <div className="fila" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-q" onClick={alCerrar}>Cancelar</button>
          <button type="submit" className="btn btn-p" disabled={guardando}>
            {guardando ? 'Registrando…' : 'Confirmar pago y activar'}
          </button>
        </div>
      </form>
    </div>
  );
}
