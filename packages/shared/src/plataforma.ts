/**
 * Contrato del módulo Superadmin / Plataforma: gestión multinegocio, suscripciones,
 * planes, módulos habilitados y cobros SaaS.
 */

export type PlanSuscripcion = 'prueba' | 'basico' | 'profesional' | 'empresarial';

export type EstadoSuscripcionBase = 'prueba' | 'activa' | 'suspendida' | 'vencida';

export type EstadoSuscripcionVista = EstadoSuscripcionBase | 'por_vencer';

export type MetodoPagoSuscripcion = 'transferencia' | 'efectivo' | 'tarjeta' | 'otro';

export type ModuloPlataforma =
  | 'ventas'
  | 'inventario'
  | 'deudas'
  | 'cargas'
  | 'liquidaciones'
  | 'compras'
  | 'envases'
  | 'reportes';

export const TODOS_LOS_MODULOS: ModuloPlataforma[] = [
  'ventas',
  'inventario',
  'deudas',
  'cargas',
  'liquidaciones',
  'compras',
  'envases',
  'reportes',
];

export interface DefinicionModulo {
  id: ModuloPlataforma;
  nombre: string;
  descripcion: string;
}

export const MODULOS_CATALOGO: DefinicionModulo[] = [
  { id: 'ventas', nombre: 'Ventas y Punto de Venta', descripcion: 'Contado, crédito, folios offline y tickets.' },
  { id: 'inventario', nombre: 'Inventario y Mermas', descripcion: 'Existencias por clasificación, ajustes y precios del día.' },
  { id: 'deudas', nombre: 'Cobranza y Cartera', descripcion: 'Abonos parciales, FIFO y alertas de deudas vencidas.' },
  { id: 'cargas', nombre: 'Cargas del Día', descripcion: 'Recepción por viaje/productor y asignación de ventas.' },
  { id: 'liquidaciones', nombre: 'Liquidación a Productores', descripcion: 'Cortes de comisión, deducciones y estado de cuenta.' },
  { id: 'compras', nombre: 'Compras y Proveedores', descripcion: 'Órdenes de compra, ranchos y costos.' },
  { id: 'envases', nombre: 'Cajas por Recuperar', descripcion: 'Control de envases/taras prestadas a clientes.' },
  { id: 'reportes', nombre: 'Reportes y Exportación', descripcion: 'Corte diario, rentabilidad y exportación Excel.' },
];

export interface DefinicionPlan {
  id: PlanSuscripcion;
  nombre: string;
  precioMensual: number;
  limiteUsuarios: number;
  descripcion: string;
  modulos: ModuloPlataforma[];
}

export const PLANES_CATALOGO: DefinicionPlan[] = [
  {
    id: 'prueba',
    nombre: 'Prueba 14 días',
    precioMensual: 0,
    limiteUsuarios: 3,
    descripcion: 'Evaluación inicial para bodegas nuevas en la central.',
    modulos: ['ventas', 'inventario', 'deudas', 'reportes'],
  },
  {
    id: 'basico',
    nombre: 'Básico',
    precioMensual: 590,
    limiteUsuarios: 4,
    descripcion: 'Operación esencial de mostrador, inventario y cobranza.',
    modulos: ['ventas', 'inventario', 'deudas', 'compras', 'reportes'],
  },
  {
    id: 'profesional',
    nombre: 'Profesional',
    precioMensual: 990,
    limiteUsuarios: 10,
    descripcion: 'Bodega completa con cargas del día, liquidaciones y cajas.',
    modulos: [...TODOS_LOS_MODULOS],
  },
  {
    id: 'empresarial',
    nombre: 'Empresarial',
    precioMensual: 1890,
    limiteUsuarios: 30,
    descripcion: 'Alto volumen, múltiples operadores y soporte prioritario.',
    modulos: [...TODOS_LOS_MODULOS],
  },
];

export interface NegocioPlataforma {
  id: string;
  nombre: string;
  telefono: string | null;
  ubicacion: string | null;
  plan: PlanSuscripcion;
  estadoSuscripcion: EstadoSuscripcionBase;
  estadoCalculado: EstadoSuscripcionVista;
  precioMensual: number;
  suscripcionVenceEn: string | null;
  limiteUsuarios: number;
  modulosActivos: ModuloPlataforma[];
  notasPlataforma: string | null;
  creadoEn: string;
  duenoNombre: string | null;
  duenoUsuario: string | null;
  usuariosActivos: number;
  usuariosTotales: number;
  ventasMesCantidad: number;
  ventasMesTotal: number;
  ultimoMovimientoEn: string | null;
}

export interface PagoSuscripcion {
  id: string;
  negocioId: string;
  negocioNombre: string;
  monto: number;
  metodo: MetodoPagoSuscripcion;
  plan: PlanSuscripcion;
  meses: number;
  referencia: string | null;
  notas: string | null;
  periodoHasta: string;
  registradoEn: string;
}

export interface ResumenPlataforma {
  totalNegocios: number;
  activos: number;
  enPrueba: number;
  porVencer: number;
  vencidos: number;
  suspendidos: number;
  mrrMensual: number;
  cobradoMes: number;
  usuariosTotales: number;
  ventasMesGlobalCantidad: number;
  ventasMesGlobalTotal: number;
  porPlan: Record<PlanSuscripcion, number>;
}

export interface CrearNegocioPlataformaEntrada {
  nombre: string;
  telefono?: string | null;
  ubicacion?: string | null;
  plan?: PlanSuscripcion;
  estadoSuscripcion?: EstadoSuscripcionBase;
  precioMensual?: number;
  suscripcionVenceEn?: string | null;
  limiteUsuarios?: number;
  modulosActivos?: ModuloPlataforma[];
  notasPlataforma?: string | null;
  dueno: {
    nombre: string;
    usuario: string;
    contrasena: string;
  };
}

export interface ActualizarNegocioPlataformaEntrada {
  nombre?: string;
  telefono?: string | null;
  ubicacion?: string | null;
  plan?: PlanSuscripcion;
  estadoSuscripcion?: EstadoSuscripcionBase;
  precioMensual?: number;
  suscripcionVenceEn?: string | null;
  limiteUsuarios?: number;
  modulosActivos?: ModuloPlataforma[];
  notasPlataforma?: string | null;
}

export interface RegistrarPagoSuscripcionEntrada {
  monto: number;
  metodo: MetodoPagoSuscripcion;
  plan: PlanSuscripcion;
  meses: number;
  referencia?: string | null;
  notas?: string | null;
}
