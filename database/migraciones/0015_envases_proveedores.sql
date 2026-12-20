-- Permite prestar y recuperar cajas/taras retornables tanto a clientes como a proveedores y ranchos.

alter table movimientos_envase
  alter column cliente_id drop not null,
  alter column cliente_nombre drop not null,
  add column if not exists proveedor_id uuid references proveedores (id),
  add column if not exists proveedor_nombre text;

alter table movimientos_envase
  add constraint movimientos_envase_titular_chk
    check ((cliente_id is not null and proveedor_id is null) or (cliente_id is null and proveedor_id is not null)),
  add constraint movimientos_envase_venta_cliente_chk
    check (venta_id is null or cliente_id is not null);

create index if not exists movimientos_envase_negocio_proveedor_fecha
  on movimientos_envase (negocio_id, proveedor_id, creado_en_dispositivo desc)
  where proveedor_id is not null;

create unique index if not exists movimientos_envase_saldo_inicial_proveedor_unico
  on movimientos_envase (negocio_id, proveedor_id, lower(envase))
  where tipo = 'saldo_inicial' and proveedor_id is not null;
