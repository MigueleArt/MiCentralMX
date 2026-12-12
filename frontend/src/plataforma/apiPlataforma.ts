import {
  PLANES_CATALOGO,
  TODOS_LOS_MODULOS,
  type ActualizarNegocioPlataformaEntrada,
  type CrearNegocioPlataformaEntrada,
  type EstadoSuscripcionBase,
  type EstadoSuscripcionVista,
  type NegocioPlataforma,
  type PagoSuscripcion,
  type PlanSuscripcion,
  type RegistrarPagoSuscripcionEntrada,
  type ResumenPlataforma,
} from '@micentralmx/shared/plataforma';
import { API_BASE, MODO_DEMO } from '../config';

const CLAVE_TOKEN = 'micentralmx:plataforma-token';

export function leerTokenPlataforma(): string {
  try {
    return window.sessionStorage.getItem(CLAVE_TOKEN) ?? '';
  } catch {
    return '';
  }
}

export function guardarTokenPlataforma(token: string) {
  try {
    if (token) window.sessionStorage.setItem(CLAVE_TOKEN, token);
    else window.sessionStorage.removeItem(CLAVE_TOKEN);
  } catch {
    // Sin sessionStorage
  }
}

/* ==========================================================================
   Simulador en memoria para Modo Demostración (sin backend real)
   ========================================================================== */
const dias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

function calcularEstadoDemo(estado: EstadoSuscripcionBase, venceEn: string | null): EstadoSuscripcionVista {
  if (estado === 'suspendida') return 'suspendida';
  if (venceEn) {
    const diff = (new Date(venceEn).getTime() - Date.now()) / 86_400_000;
    if (diff < 0) return 'vencida';
    if (diff <= 7) return 'por_vencer';
  }
  return estado;
}

let demoNegocios: NegocioPlataforma[] = [
  {
    id: 'demo-neg-1',
    nombre: 'Bodega Hernández · Nave I',
    telefono: '55 4120 8891',
    ubicacion: 'Central de Abasto CDMX · Nave I, Local 14',
    plan: 'profesional',
    estadoSuscripcion: 'activa',
    estadoCalculado: 'activa',
    precioMensual: 990,
    suscripcionVenceEn: dias(24),
    limiteUsuarios: 10,
    modulosActivos: [...TODOS_LOS_MODULOS],
    notasPlataforma: 'Cliente fundador. Usa cargas diarias y liquidación a productores.',
    creadoEn: dias(-120),
    duenoNombre: 'Rodolfo Hernández',
    duenoUsuario: 'rodolfo',
    usuariosActivos: 6,
    usuariosTotales: 7,
    ventasMesCantidad: 342,
    ventasMesTotal: 486920,
    ultimoMovimientoEn: dias(0),
  },
  {
    id: 'demo-neg-2',
    nombre: 'Frutas Selectas del Valle',
    telefono: '222 890 3412',
    ubicacion: 'Central de Abasto Puebla · Nave C, Bodega 8',
    plan: 'empresarial',
    estadoSuscripcion: 'activa',
    estadoCalculado: 'por_vencer',
    precioMensual: 1890,
    suscripcionVenceEn: dias(4),
    limiteUsuarios: 30,
    modulosActivos: [...TODOS_LOS_MODULOS],
    notasPlataforma: 'Renovación pendiente por transferencia bancaria esta semana.',
    creadoEn: dias(-210),
    duenoNombre: 'Mariana Morales',
    duenoUsuario: 'mariana',
    usuariosActivos: 14,
    usuariosTotales: 15,
    ventasMesCantidad: 618,
    ventasMesTotal: 1245300,
    ultimoMovimientoEn: dias(0),
  },
  {
    id: 'demo-neg-3',
    nombre: 'Cítricos y Hortalizas San Pedro',
    telefono: '33 1904 5520',
    ubicacion: 'Mercado de Abastos GDL · Calle 4, Local 22',
    plan: 'prueba',
    estadoSuscripcion: 'prueba',
    estadoCalculado: 'prueba',
    precioMensual: 0,
    suscripcionVenceEn: dias(9),
    limiteUsuarios: 3,
    modulosActivos: ['ventas', 'inventario', 'deudas', 'reportes'],
    notasPlataforma: 'En periodo de prueba. Interesado en activar módulo de cargas.',
    creadoEn: dias(-5),
    duenoNombre: 'Pedro Alcántara',
    duenoUsuario: 'pedro',
    usuariosActivos: 2,
    usuariosTotales: 2,
    ventasMesCantidad: 41,
    ventasMesTotal: 68400,
    ultimoMovimientoEn: dias(-1),
  },
  {
    id: 'demo-neg-4',
    nombre: 'Comercializadora El Milagro',
    telefono: '81 2340 9910',
    ubicacion: 'Mercado Estrella MTY · Bodega 31',
    plan: 'basico',
    estadoSuscripcion: 'suspendida',
    estadoCalculado: 'suspendida',
    precioMensual: 590,
    suscripcionVenceEn: dias(-12),
    limiteUsuarios: 4,
    modulosActivos: ['ventas', 'inventario', 'deudas', 'compras', 'reportes'],
    notasPlataforma: 'Suspendida temporalmente por falta de pago del último mes.',
    creadoEn: dias(-95),
    duenoNombre: 'Jorge Ramírez',
    duenoUsuario: 'jorge',
    usuariosActivos: 3,
    usuariosTotales: 4,
    ventasMesCantidad: 0,
    ventasMesTotal: 0,
    ultimoMovimientoEn: dias(-15),
  },
];

let demoPagos: PagoSuscripcion[] = [
  {
    id: 'demo-pago-1',
    negocioId: 'demo-neg-1',
    negocioNombre: 'Bodega Hernández · Nave I',
    monto: 990,
    metodo: 'transferencia',
    plan: 'profesional',
    meses: 1,
    referencia: 'SPEI-883412',
    notas: 'Mensualidad corriente',
    periodoHasta: dias(24),
    registradoEn: dias(-6),
  },
  {
    id: 'demo-pago-2',
    negocioId: 'demo-neg-2',
    negocioNombre: 'Frutas Selectas del Valle',
    monto: 5670,
    metodo: 'transferencia',
    plan: 'empresarial',
    meses: 3,
    referencia: 'SPEI-771029',
    notas: 'Pago trimestral adelantado',
    periodoHasta: dias(4),
    registradoEn: dias(-86),
  },
  {
    id: 'demo-pago-3',
    negocioId: 'demo-neg-1',
    negocioNombre: 'Bodega Hernández · Nave I',
    monto: 990,
    metodo: 'efectivo',
    plan: 'profesional',
    meses: 1,
    referencia: 'REC-0041',
    notas: 'Cobro en nave',
    periodoHasta: dias(-6),
    registradoEn: dias(-36),
  },
];

function calcularResumenDemo(): ResumenPlataforma {
  const porPlan: Record<PlanSuscripcion, number> = { prueba: 0, basico: 0, profesional: 0, empresarial: 0 };
  let activos = 0;
  let enPrueba = 0;
  let porVencer = 0;
  let vencidos = 0;
  let suspendidos = 0;
  let mrrMensual = 0;
  let usuariosTotales = 0;
  let ventasMesGlobalCantidad = 0;
  let ventasMesGlobalTotal = 0;

  for (const n of demoNegocios) {
    n.estadoCalculado = calcularEstadoDemo(n.estadoSuscripcion, n.suscripcionVenceEn);
    porPlan[n.plan] += 1;
    usuariosTotales += n.usuariosTotales;
    ventasMesGlobalCantidad += n.ventasMesCantidad;
    ventasMesGlobalTotal += n.ventasMesTotal;

    if (n.estadoCalculado === 'activa') activos += 1;
    else if (n.estadoCalculado === 'prueba') enPrueba += 1;
    else if (n.estadoCalculado === 'por_vencer') porVencer += 1;
    else if (n.estadoCalculado === 'vencida') vencidos += 1;
    else if (n.estadoCalculado === 'suspendida') suspendidos += 1;

    if (n.estadoCalculado === 'activa' || n.estadoCalculado === 'por_vencer') mrrMensual += n.precioMensual;
  }

  const inicioMes = new Date();
  inicioMes.setDate(1);
  inicioMes.setHours(0, 0, 0, 0);
  const cobradoMes = demoPagos
    .filter((p) => new Date(p.registradoEn) >= inicioMes)
    .reduce((acc, p) => acc + p.monto, 0);

  return {
    totalNegocios: demoNegocios.length,
    activos,
    enPrueba,
    porVencer,
    vencidos,
    suspendidos,
    mrrMensual,
    cobradoMes,
    usuariosTotales,
    ventasMesGlobalCantidad,
    ventasMesGlobalTotal,
    porPlan,
  };
}

/* ==========================================================================
   Cliente HTTP real hacia /api/plataforma/*
   ========================================================================== */
async function pedir<T>(ruta: string, token: string, opciones?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}/plataforma${ruta}`, {
    ...opciones,
    headers: {
      'Content-Type': 'application/json',
      'X-Plataforma-Token': token,
      ...(opciones?.headers ?? {}),
    },
  });
  const cuerpo = (await res.json().catch(() => ({}))) as { mensaje?: string };
  if (!res.ok) {
    throw new Error(cuerpo.mensaje || `Error ${res.status} al comunicarse con la plataforma.`);
  }
  return cuerpo as T;
}

export async function obtenerResumenPlataforma(token: string): Promise<ResumenPlataforma> {
  if (MODO_DEMO) return calcularResumenDemo();
  return pedir<ResumenPlataforma>('/resumen', token);
}

export async function listarNegociosPlataforma(token: string): Promise<NegocioPlataforma[]> {
  if (MODO_DEMO) {
    return demoNegocios.map((n) => ({ ...n, estadoCalculado: calcularEstadoDemo(n.estadoSuscripcion, n.suscripcionVenceEn) }));
  }
  const r = await pedir<{ negocios: NegocioPlataforma[] }>('/negocios', token);
  return r.negocios;
}

export async function crearNegocioPlataforma(token: string, datos: CrearNegocioPlataformaEntrada): Promise<{ negocio_id: string; dueno_id: string }> {
  if (MODO_DEMO) {
    const plan = datos.plan ?? 'profesional';
    const def = PLANES_CATALOGO.find((p) => p.id === plan) ?? PLANES_CATALOGO[2];
    const estado = datos.estadoSuscripcion ?? (plan === 'prueba' ? 'prueba' : 'activa');
    const vence = datos.suscripcionVenceEn ?? (plan === 'prueba' ? dias(14) : dias(30));
    const nuevo: NegocioPlataforma = {
      id: `demo-neg-${Date.now()}`,
      nombre: datos.nombre,
      telefono: datos.telefono ?? null,
      ubicacion: datos.ubicacion ?? null,
      plan,
      estadoSuscripcion: estado,
      estadoCalculado: calcularEstadoDemo(estado, vence),
      precioMensual: datos.precioMensual ?? def.precioMensual,
      suscripcionVenceEn: vence,
      limiteUsuarios: datos.limiteUsuarios ?? def.limiteUsuarios,
      modulosActivos: datos.modulosActivos?.length ? [...datos.modulosActivos] : [...def.modulos],
      notasPlataforma: datos.notasPlataforma ?? null,
      creadoEn: new Date().toISOString(),
      duenoNombre: datos.dueno.nombre,
      duenoUsuario: datos.dueno.usuario.toLowerCase(),
      usuariosActivos: 1,
      usuariosTotales: 1,
      ventasMesCantidad: 0,
      ventasMesTotal: 0,
      ultimoMovimientoEn: null,
    };
    demoNegocios = [nuevo, ...demoNegocios];
    return { negocio_id: nuevo.id, dueno_id: `demo-usr-${Date.now()}` };
  }
  return pedir<{ negocio_id: string; dueno_id: string }>('/negocios', token, {
    method: 'POST',
    body: JSON.stringify(datos),
  });
}

export async function actualizarNegocioPlataforma(
  token: string,
  negocioId: string,
  cambios: ActualizarNegocioPlataformaEntrada,
): Promise<NegocioPlataforma> {
  if (MODO_DEMO) {
    let encontrado: NegocioPlataforma | undefined;
    demoNegocios = demoNegocios.map((n) => {
      if (n.id !== negocioId) return n;
      const actualizado: NegocioPlataforma = {
        ...n,
        ...cambios,
      };
      actualizado.estadoCalculado = calcularEstadoDemo(actualizado.estadoSuscripcion, actualizado.suscripcionVenceEn);
      encontrado = actualizado;
      return actualizado;
    });
    if (!encontrado) throw new Error('Negocio no encontrado.');
    return encontrado;
  }
  const r = await pedir<{ negocio: NegocioPlataforma }>(`/negocios/${negocioId}`, token, {
    method: 'PATCH',
    body: JSON.stringify(cambios),
  });
  return r.negocio;
}

export async function listarPagosPlataforma(token: string, negocioId?: string): Promise<PagoSuscripcion[]> {
  if (MODO_DEMO) {
    return negocioId ? demoPagos.filter((p) => p.negocioId === negocioId) : [...demoPagos];
  }
  const qs = negocioId ? `?negocioId=${encodeURIComponent(negocioId)}` : '';
  const r = await pedir<{ pagos: PagoSuscripcion[] }>(`/pagos${qs}`, token);
  return r.pagos;
}

export async function registrarPagoPlataforma(
  token: string,
  negocioId: string,
  datos: RegistrarPagoSuscripcionEntrada,
): Promise<{ pago_id: string; periodo_hasta: string }> {
  if (MODO_DEMO) {
    const neg = demoNegocios.find((n) => n.id === negocioId);
    if (!neg) throw new Error('Negocio no encontrado.');
    const base = neg.suscripcionVenceEn && new Date(neg.suscripcionVenceEn) > new Date() ? new Date(neg.suscripcionVenceEn) : new Date();
    const hasta = new Date(base.getTime());
    hasta.setMonth(hasta.getMonth() + datos.meses);
    const def = PLANES_CATALOGO.find((p) => p.id === datos.plan) ?? PLANES_CATALOGO[2];
    const pago: PagoSuscripcion = {
      id: `demo-pago-${Date.now()}`,
      negocioId,
      negocioNombre: neg.nombre,
      monto: datos.monto,
      metodo: datos.metodo,
      plan: datos.plan,
      meses: datos.meses,
      referencia: datos.referencia ?? null,
      notas: datos.notas ?? null,
      periodoHasta: hasta.toISOString(),
      registradoEn: new Date().toISOString(),
    };
    demoPagos = [pago, ...demoPagos];
    demoNegocios = demoNegocios.map((n) =>
      n.id !== negocioId
        ? n
        : {
            ...n,
            plan: datos.plan,
            estadoSuscripcion: 'activa',
            estadoCalculado: calcularEstadoDemo('activa', hasta.toISOString()),
            precioMensual: def.precioMensual,
            suscripcionVenceEn: hasta.toISOString(),
            limiteUsuarios: Math.max(n.limiteUsuarios, def.limiteUsuarios),
          },
    );
    return { pago_id: pago.id, periodo_hasta: hasta.toISOString() };
  }
  return pedir<{ pago_id: string; periodo_hasta: string }>(`/negocios/${negocioId}/pagos`, token, {
    method: 'POST',
    body: JSON.stringify(datos),
  });
}
