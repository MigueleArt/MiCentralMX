import { describe, expect, it } from 'vitest';
import { calcularPrimerosPasos } from '../../pantallas/inicio/logicaPrimerosPasos';

describe('guía de primeros pasos para negocio nuevo', () => {
  it('propone registrar productos primero y proveedores segundo cuando el negocio está vacío', () => {
    const estado = calcularPrimerosPasos(
      { productos: 0, proveedores: 0, cargasOCompras: 0, clientes: 0, ventas: 0 },
      () => true,
    );
    expect(estado.total).toBe(5);
    expect(estado.completados).toBe(0);
    expect(estado.porcentaje).toBe(0);
    expect(estado.siguiente?.id).toBe('producto');
    expect(estado.pasos[1].id).toBe('proveedor');
  });

  it('avanza automáticamente al siguiente paso pendiente conforme se crean datos', () => {
    const estado = calcularPrimerosPasos(
      { productos: 2, proveedores: 0, cargasOCompras: 0, clientes: 0, ventas: 0 },
      () => true,
    );
    expect(estado.completados).toBe(1);
    expect(estado.porcentaje).toBe(20);
    expect(estado.siguiente?.id).toBe('proveedor');
    expect(estado.todoListo).toBe(false);
  });

  it('marca todoListo cuando los 5 pasos se completan y respeta permisos del rol', () => {
    const completo = calcularPrimerosPasos(
      { productos: 1, proveedores: 1, cargasOCompras: 1, clientes: 1, ventas: 1 },
      () => true,
    );
    expect(completo.todoListo).toBe(true);
    expect(completo.siguiente).toBeNull();

    const trabajador = calcularPrimerosPasos(
      { productos: 0, proveedores: 0, cargasOCompras: 0, clientes: 0, ventas: 0 },
      (p) => p === 'ventas.crear' || p === 'clientes.crear',
    );
    expect(trabajador.pasos.map((p) => p.id)).toEqual(['cliente', 'venta']);
    expect(trabajador.siguiente?.id).toBe('cliente');
  });
});
