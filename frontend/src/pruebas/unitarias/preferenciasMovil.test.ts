import { describe, expect, it } from 'vitest';
import {
  normalizarPreferenciasMovil,
  PREFERENCIAS_MOVIL_BASE,
  resolverBarraMovil,
} from '../../hooks/usePreferenciasMovil';

describe('preferencias móviles y barra inferior personalizable', () => {
  it('mantiene 3 módulos válidos sin duplicados e ignora rutas desconocidas', () => {
    const res = normalizarPreferenciasMovil({
      modulosBarra: ['/carga', '/ruta-falsa', '/carga', '/pagos', '/clientes', '/reportes'],
      gestoDeslizar: false,
    });
    expect(res.modulosBarra).toEqual(['/carga', '/pagos', '/clientes']);
    expect(res.gestoDeslizar).toBe(false);
    expect(res.gestoRefrescar).toBe(true);
  });

  it('arma siempre 5 destinos con Inicio al principio y Más al final', () => {
    const barra = resolverBarraMovil(PREFERENCIAS_MOVIL_BASE, () => true);
    expect(barra.map((d) => d.ruta)).toEqual(['/', '/ventas', '/deudas', '/inventario', '/mas']);
  });

  it('filtra módulos sin permiso y rellena con módulos permitidos', () => {
    const pref = normalizarPreferenciasMovil({
      modulosBarra: ['/reportes', '/compras', '/ventas'],
    });
    const barra = resolverBarraMovil(pref, (p) => p !== 'reportes.ver' && p !== 'compras.crear');
    const rutas = barra.map((d) => d.ruta);
    expect(rutas[0]).toBe('/');
    expect(rutas[4]).toBe('/mas');
    expect(rutas).toContain('/ventas');
    expect(rutas).not.toContain('/reportes');
    expect(rutas).not.toContain('/compras');
    expect(rutas).toHaveLength(5);
  });
});
