-- Módulo Superadmin / Plataforma: suscripciones, planes, módulos por negocio y cobros SaaS.

alter table negocios
  add column if not exists plan text not null default 'profesional'
    check (plan in ('prueba', 'basico', 'profesional', 'empresarial')),
  add column if not exists estado_suscripcion text not null default 'activa'
    check (estado_suscripcion in ('prueba', 'activa', 'suspendida', 'vencida')),
  add column if not exists precio_mensual numeric(12, 2) not null default 990.00
    check (precio_mensual >= 0),
  add column if not exists suscripcion_vence_en timestamptz,
  add column if not exists limite_usuarios integer not null default 10
    check (limite_usuarios >= 1),
  add column if not exists modulos_activos text[] not null
    default array['ventas', 'inventario', 'deudas', 'cargas', 'liquidaciones', 'compras', 'envases', 'reportes'],
  add column if not exists notas_plataforma text;

create table if not exists pagos_suscripcion (
  id uuid primary key,
  negocio_id uuid not null references negocios(id),
  monto numeric(12, 2) not null check (monto > 0),
  metodo text not null check (metodo in ('transferencia', 'efectivo', 'tarjeta', 'otro')),
  plan text not null check (plan in ('prueba', 'basico', 'profesional', 'empresarial')),
  meses integer not null default 1 check (meses >= 1 and meses <= 36),
  referencia text,
  notas text,
  periodo_hasta timestamptz not null,
  registrado_en timestamptz not null default now()
);

create index if not exists idx_pagos_suscripcion_negocio
  on pagos_suscripcion (negocio_id, registrado_en desc);

-- Solo mc_plataforma gestiona suscripciones y cobros SaaS; mc_app no tiene acceso a pagos_suscripcion.
grant select, insert, update on pagos_suscripcion to mc_plataforma;
