/**
 * Panel de plataforma (superadministrador, decisiones técnicas §4.1): pool separado con
 * mc_plataforma y rutas /api/plataforma protegidas por PLATAFORMA_TOKEN. No participa en ventas.
 */
import { ROLES_BASE, type RolBase } from '@micentralmx/shared/permisos';
import {
  PLANES_CATALOGO,
  TODOS_LOS_MODULOS,
  type EstadoSuscripcionBase,
  type EstadoSuscripcionVista,
  type MetodoPagoSuscripcion,
  type ModuloPlataforma,
  type NegocioPlataforma,
  type PagoSuscripcion,
  type PlanSuscripcion,
  type ResumenPlataforma,
} from '@micentralmx/shared/plataforma';
import { desc, eq, sql } from 'drizzle-orm';
import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { v7 as uuid } from 'uuid';
import { z } from 'zod';
import { hashContrasena } from '../auth/tokens';
import { config } from '../config';
import { dbPlataforma, type Db } from '../db/pool';
import { negocios, pagosSuscripcion, roles, unidades, usuarios } from '../db/esquema';
import { ErrorHttp, conflicto, esUnicidad, noEncontrado } from '../http/errores';
import { asincrona } from '../http/ruta';

export const UNIDADES_INICIALES: Array<[string, string, boolean, string | null]> = [
  ['caja', 'cajas', false, null],
  ['kg', 'kg', true, '1'],
  ['pieza', 'piezas', false, null],
  ['costal', 'costales', false, null],
  ['arpilla', 'arpillas', false, null],
  ['tara', 'taras', true, '15'],
  ['libra', 'libras', true, null],
];

const PLANES_VALIDOS = ['prueba', 'basico', 'profesional', 'empresarial'] as const;
const ESTADOS_VALIDOS = ['prueba', 'activa', 'suspendida', 'vencida'] as const;
const METODOS_VALIDOS = ['transferencia', 'efectivo', 'tarjeta', 'otro'] as const;
const MODULOS_VALIDOS = ['ventas', 'inventario', 'deudas', 'cargas', 'liquidaciones', 'compras', 'envases', 'reportes'] as const;

export interface DatosNegocioNuevo {
  nombre: string;
  telefono?: string | null;
  ubicacion: string | null;
  plan?: PlanSuscripcion;
  estadoSuscripcion?: EstadoSuscripcionBase;
  precioMensual?: number;
  suscripcionVenceEn?: string | null;
  limiteUsuarios?: number;
  modulosActivos?: ModuloPlataforma[];
  notasPlataforma?: string | null;
  dueno: { nombre: string; usuario: string; contrasena: string };
}

function planPorDefecto(plan: PlanSuscripcion) {
  return PLANES_CATALOGO.find((p) => p.id === plan) ?? PLANES_CATALOGO[2];
}

function sumarMeses(base: Date, meses: number): Date {
  const siguiente = new Date(base.getTime());
  siguiente.setMonth(siguiente.getMonth() + meses);
  return siguiente;
}

function calcularEstadoVista(estado: EstadoSuscripcionBase, venceEn: Date | null): EstadoSuscripcionVista {
  if (estado === 'suspendida') return 'suspendida';
  if (venceEn) {
    const ahora = Date.now();
    const diffDias = (venceEn.getTime() - ahora) / 86_400_000;
    if (diffDias < 0) return 'vencida';
    if (diffDias <= 7) return 'por_vencer';
  }
  return estado;
}

/** Crea el negocio con sus roles base, unidades precargadas, suscripción y el usuario Dueño. */
export async function crearNegocio(db: Db, d: DatosNegocioNuevo) {
  const negocioId = uuid();
  const hash = await hashContrasena(d.dueno.contrasena);
  const plan = d.plan ?? 'profesional';
  const def = planPorDefecto(plan);
  const estadoSuscripcion: EstadoSuscripcionBase = d.estadoSuscripcion ?? (plan === 'prueba' ? 'prueba' : 'activa');
  const precioMensual = d.precioMensual ?? def.precioMensual;
  const limiteUsuarios = d.limiteUsuarios ?? def.limiteUsuarios;
  const modulosActivos = d.modulosActivos && d.modulosActivos.length > 0 ? d.modulosActivos : [...def.modulos];
  const suscripcionVenceEn = d.suscripcionVenceEn
    ? new Date(d.suscripcionVenceEn)
    : plan === 'prueba'
      ? new Date(Date.now() + 14 * 86_400_000)
      : sumarMeses(new Date(), 1);

  return db.transaction(async (tx) => {
    await tx.insert(negocios).values({
      id: negocioId,
      nombre: d.nombre,
      telefono: d.telefono ?? null,
      ubicacion: d.ubicacion,
      ventanaOfflineHoras: 24,
      plazoCreditoDias: 7,
      plan,
      estadoSuscripcion,
      precioMensual: precioMensual.toFixed(2),
      suscripcionVenceEn,
      limiteUsuarios,
      modulosActivos,
      notasPlataforma: d.notasPlataforma ?? null,
    });
    const ids = {} as Record<RolBase, string>;
    for (const base of Object.keys(ROLES_BASE) as RolBase[]) {
      ids[base] = uuid();
      await tx.insert(roles).values({
        id: ids[base],
        negocioId,
        nombre: ROLES_BASE[base].nombre,
        base,
        permisos: [...ROLES_BASE[base].permisos],
        editable: base !== 'dueno',
      });
    }
    await tx
      .insert(unidades)
      .values(
        UNIDADES_INICIALES.map(([nombre, plural, permiteDecimales, kilogramosPorUnidad]) => ({
          id: uuid(),
          negocioId,
          nombre,
          plural,
          permiteDecimales,
          kilogramosPorUnidad,
        })),
      );
    const duenoId = uuid();
    await tx.insert(usuarios).values({
      id: duenoId,
      negocioId,
      nombre: d.dueno.nombre,
      usuario: d.dueno.usuario.toLowerCase(),
      contrasenaHash: hash,
      rolId: ids.dueno,
      activo: true,
    });
    return { negocioId, duenoId, roles: ids };
  });
}

function exigirTokenPlataforma(valor: string | undefined) {
  const esperado = config.plataformaToken;
  const ok = !!esperado && !!valor && valor.length === esperado.length && timingSafeEqual(Buffer.from(valor), Buffer.from(esperado));
  if (!ok) throw new ErrorHttp(401, 'Token de plataforma inválido.', 'sin_permiso');
}

type FilaNegocioMetricas = {
  id: string;
  nombre: string;
  telefono: string | null;
  ubicacion: string | null;
  plan: PlanSuscripcion;
  estado_suscripcion: EstadoSuscripcionBase;
  precio_mensual: string;
  suscripcion_vence_en: Date | null;
  limite_usuarios: number;
  modulos_activos: string[] | null;
  notas_plataforma: string | null;
  creado_en: Date;
  dueno_nombre: string | null;
  dueno_usuario: string | null;
  usuarios_activos: number;
  usuarios_totales: number;
  ventas_mes_cantidad: number;
  ventas_mes_total: string;
  ultimo_movimiento_en: Date | null;
}

async function listarNegociosConMetricas(db: Db): Promise<NegocioPlataforma[]> {
  const { rows } = await db.execute<FilaNegocioMetricas>(sql`
    select
      n.id,
      n.nombre,
      n.telefono,
      n.ubicacion,
      n.plan,
      n.estado_suscripcion,
      n.precio_mensual,
      n.suscripcion_vence_en,
      n.limite_usuarios,
      n.modulos_activos,
      n.notas_plataforma,
      n.creado_en,
      du.nombre as dueno_nombre,
      du.usuario as dueno_usuario,
      coalesce(us.activos, 0)::int as usuarios_activos,
      coalesce(us.totales, 0)::int as usuarios_totales,
      coalesce(vt.cantidad, 0)::int as ventas_mes_cantidad,
      coalesce(vt.total, 0)::text as ventas_mes_total,
      vt.ultimo_movimiento as ultimo_movimiento_en
    from negocios n
    left join lateral (
      select u.nombre, u.usuario
      from usuarios u
      join roles r on r.id = u.rol_id
      where u.negocio_id = n.id and r.base = 'dueno'
      order by u.creado_en asc
      limit 1
    ) du on true
    left join lateral (
      select
        count(*) filter (where activo) as activos,
        count(*) as totales
      from usuarios u
      where u.negocio_id = n.id
    ) us on true
    left join lateral (
      select
        count(*) filter (where estado <> 'cancelada' and creado_en >= date_trunc('month', now())) as cantidad,
        coalesce(sum(total) filter (where estado <> 'cancelada' and creado_en >= date_trunc('month', now())), 0) as total,
        max(creado_en) as ultimo_movimiento
      from ventas v
      where v.negocio_id = n.id
    ) vt on true
    order by n.creado_en desc
  `);

  return rows.map((r) => {
    const vence = r.suscripcion_vence_en ? new Date(r.suscripcion_vence_en) : null;
    const modulos = (r.modulos_activos ?? TODOS_LOS_MODULOS).filter((m): m is ModuloPlataforma =>
      (TODOS_LOS_MODULOS as string[]).includes(m),
    );
    return {
      id: r.id,
      nombre: r.nombre,
      telefono: r.telefono,
      ubicacion: r.ubicacion,
      plan: r.plan,
      estadoSuscripcion: r.estado_suscripcion,
      estadoCalculado: calcularEstadoVista(r.estado_suscripcion, vence),
      precioMensual: Number(r.precio_mensual),
      suscripcionVenceEn: vence ? vence.toISOString() : null,
      limiteUsuarios: r.limite_usuarios,
      modulosActivos: modulos,
      notasPlataforma: r.notas_plataforma,
      creadoEn: new Date(r.creado_en).toISOString(),
      duenoNombre: r.dueno_nombre,
      duenoUsuario: r.dueno_usuario,
      usuariosActivos: Number(r.usuarios_activos),
      usuariosTotales: Number(r.usuarios_totales),
      ventasMesCantidad: Number(r.ventas_mes_cantidad),
      ventasMesTotal: Number(r.ventas_mes_total),
      ultimoMovimientoEn: r.ultimo_movimiento_en ? new Date(r.ultimo_movimiento_en).toISOString() : null,
    };
  });
}

export const rutasPlataforma = Router();

rutasPlataforma.use((req, _res, next) => {
  try {
    exigirTokenPlataforma(req.header('x-plataforma-token'));
    next();
  } catch (err) {
    next(err);
  }
});

rutasPlataforma.get(
  '/resumen',
  asincrona(async (): Promise<ResumenPlataforma> => {
    const db = dbPlataforma();
    const lista = await listarNegociosConMetricas(db);
    const { rows } = await db.execute<{ cobrado_mes: string }>(sql`
      select coalesce(sum(monto), 0)::text as cobrado_mes
      from pagos_suscripcion
      where registrado_en >= date_trunc('month', now())
    `);

    const porPlan: Record<PlanSuscripcion, number> = {
      prueba: 0,
      basico: 0,
      profesional: 0,
      empresarial: 0,
    };

    let activos = 0;
    let enPrueba = 0;
    let porVencer = 0;
    let vencidos = 0;
    let suspendidos = 0;
    let mrrMensual = 0;
    let usuariosTotales = 0;
    let ventasMesGlobalCantidad = 0;
    let ventasMesGlobalTotal = 0;

    for (const n of lista) {
      porPlan[n.plan] = (porPlan[n.plan] ?? 0) + 1;
      usuariosTotales += n.usuariosTotales;
      ventasMesGlobalCantidad += n.ventasMesCantidad;
      ventasMesGlobalTotal += n.ventasMesTotal;

      if (n.estadoCalculado === 'activa') activos += 1;
      else if (n.estadoCalculado === 'prueba') enPrueba += 1;
      else if (n.estadoCalculado === 'por_vencer') porVencer += 1;
      else if (n.estadoCalculado === 'vencida') vencidos += 1;
      else if (n.estadoCalculado === 'suspendida') suspendidos += 1;

      if (n.estadoCalculado === 'activa' || n.estadoCalculado === 'por_vencer') {
        mrrMensual += n.precioMensual;
      }
    }

    return {
      totalNegocios: lista.length,
      activos,
      enPrueba,
      porVencer,
      vencidos,
      suspendidos,
      mrrMensual: Number(mrrMensual.toFixed(2)),
      cobradoMes: Number(rows[0]?.cobrado_mes ?? 0),
      usuariosTotales,
      ventasMesGlobalCantidad,
      ventasMesGlobalTotal: Number(ventasMesGlobalTotal.toFixed(2)),
      porPlan,
    };
  }),
);

rutasPlataforma.get(
  '/negocios',
  asincrona(async () => {
    const negociosLista = await listarNegociosConMetricas(dbPlataforma());
    return { negocios: negociosLista };
  }),
);

rutasPlataforma.post(
  '/negocios',
  asincrona(async (req) => {
    const d = z
      .object({
        nombre: z.string().trim().min(1).max(120),
        telefono: z.string().trim().max(30).nullable().optional().default(null),
        ubicacion: z.string().trim().max(200).nullable().optional().default(null),
        plan: z.enum(PLANES_VALIDOS).optional(),
        estadoSuscripcion: z.enum(ESTADOS_VALIDOS).optional(),
        precioMensual: z.number().min(0).max(999_999).optional(),
        suscripcionVenceEn: z.string().datetime().nullable().optional(),
        limiteUsuarios: z.number().int().min(1).max(500).optional(),
        modulosActivos: z.array(z.enum(MODULOS_VALIDOS)).min(1).optional(),
        notasPlataforma: z.string().trim().max(1000).nullable().optional(),
        dueno: z.object({
          nombre: z.string().trim().min(2).max(120),
          usuario: z.string().trim().min(3).max(80),
          contrasena: z.string().min(8).max(200),
        }),
      })
      .parse(req.body);
    try {
      const r = await crearNegocio(dbPlataforma(), d);
      return { negocio_id: r.negocioId, dueno_id: r.duenoId };
    } catch (e) {
      if (esUnicidad(e)) throw conflicto('Ese usuario ya está registrado en MiCentralMX.');
      throw e;
    }
  }),
);

rutasPlataforma.patch(
  '/negocios/:id',
  asincrona(async (req) => {
    const id = z.string().uuid().parse(req.params.id);
    const d = z
      .object({
        nombre: z.string().trim().min(1).max(120).optional(),
        telefono: z.string().trim().max(30).nullable().optional(),
        ubicacion: z.string().trim().max(200).nullable().optional(),
        plan: z.enum(PLANES_VALIDOS).optional(),
        estadoSuscripcion: z.enum(ESTADOS_VALIDOS).optional(),
        precioMensual: z.number().min(0).max(999_999).optional(),
        suscripcionVenceEn: z.string().datetime().nullable().optional(),
        limiteUsuarios: z.number().int().min(1).max(500).optional(),
        modulosActivos: z.array(z.enum(MODULOS_VALIDOS)).min(1).optional(),
        notasPlataforma: z.string().trim().max(1000).nullable().optional(),
      })
      .parse(req.body);

    const db = dbPlataforma();
    const [actual] = await db.select().from(negocios).where(eq(negocios.id, id));
    if (!actual) throw noEncontrado('Negocio no encontrado.');

    const valores: Partial<typeof negocios.$inferInsert> = {};
    if (d.nombre !== undefined) valores.nombre = d.nombre;
    if (d.telefono !== undefined) valores.telefono = d.telefono;
    if (d.ubicacion !== undefined) valores.ubicacion = d.ubicacion;
    if (d.plan !== undefined) valores.plan = d.plan;
    if (d.estadoSuscripcion !== undefined) valores.estadoSuscripcion = d.estadoSuscripcion;
    if (d.precioMensual !== undefined) valores.precioMensual = d.precioMensual.toFixed(2);
    if (d.suscripcionVenceEn !== undefined) {
      valores.suscripcionVenceEn = d.suscripcionVenceEn ? new Date(d.suscripcionVenceEn) : null;
    }
    if (d.limiteUsuarios !== undefined) valores.limiteUsuarios = d.limiteUsuarios;
    if (d.modulosActivos !== undefined) valores.modulosActivos = d.modulosActivos;
    if (d.notasPlataforma !== undefined) valores.notasPlataforma = d.notasPlataforma;

    if (Object.keys(valores).length > 0) {
      await db.update(negocios).set(valores).where(eq(negocios.id, id));
    }

    const todos = await listarNegociosConMetricas(db);
    const actualizado = todos.find((n) => n.id === id);
    return { negocio: actualizado };
  }),
);

rutasPlataforma.get(
  '/pagos',
  asincrona(async (req) => {
    const negocioId = typeof req.query.negocioId === 'string' && req.query.negocioId ? z.string().uuid().parse(req.query.negocioId) : null;
    const db = dbPlataforma();
    const filas = await db
      .select({
        id: pagosSuscripcion.id,
        negocioId: pagosSuscripcion.negocioId,
        negocioNombre: negocios.nombre,
        monto: pagosSuscripcion.monto,
        metodo: pagosSuscripcion.metodo,
        plan: pagosSuscripcion.plan,
        meses: pagosSuscripcion.meses,
        referencia: pagosSuscripcion.referencia,
        notas: pagosSuscripcion.notas,
        periodoHasta: pagosSuscripcion.periodoHasta,
        registradoEn: pagosSuscripcion.registradoEn,
      })
      .from(pagosSuscripcion)
      .innerJoin(negocios, eq(negocios.id, pagosSuscripcion.negocioId))
      .where(negocioId ? eq(pagosSuscripcion.negocioId, negocioId) : undefined)
      .orderBy(desc(pagosSuscripcion.registradoEn))
      .limit(200);

    const pagos: PagoSuscripcion[] = filas.map((f) => ({
      id: f.id,
      negocioId: f.negocioId,
      negocioNombre: f.negocioNombre,
      monto: Number(f.monto),
      metodo: f.metodo as MetodoPagoSuscripcion,
      plan: f.plan as PlanSuscripcion,
      meses: f.meses,
      referencia: f.referencia,
      notas: f.notas,
      periodoHasta: f.periodoHasta.toISOString(),
      registradoEn: f.registradoEn.toISOString(),
    }));
    return { pagos };
  }),
);

rutasPlataforma.post(
  '/negocios/:id/pagos',
  asincrona(async (req) => {
    const id = z.string().uuid().parse(req.params.id);
    const d = z
      .object({
        monto: z.number().positive().max(9_999_999),
        metodo: z.enum(METODOS_VALIDOS),
        plan: z.enum(PLANES_VALIDOS),
        meses: z.number().int().min(1).max(36).default(1),
        referencia: z.string().trim().max(120).nullable().optional().default(null),
        notas: z.string().trim().max(500).nullable().optional().default(null),
      })
      .parse(req.body);

    const db = dbPlataforma();
    const [actual] = await db.select().from(negocios).where(eq(negocios.id, id));
    if (!actual) throw noEncontrado('Negocio no encontrado.');

    const ahora = new Date();
    const baseFecha = actual.suscripcionVenceEn && actual.suscripcionVenceEn > ahora ? actual.suscripcionVenceEn : ahora;
    const periodoHasta = sumarMeses(baseFecha, d.meses);
    const defPlan = planPorDefecto(d.plan);
    const pagoId = uuid();

    await db.transaction(async (tx) => {
      await tx.insert(pagosSuscripcion).values({
        id: pagoId,
        negocioId: id,
        monto: d.monto.toFixed(2),
        metodo: d.metodo,
        plan: d.plan,
        meses: d.meses,
        referencia: d.referencia ?? null,
        notas: d.notas ?? null,
        periodoHasta,
      });

      await tx
        .update(negocios)
        .set({
          plan: d.plan,
          estadoSuscripcion: 'activa',
          suscripcionVenceEn: periodoHasta,
          precioMensual: defPlan.precioMensual.toFixed(2),
          limiteUsuarios: Math.max(actual.limiteUsuarios, defPlan.limiteUsuarios),
        })
        .where(eq(negocios.id, id));
    });

    return {
      pago_id: pagoId,
      periodo_hasta: periodoHasta.toISOString(),
    };
  }),
);
