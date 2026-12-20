import type { Permiso } from '@micentralmx/shared/permisos';

export interface ConteosInicioNegocio {
  productos: number;
  proveedores: number;
  cargasOCompras: number;
  clientes: number;
  ventas: number;
}

export interface PasoInicio {
  id: 'producto' | 'proveedor' | 'carga' | 'cliente' | 'venta';
  numero: number;
  titulo: string;
  descripcion: string;
  accion: string;
  ruta: string;
  permiso: Permiso;
  completado: boolean;
  /** Requiere al menos un producto para operar cómodamente (guía visual, no bloquea). */
  requiereProducto?: boolean;
}

export interface EstadoPrimerosPasos {
  pasos: PasoInicio[];
  completados: number;
  total: number;
  porcentaje: number;
  siguiente: PasoInicio | null;
  todoListo: boolean;
}

export function calcularPrimerosPasos(
  conteos: ConteosInicioNegocio,
  puede: (permiso: Permiso) => boolean,
): EstadoPrimerosPasos {
  const todos: PasoInicio[] = [
    {
      id: 'producto',
      numero: 1,
      titulo: 'Registra tus productos',
      descripcion: 'Define tus frutas o verduras, clasificaciones (Primera, Segunda…) y precios del día.',
      accion: 'Agregar producto',
      ruta: '/inventario/nuevo',
      permiso: 'catalogo.editar',
      completado: conteos.productos > 0,
    },
    {
      id: 'proveedor',
      numero: 2,
      titulo: 'Agrega tus ranchos o proveedores',
      descripcion: 'Registra de quién recibes mercancía para llevar cargas, compras y liquidaciones.',
      accion: 'Agregar proveedor',
      ruta: '/proveedores/nuevo',
      permiso: 'proveedores.gestionar',
      completado: conteos.proveedores > 0,
    },
    {
      id: 'carga',
      numero: 3,
      titulo: 'Registra tu primera carga del día',
      descripcion: 'Ingresa los bultos o cajas que llegaron hoy a tu bodega para tener existencias.',
      accion: 'Registrar carga',
      ruta: '/carga/registro',
      permiso: 'cargas.registrar',
      completado: conteos.cargasOCompras > 0,
      requiereProducto: true,
    },
    {
      id: 'cliente',
      numero: 4,
      titulo: 'Registra tus clientes frecuentes',
      descripcion: 'Útil para ventas a crédito, cobranza y control de cajas por recuperar.',
      accion: 'Agregar cliente',
      ruta: '/clientes/nuevo',
      permiso: 'clientes.crear',
      completado: conteos.clientes > 0,
    },
    {
      id: 'venta',
      numero: 5,
      titulo: 'Haz tu primera venta',
      descripcion: 'Cobra de contado o crédito; la app descuenta inventario incluso sin Internet.',
      accion: 'Nueva venta',
      ruta: '/ventas/nueva',
      permiso: 'ventas.crear',
      completado: conteos.ventas > 0,
      requiereProducto: true,
    },
  ];

  const visibles = todos.filter((p) => puede(p.permiso)).map((p, idx) => ({ ...p, numero: idx + 1 }));
  const completados = visibles.filter((p) => p.completado).length;
  const total = visibles.length;
  const porcentaje = total > 0 ? Math.round((completados / total) * 100) : 100;
  const siguiente = visibles.find((p) => !p.completado) ?? null;

  return {
    pasos: visibles,
    completados,
    total,
    porcentaje,
    siguiente,
    todoListo: total > 0 && completados === total,
  };
}

const claveOculta = (negocioId: string) => `micentralmx:guia-inicial-oculta:${negocioId}`;

export function estaGuiaOculta(negocioId: string): boolean {
  try {
    return window.localStorage?.getItem(claveOculta(negocioId)) === '1';
  } catch {
    return false;
  }
}

export function ocultarGuia(negocioId: string) {
  try {
    window.localStorage?.setItem(claveOculta(negocioId), '1');
  } catch {
    // Sin localStorage
  }
}
