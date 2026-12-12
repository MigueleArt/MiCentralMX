import type { Permiso } from '@micentralmx/shared/permisos';
import { useCallback, useSyncExternalStore } from 'react';
import {
  DESTINOS,
  MODULOS_ELEGIBLES_MOVIL,
  RUTAS_MOVIL_PREDETERMINADAS,
  type Destino,
} from '../layout/navegacion';

export interface PreferenciasMovil {
  /** Exactamente hasta 3 rutas centrales de la barra inferior móvil (entre Inicio y Más). */
  modulosBarra: string[];
  /** Permite deslizar horizontalmente entre módulos de la barra inferior. */
  gestoDeslizar: boolean;
  /** Permite jalar hacia abajo desde el inicio de la página para sincronizar. */
  gestoRefrescar: boolean;
  /** Respuesta háptica sutil al usar gestos o navegar (Android). */
  vibracion: boolean;
}

export const PREFERENCIAS_MOVIL_BASE: PreferenciasMovil = {
  modulosBarra: [...RUTAS_MOVIL_PREDETERMINADAS],
  gestoDeslizar: true,
  gestoRefrescar: true,
  vibracion: true,
};

export const MAX_MODULOS_BARRA = 3;

const RUTAS_VALIDAS = new Set(MODULOS_ELEGIBLES_MOVIL.map((d) => d.ruta));
const escuchas = new Set<() => void>();

function claveStorage(usuarioId?: string) {
  return `micentralmx:pref-movil:${usuarioId ?? 'global'}`;
}

export function normalizarPreferenciasMovil(parcial?: Partial<PreferenciasMovil> | null): PreferenciasMovil {
  const rutasUnicas: string[] = [];
  const origen = Array.isArray(parcial?.modulosBarra) ? parcial.modulosBarra : PREFERENCIAS_MOVIL_BASE.modulosBarra;
  for (const r of origen) {
    if (typeof r === 'string' && RUTAS_VALIDAS.has(r) && !rutasUnicas.includes(r)) {
      rutasUnicas.push(r);
      if (rutasUnicas.length === MAX_MODULOS_BARRA) break;
    }
  }
  return {
    modulosBarra: rutasUnicas.length > 0 ? rutasUnicas : [...PREFERENCIAS_MOVIL_BASE.modulosBarra],
    gestoDeslizar: typeof parcial?.gestoDeslizar === 'boolean' ? parcial.gestoDeslizar : PREFERENCIAS_MOVIL_BASE.gestoDeslizar,
    gestoRefrescar: typeof parcial?.gestoRefrescar === 'boolean' ? parcial.gestoRefrescar : PREFERENCIAS_MOVIL_BASE.gestoRefrescar,
    vibracion: typeof parcial?.vibracion === 'boolean' ? parcial.vibracion : PREFERENCIAS_MOVIL_BASE.vibracion,
  };
}

let cacheClave = '';
let cacheRaw: string | null = null;
let cacheValor: PreferenciasMovil = PREFERENCIAS_MOVIL_BASE;

function leerPreferencias(usuarioId?: string): PreferenciasMovil {
  if (typeof window === 'undefined' || !window.localStorage) return PREFERENCIAS_MOVIL_BASE;
  const clave = claveStorage(usuarioId);
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(clave);
  } catch {
    return PREFERENCIAS_MOVIL_BASE;
  }
  if (clave === cacheClave && raw === cacheRaw) return cacheValor;
  cacheClave = clave;
  cacheRaw = raw;
  if (!raw) {
    cacheValor = PREFERENCIAS_MOVIL_BASE;
    return cacheValor;
  }
  try {
    cacheValor = normalizarPreferenciasMovil(JSON.parse(raw) as Partial<PreferenciasMovil>);
  } catch {
    cacheValor = PREFERENCIAS_MOVIL_BASE;
  }
  return cacheValor;
}

function guardarPreferencias(usuarioId: string | undefined, siguientes: PreferenciasMovil) {
  const normalizadas = normalizarPreferenciasMovil(siguientes);
  const clave = claveStorage(usuarioId);
  const raw = JSON.stringify(normalizadas);
  cacheClave = clave;
  cacheRaw = raw;
  cacheValor = normalizadas;
  try {
    window.localStorage?.setItem(clave, raw);
  } catch {
    // Almacenamiento privado o lleno: mantiene estado en memoria.
  }
  escuchas.forEach((fn) => fn());
}

function suscribir(fn: () => void) {
  escuchas.add(fn);
  const alCambiarStorage = () => fn();
  if (typeof window !== 'undefined') window.addEventListener('storage', alCambiarStorage);
  return () => {
    escuchas.delete(fn);
    if (typeof window !== 'undefined') window.removeEventListener('storage', alCambiarStorage);
  };
}

/**
 * Construye los 5 destinos de la barra inferior móvil: Inicio + hasta 3 favoritos permitidos + Más.
 * Si el usuario perdió permiso sobre un módulo guardado, se rellena con otros permitidos.
 */
export function resolverBarraMovil(
  preferencias: PreferenciasMovil,
  puede: (permiso: Permiso) => boolean,
): Destino[] {
  const permitidos = MODULOS_ELEGIBLES_MOVIL.filter((d) => !d.permiso || puede(d.permiso));
  const mapa = new Map(permitidos.map((d) => [d.ruta, d]));
  const elegidos: Destino[] = [];

  for (const ruta of preferencias.modulosBarra) {
    const dest = mapa.get(ruta);
    if (dest && !elegidos.some((e) => e.ruta === dest.ruta)) {
      elegidos.push(dest);
      if (elegidos.length === MAX_MODULOS_BARRA) break;
    }
  }

  for (const rutaDefecto of RUTAS_MOVIL_PREDETERMINADAS) {
    if (elegidos.length >= MAX_MODULOS_BARRA) break;
    const dest = mapa.get(rutaDefecto);
    if (dest && !elegidos.some((e) => e.ruta === dest.ruta)) elegidos.push(dest);
  }

  for (const dest of permitidos) {
    if (elegidos.length >= MAX_MODULOS_BARRA) break;
    if (!elegidos.some((e) => e.ruta === dest.ruta)) elegidos.push(dest);
  }

  return [DESTINOS.inicio, ...elegidos, DESTINOS.mas];
}

export function vibrarSuave(habilitado: boolean, ms = 10) {
  if (!habilitado || typeof navigator === 'undefined') return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    // iOS Safari o entornos sin Vibration API ignoran en silencio.
  }
}

export function usePreferenciasMovil(usuarioId?: string) {
  const preferencias = useSyncExternalStore(
    suscribir,
    () => leerPreferencias(usuarioId),
    () => PREFERENCIAS_MOVIL_BASE,
  );

  const actualizar = useCallback(
    (cambios: Partial<PreferenciasMovil>) => {
      const actual = leerPreferencias(usuarioId);
      guardarPreferencias(usuarioId, { ...actual, ...cambios });
    },
    [usuarioId],
  );

  const alternarModulo = useCallback(
    (ruta: string) => {
      const actual = leerPreferencias(usuarioId);
      const existe = actual.modulosBarra.includes(ruta);
      if (existe) {
        if (actual.modulosBarra.length <= 1) return false;
        guardarPreferencias(usuarioId, {
          ...actual,
          modulosBarra: actual.modulosBarra.filter((r) => r !== ruta),
        });
        return true;
      }
      if (actual.modulosBarra.length >= MAX_MODULOS_BARRA) return false;
      guardarPreferencias(usuarioId, {
        ...actual,
        modulosBarra: [...actual.modulosBarra, ruta],
      });
      return true;
    },
    [usuarioId],
  );

  const moverModulo = useCallback(
    (ruta: string, direccion: -1 | 1) => {
      const actual = leerPreferencias(usuarioId);
      const idx = actual.modulosBarra.indexOf(ruta);
      const destino = idx + direccion;
      if (idx < 0 || destino < 0 || destino >= actual.modulosBarra.length) return;
      const copia = [...actual.modulosBarra];
      const [item] = copia.splice(idx, 1);
      copia.splice(destino, 0, item);
      guardarPreferencias(usuarioId, { ...actual, modulosBarra: copia });
    },
    [usuarioId],
  );

  const restablecer = useCallback(() => {
    guardarPreferencias(usuarioId, PREFERENCIAS_MOVIL_BASE);
  }, [usuarioId]);

  return {
    preferencias,
    actualizar,
    alternarModulo,
    moverModulo,
    restablecer,
  };
}
