import type { MovimientoEnvase } from '@micentralmx/shared/entidades';
import { db, type EstadoSync } from '../db/db';
import { cargarOperaciones, sincronizacionDe } from './consultas';

export type MovimientoEnvaseVista = MovimientoEnvase & { sincronizacion: EstadoSync | null };
export type TitularEnvaseTipo = 'cliente' | 'proveedor';

export interface SaldoEnvaseCliente {
  titularTipo: TitularEnvaseTipo;
  titularId: string;
  titularNombre: string;
  clienteId: string | null;
  clienteNombre: string | null;
  proveedorId: string | null;
  proveedorNombre: string | null;
  envase: string;
  saldo: number;
  confirmado: boolean;
  soloRechazados: boolean;
  movimientos: MovimientoEnvaseVista[];
}

const aEntero = (valor: string | number) => Math.round(Number(valor) || 0);

const delta = (m: MovimientoEnvase) => {
  const cant = aEntero(m.cantidad);
  if (m.tipo === 'entrega') return cant;
  if (m.tipo === 'devolucion') return -cant;
  if (m.tipo === 'ajuste') return m.direccion === 'aumenta' ? cant : -cant;
  return 0;
};

/** Calcula saldos físicos por cliente o proveedor/rancho desde el libro de movimientos. */
export async function saldosEnvases(): Promise<SaldoEnvaseCliente[]> {
  const [{ porId, vigentes }, filas, clientes, proveedores] = await Promise.all([
    cargarOperaciones(),
    db.movimientosEnvase.toArray(),
    db.clientes.toArray(),
    db.proveedores.toArray(),
  ]);
  const nombresClientes = new Map(clientes.map((c) => [c.id, c.nombre]));
  const nombresProveedores = new Map(proveedores.map((p) => [p.id, p.nombre]));
  const grupos = new Map<string, MovimientoEnvaseVista[]>();

  for (const fila of filas) {
    const op = fila.operacionId ? porId.get(fila.operacionId) : undefined;
    if (fila.operacionId && (!op || (op.estado !== 'rechazada' && !vigentes.has(fila.operacionId)))) continue;
    const tipoTitular: TitularEnvaseTipo = fila.proveedorId ? 'proveedor' : 'cliente';
    const idTitular = fila.proveedorId ?? fila.clienteId ?? '';
    if (!idTitular) continue;
    const clave = `${tipoTitular}:${idTitular}:${fila.envase.toLocaleLowerCase()}`;
    const vista = { ...fila, sincronizacion: sincronizacionDe(porId, fila.operacionId) };
    grupos.set(clave, [...(grupos.get(clave) ?? []), vista]);
  }

  return [...grupos.values()]
    .map((movimientos) => {
      movimientos.sort((a, b) => a.creadoEnDispositivo.localeCompare(b.creadoEnDispositivo) || (a.tipo === 'saldo_inicial' ? -1 : 1));
      const aplicables = movimientos.filter((m) => m.sincronizacion !== 'rechazada');
      let ultimoSaldo = -1;
      for (let i = 0; i < aplicables.length; i++) if (aplicables[i].tipo === 'saldo_inicial') ultimoSaldo = i;
      const base = ultimoSaldo >= 0 ? aEntero(aplicables[ultimoSaldo].cantidad) : 0;
      const saldo = Math.round(aplicables.slice(ultimoSaldo >= 0 ? ultimoSaldo + 1 : 0).reduce((n, m) => n + delta(m), base));
      const primero = movimientos[0];
      const titularTipo: TitularEnvaseTipo = primero.proveedorId ? 'proveedor' : 'cliente';
      const titularId = (primero.proveedorId ?? primero.clienteId)!;
      const titularNombre =
        titularTipo === 'proveedor'
          ? (nombresProveedores.get(titularId) ?? primero.proveedorNombre ?? 'Proveedor')
          : (nombresClientes.get(titularId) ?? primero.clienteNombre ?? 'Cliente');

      return {
        titularTipo,
        titularId,
        titularNombre,
        clienteId: titularTipo === 'cliente' ? titularId : null,
        clienteNombre: titularTipo === 'cliente' ? titularNombre : null,
        proveedorId: titularTipo === 'proveedor' ? titularId : null,
        proveedorNombre: titularTipo === 'proveedor' ? titularNombre : null,
        envase: primero.envase,
        saldo,
        confirmado: ultimoSaldo >= 0,
        soloRechazados: aplicables.length === 0,
        movimientos: [...movimientos].reverse(),
      };
    })
    .sort((a, b) => b.saldo - a.saldo || a.titularNombre.localeCompare(b.titularNombre, 'es'));
}
