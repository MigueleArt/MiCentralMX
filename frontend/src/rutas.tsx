import { Lock } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { createBrowserRouter, Link, Navigate, Outlet } from 'react-router';
import { alExpirarSesion } from './api/cliente';
import { useSesion } from './auth/SesionContext';
import { db } from './db/db';
import { EstadoVacio, Esqueleto } from './componentes/Estados';
import { SincronizacionProvider } from './componentes/Sincronizacion';
import type { Permiso } from '@micentralmx/shared/permisos';
import { AppShell } from './layout/AppShell';
import { iniciarMotor } from './sync/motor';
import { Onboarding } from './onboarding/Onboarding';
import Login from './pantallas/Login';
import PanelPlataforma from './plataforma/PanelPlataforma';
import Inicio from './pantallas/inicio/Inicio';
import Mas from './pantallas/mas/Mas';
import PersonalizarMovil from './pantallas/mas/PersonalizarMovil';
import Ventas from './pantallas/ventas/Ventas';
import NuevaVenta from './pantallas/ventas/NuevaVenta';
import VentaRegistrada from './pantallas/ventas/VentaRegistrada';
import DetalleVenta from './pantallas/ventas/DetalleVenta';
import Deudas from './pantallas/deudas/Deudas';
import DetalleDeuda from './pantallas/deudas/DetalleDeuda';
import HistorialDeuda from './pantallas/deudas/HistorialDeuda';
import Cobrar from './pantallas/deudas/Cobrar';
import Inventario from './pantallas/inventario/Inventario';
import Productos from './pantallas/inventario/Productos';
import DetalleProducto from './pantallas/inventario/DetalleProducto';
import FormProducto from './pantallas/inventario/FormProducto';
import MermasAjustes from './pantallas/inventario/MermasAjustes';
import Clientes from './pantallas/clientes/Clientes';
import DetalleCliente from './pantallas/clientes/DetalleCliente';
import FormCliente from './pantallas/clientes/FormCliente';
import Proveedores from './pantallas/proveedores/Proveedores';
import FormProveedor from './pantallas/proveedores/FormProveedor';
import DetalleProveedor from './pantallas/proveedores/DetalleProveedor';
import NuevoCorte from './pantallas/proveedores/NuevoCorte';
import NuevoAjusteProductor from './pantallas/proveedores/NuevoAjusteProductor';
import Compras from './pantallas/compras/Compras';
import NuevaCompra from './pantallas/compras/NuevaCompra';
import Pagos from './pantallas/pagos/Pagos';
import Reportes from './pantallas/reportes/Reportes';
import Usuarios from './pantallas/usuarios/Usuarios';
import Historial from './pantallas/historial/Historial';
import Configuracion from './pantallas/configuracion/Configuracion';
import Revisiones from './pantallas/revisiones/Revisiones';
import CargaDelDia from './pantallas/carga/Carga';
import NuevaCarga from './pantallas/carga/NuevaCarga';
import OperacionDiaria from './pantallas/carga/OperacionDiaria';
import DetalleCarga from './pantallas/carga/DetalleCarga';
import PreciosHoy from './pantallas/inventario/PreciosHoy';
import Envases from './pantallas/envases/Envases';

/** Rutas con sesión: arranca el motor de sincronización mientras haya sesión. */
function Protegida() {
  const { cargando, sesion } = useSesion();
  useEffect(() => {
    if (!sesion) return;
    const detener = iniciarMotor();
    // Si el servidor ya no acepta la sesión se pide iniciar sesión; lo pendiente se conserva.
    const quitar = alExpirarSesion(() => void db.borrarMeta('sesion'));
    return () => {
      detener();
      quitar();
    };
  }, [sesion?.usuario.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (cargando) return <main className="pag-main" style={{ paddingTop: 24 }}><Esqueleto filas={3} /></main>;
  if (!sesion) return <Navigate to="/login" replace />;
  return (
    <SincronizacionProvider>
      <Onboarding>
        <Outlet />
      </Onboarding>
    </SincronizacionProvider>
  );
}

/** La interfaz oculta lo no permitido; la API valida siempre (propuesta §9). */
function Requiere({ permiso, children }: { permiso: Permiso; children: ReactNode }) {
  const { puede } = useSesion();
  if (puede(permiso)) return children;
  return (
    <main className="pag-main" style={{ paddingTop: 24 }}>
      <EstadoVacio icono={Lock} titulo="Sin permiso" texto="Tu rol no permite entrar a esta sección. Pide acceso al administrador." acciones={<Link className="btn btn-q" to="/">Ir a inicio</Link>} />
    </main>
  );
}

function RequiereCualquiera({ permisos, children }: { permisos: Permiso[]; children: ReactNode }) {
  const { puede } = useSesion();
  if (permisos.some((p) => puede(p))) return children;
  return (
    <main className="pag-main" style={{ paddingTop: 24 }}>
      <EstadoVacio icono={Lock} titulo="Sin permiso" texto="Tu rol no permite entrar a esta sección. Pide acceso al administrador." acciones={<Link className="btn btn-q" to="/">Ir a inicio</Link>} />
    </main>
  );
}

const con = (permiso: Permiso, el: ReactNode) => <Requiere permiso={permiso}>{el}</Requiere>;
const conCualquiera = (permisos: Permiso[], el: ReactNode) => <RequiereCualquiera permisos={permisos}>{el}</RequiereCualquiera>;

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/plataforma', element: <PanelPlataforma /> },
  {
    element: <Protegida />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Inicio /> },
          { path: 'mas', element: <Mas /> },
          { path: 'mas/personalizar', element: <PersonalizarMovil /> },
          { path: 'ventas', element: <Ventas /> },
          { path: 'ventas/nueva', element: con('ventas.crear', <NuevaVenta />) },
          { path: 'ventas/:id', element: <DetalleVenta /> },
          { path: 'ventas/:id/registrada', element: <VentaRegistrada /> },
          { path: 'deudas', element: <Deudas /> },
          { path: 'envases', element: con('envases.gestionar', <Envases />) },
          { path: 'deudas/:id', element: <DetalleDeuda /> },
          { path: 'deudas/:id/historial', element: <HistorialDeuda /> },
          { path: 'cobrar', element: con('pagos.registrar', <Cobrar />) },
          { path: 'carga', element: <CargaDelDia /> },
          { path: 'carga/nueva', element: conCualquiera(['cargas.registrar', 'ventas.crear'], <OperacionDiaria />) },
          { path: 'carga/registro', element: con('cargas.registrar', <NuevaCarga />) },
          { path: 'carga/:id', element: <DetalleCarga /> },
          { path: 'productos', element: con('inventario.ver', <Productos />) },
          { path: 'inventario', element: con('inventario.ver', <Inventario />) },
          { path: 'inventario/precios', element: con('catalogo.editar_precios', <PreciosHoy />) },
          { path: 'inventario/nuevo', element: con('catalogo.editar', <FormProducto />) },
          { path: 'inventario/mermas', element: <MermasAjustes /> },
          { path: 'inventario/:id', element: con('inventario.ver', <DetalleProducto />) },
          { path: 'inventario/:id/editar', element: con('catalogo.editar', <FormProducto />) },
          { path: 'clientes', element: <Clientes /> },
          { path: 'clientes/nuevo', element: con('clientes.crear', <FormCliente />) },
          { path: 'clientes/:id', element: <DetalleCliente /> },
          { path: 'clientes/:id/editar', element: con('clientes.editar', <FormCliente />) },
          { path: 'proveedores', element: conCualquiera(['compras.crear', 'proveedores.gestionar', 'liquidaciones.ver'], <Proveedores />) },
          { path: 'proveedores/nuevo', element: con('proveedores.gestionar', <FormProveedor />) },
          { path: 'proveedores/:id', element: conCualquiera(['compras.crear', 'proveedores.gestionar', 'liquidaciones.ver'], <DetalleProveedor />) },
          { path: 'proveedores/:id/editar', element: con('proveedores.gestionar', <FormProveedor />) },
          { path: 'proveedores/:id/corte/nuevo', element: con('liquidaciones.gestionar', <NuevoCorte />) },
          { path: 'proveedores/:id/ajuste', element: con('liquidaciones.gestionar', <NuevoAjusteProductor />) },
          { path: 'liquidaciones/nueva', element: con('liquidaciones.gestionar', <NuevoCorte />) },
          { path: 'compras', element: con('compras.crear', <Compras />) },
          { path: 'compras/nueva', element: con('compras.crear', <NuevaCompra />) },
          { path: 'pagos', element: <Pagos /> },
          { path: 'reportes', element: con('reportes.ver', <Reportes />) },
          { path: 'usuarios', element: con('usuarios.gestionar', <Usuarios />) },
          { path: 'historial', element: con('historial.ver', <Historial />) },
          { path: 'configuracion', element: <Configuracion /> },
          { path: 'revisiones', element: con('revisiones.resolver', <Revisiones />) },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);
