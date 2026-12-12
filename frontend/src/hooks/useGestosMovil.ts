import { useEffect, useRef, useState } from 'react';
import { vibrarSuave } from './usePreferenciasMovil';

interface OpcionesGestosMovil {
  activo: boolean;
  permitirSwipe: boolean;
  permitirRefrescar: boolean;
  vibracion: boolean;
  rutasBarra: string[];
  rutaActual: string;
  alNavegar: (ruta: string) => void;
  alRefrescar: () => Promise<void> | void;
}

export interface EstadoPullToRefresh {
  distancia: number;
  listo: boolean;
  refrescando: boolean;
}

const UMBRAL_PTR = 72;
const MAX_PTR = 104;
const UMBRAL_SWIPE_X = 68;
const MAX_TIEMPO_SWIPE_MS = 550;

/** Evita disparar swipe si el toque ocurrió dentro de controles interactivos o áreas con scroll horizontal. */
function bloqueaGestoHorizontal(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], .scrim, [data-sin-swipe]')) {
    return true;
  }
  let el: Element | null = target;
  while (el && el !== document.body) {
    if (el.classList.contains('tabla-scroll')) return true;
    const style = window.getComputedStyle(el);
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 4) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

function hayModalAbierto(): boolean {
  return Boolean(document.querySelector('.scrim, [role="dialog"][aria-modal="true"]'));
}

/**
 * Gestos nativos táctiles para Android e iOS:
 * 1. Pull-to-refresh suave desde el tope de la pantalla para sincronizar.
 * 2. Swipe horizontal entre módulos activos de la barra inferior.
 */
export function useGestosMovil({
  activo,
  permitirSwipe,
  permitirRefrescar,
  vibracion,
  rutasBarra,
  rutaActual,
  alNavegar,
  alRefrescar,
}: OpcionesGestosMovil): EstadoPullToRefresh {
  const [ptr, setPtr] = useState<EstadoPullToRefresh>({ distancia: 0, listo: false, refrescando: false });
  const estadoRef = useRef({
    inicioX: 0,
    inicioY: 0,
    inicioTs: 0,
    puedePtr: false,
    puedeSwipe: false,
    cruzoUmbral: false,
    refrescando: false,
    distanciaActual: 0,
  });

  useEffect(() => {
    if (!activo || (!permitirSwipe && !permitirRefrescar)) {
      setPtr({ distancia: 0, listo: false, refrescando: false });
      return;
    }

    const alIniciar = (e: TouchEvent) => {
      if (e.touches.length !== 1 || estadoRef.current.refrescando || hayModalAbierto()) return;
      const toque = e.touches[0];
      const enTope = window.scrollY <= 1;
      estadoRef.current = {
        ...estadoRef.current,
        inicioX: toque.clientX,
        inicioY: toque.clientY,
        inicioTs: Date.now(),
        puedePtr: permitirRefrescar && enTope && !((e.target instanceof Element) && e.target.closest('input, textarea, select')),
        puedeSwipe: permitirSwipe && !bloqueaGestoHorizontal(e.target),
        cruzoUmbral: false,
        distanciaActual: 0,
      };
    };

    const alMover = (e: TouchEvent) => {
      if (e.touches.length !== 1 || estadoRef.current.refrescando) return;
      const st = estadoRef.current;
      if (!st.puedePtr) return;
      const toque = e.touches[0];
      const dx = toque.clientX - st.inicioX;
      const dy = toque.clientY - st.inicioY;

      if (dy <= 0 || Math.abs(dx) > Math.abs(dy) * 0.75 || window.scrollY > 1) {
        if (st.distanciaActual > 0) {
          st.distanciaActual = 0;
          setPtr({ distancia: 0, listo: false, refrescando: false });
        }
        return;
      }

      // Resistencia elástica similar a iOS / Android nativo
      const distancia = Math.min(MAX_PTR, Math.round(dy * 0.48));
      st.distanciaActual = distancia;
      const listo = distancia >= UMBRAL_PTR;
      if (listo && !st.cruzoUmbral) {
        st.cruzoUmbral = true;
        vibrarSuave(vibracion, 12);
      } else if (!listo && st.cruzoUmbral) {
        st.cruzoUmbral = false;
      }
      setPtr({ distancia, listo, refrescando: false });
    };

    const alSoltar = async (e: TouchEvent) => {
      const st = estadoRef.current;
      if (st.refrescando) return;

      // 1. Resolver Pull-to-refresh
      if (st.distanciaActual > 0) {
        const disparar = st.distanciaActual >= UMBRAL_PTR;
        st.distanciaActual = 0;
        if (disparar) {
          st.refrescando = true;
          setPtr({ distancia: 56, listo: true, refrescando: true });
          try {
            await alRefrescar();
          } finally {
            window.setTimeout(() => {
              estadoRef.current.refrescando = false;
              setPtr({ distancia: 0, listo: false, refrescando: false });
            }, 350);
          }
          return;
        }
        setPtr({ distancia: 0, listo: false, refrescando: false });
        return;
      }

      // 2. Resolver Swipe horizontal entre pestañas de la barra inferior
      if (!st.puedeSwipe || e.changedTouches.length !== 1) return;
      const toque = e.changedTouches[0];
      const dx = toque.clientX - st.inicioX;
      const dy = toque.clientY - st.inicioY;
      const duracion = Date.now() - st.inicioTs;

      if (duracion > MAX_TIEMPO_SWIPE_MS) return;
      if (Math.abs(dx) < UMBRAL_SWIPE_X || Math.abs(dx) < Math.abs(dy) * 1.6) return;

      const idxActual = rutasBarra.indexOf(rutaActual);
      if (idxActual < 0) return;

      const siguienteIdx = dx < 0 ? idxActual + 1 : idxActual - 1;
      if (siguienteIdx < 0 || siguienteIdx >= rutasBarra.length) return;

      vibrarSuave(vibracion, 8);
      alNavegar(rutasBarra[siguienteIdx]);
    };

    window.addEventListener('touchstart', alIniciar, { passive: true });
    window.addEventListener('touchmove', alMover, { passive: true });
    window.addEventListener('touchend', alSoltar, { passive: true });
    window.addEventListener('touchcancel', alSoltar, { passive: true });
    return () => {
      window.removeEventListener('touchstart', alIniciar);
      window.removeEventListener('touchmove', alMover);
      window.removeEventListener('touchend', alSoltar);
      window.removeEventListener('touchcancel', alSoltar);
    };
  }, [activo, permitirSwipe, permitirRefrescar, vibracion, rutasBarra, rutaActual, alNavegar, alRefrescar]);

  return ptr;
}
