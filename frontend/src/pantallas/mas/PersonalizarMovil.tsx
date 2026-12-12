import { ArrowDown, ArrowUp, Check, RotateCcw, Smartphone, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { useSesionActiva } from '../../auth/SesionContext';
import { useAvisos } from '../../componentes/Avisos';
import {
  MAX_MODULOS_BARRA,
  resolverBarraMovil,
  usePreferenciasMovil,
  vibrarSuave,
} from '../../hooks/usePreferenciasMovil';
import { EncabezadoSecundario } from '../../layout/Encabezados';
import { MODULOS_ELEGIBLES_MOVIL } from '../../layout/navegacion';

function Interruptor({
  activo,
  etiqueta,
  descripcion,
  alCambiar,
}: {
  activo: boolean;
  etiqueta: string;
  descripcion: string;
  alCambiar: (valor: boolean) => void;
}) {
  return (
    <label className="movil-switch-fila">
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontWeight: 600 }}>{etiqueta}</p>
        <p className="t-aux">{descripcion}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        className={`movil-switch${activo ? ' on' : ''}`}
        onClick={() => alCambiar(!activo)}
      >
        <span className="movil-switch-thumb" />
      </button>
    </label>
  );
}

/** Personalización de barra inferior y gestos táctiles para Android e iOS. */
export default function PersonalizarMovil() {
  const { sesion, puede } = useSesionActiva();
  const avisar = useAvisos();
  const { preferencias, actualizar, alternarModulo, moverModulo, restablecer } = usePreferenciasMovil(sesion.usuario.id);

  const elegibles = useMemo(
    () => MODULOS_ELEGIBLES_MOVIL.filter((d) => !d.permiso || puede(d.permiso)),
    [puede],
  );
  const barraPreview = useMemo(() => resolverBarraMovil(preferencias, puede), [preferencias, puede]);
  const activosCentrales = useMemo(
    () =>
      preferencias.modulosBarra
        .map((ruta) => elegibles.find((d) => d.ruta === ruta))
        .filter((d): d is (typeof elegibles)[number] => Boolean(d)),
    [preferencias.modulosBarra, elegibles],
  );

  const manejarAlternar = (ruta: string) => {
    const yaEsta = preferencias.modulosBarra.includes(ruta);
    const ok = alternarModulo(ruta);
    if (!ok) {
      avisar(
        yaEsta
          ? 'Deja al menos 1 módulo en tu barra rápida.'
          : `Solo puedes fijar ${MAX_MODULOS_BARRA} módulos. Quita uno antes de agregar otro.`,
      );
      return;
    }
    vibrarSuave(preferencias.vibracion, 8);
  };

  return (
    <>
      <EncabezadoSecundario
        titulo="Personalizar app móvil"
        subtitulo="Módulos favoritos y gestos (Android e iOS)"
        volverA="/mas"
        acciones={
          <button
            type="button"
            className="btn btn-q btn-sm"
            onClick={() => {
              restablecer();
              vibrarSuave(preferencias.vibracion, 10);
              avisar('Menú móvil y gestos restablecidos.', 'ok');
            }}
          >
            <RotateCcw className="ic" />
            Restablecer
          </button>
        }
      />

      <main className="pag-main con-enc-sec">
        {/* Vista previa en vivo de la barra inferior */}
        <section className="pila">
          <h2 className="lbl">Vista previa de tu barra inferior</h2>
          <div className="card movil-preview-card">
            <div className="movil-preview-barra" aria-label="Vista previa de barra inferior">
              {barraPreview.map((d, i) => (
                <div key={d.ruta} className={`movil-preview-item${i === 0 ? ' on' : ''}`}>
                  <d.icono className="ic" />
                  <span>{d.texto}</span>
                </div>
              ))}
            </div>
            <p className="t-aux" style={{ textAlign: 'center', marginTop: 10 }}>
              <strong>Inicio</strong> y <strong>Más</strong> siempre quedan fijos; elige tus {MAX_MODULOS_BARRA} accesos centrales.
            </p>
          </div>
        </section>

        {/* Orden de los módulos elegidos */}
        <section className="pila">
          <div className="fila-entre">
            <h2 className="lbl">Orden en tu barra ({activosCentrales.length}/{MAX_MODULOS_BARRA})</h2>
          </div>
          <div className="card" style={{ overflow: 'hidden' }}>
            {activosCentrales.map((d, idx) => (
              <div key={d.ruta} className="movil-orden-fila">
                <span className="ib">
                  <d.icono className="ic" />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 600 }}>{d.texto}</p>
                  <p className="t-aux">Posición {idx + 2} de 5</p>
                </div>
                <div className="fila" style={{ gap: 4 }}>
                  <button
                    type="button"
                    className="icon-btn movil-orden-btn"
                    aria-label={`Mover ${d.texto} a la izquierda`}
                    disabled={idx === 0}
                    onClick={() => {
                      moverModulo(d.ruta, -1);
                      vibrarSuave(preferencias.vibracion, 6);
                    }}
                  >
                    <ArrowUp className="ic" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn movil-orden-btn"
                    aria-label={`Mover ${d.texto} a la derecha`}
                    disabled={idx === activosCentrales.length - 1}
                    onClick={() => {
                      moverModulo(d.ruta, 1);
                      vibrarSuave(preferencias.vibracion, 6);
                    }}
                  >
                    <ArrowDown className="ic" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Catálogo de módulos disponibles según rol */}
        <section className="pila">
          <h2 className="lbl">Elige tus módulos preferidos</h2>
          <div className="movil-grid-modulos">
            {elegibles.map((d) => {
              const seleccionado = preferencias.modulosBarra.includes(d.ruta);
              return (
                <button
                  key={d.ruta}
                  type="button"
                  className={`card movil-mod-btn${seleccionado ? ' sel' : ''}`}
                  aria-pressed={seleccionado}
                  onClick={() => manejarAlternar(d.ruta)}
                >
                  <span className="movil-mod-ic">
                    <d.icono className="ic" />
                  </span>
                  <span className="movil-mod-txt">{d.texto}</span>
                  {seleccionado && (
                    <span className="movil-mod-check" aria-hidden="true">
                      <Check className="ic" style={{ width: 14, height: 14 }} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Gestos táctiles */}
        <section className="pila">
          <h2 className="lbl">Gestos y respuesta táctil</h2>
          <div className="card" style={{ overflow: 'hidden' }}>
            <Interruptor
              activo={preferencias.gestoDeslizar}
              etiqueta="Deslizar entre módulos"
              descripcion="Desliza a la izquierda o derecha para cambiar entre las pestañas de tu barra."
              alCambiar={(v) => {
                actualizar({ gestoDeslizar: v });
                vibrarSuave(preferencias.vibracion, 8);
              }}
            />
            <Interruptor
              activo={preferencias.gestoRefrescar}
              etiqueta="Jalar hacia abajo para sincronizar"
              descripcion="Desde la parte superior de la pantalla, jala hacia abajo para actualizar datos."
              alCambiar={(v) => {
                actualizar({ gestoRefrescar: v });
                vibrarSuave(preferencias.vibracion, 8);
              }}
            />
            <Interruptor
              activo={preferencias.vibracion}
              etiqueta="Vibración táctil suave"
              descripcion="Respuesta háptica al usar gestos o tocar la barra (en dispositivos Android compatibles)."
              alCambiar={(v) => {
                actualizar({ vibracion: v });
                if (v) vibrarSuave(true, 12);
              }}
            />
          </div>
        </section>

        <div className="card movil-tip-ios">
          <Smartphone className="ic" style={{ color: 'var(--color-primario)', flex: 'none' }} />
          <p className="t-aux" style={{ lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--texto)' }}>Consejo para Android e iOS:</strong> agrega MiCentralMX a tu pantalla de inicio
            para usarla a pantalla completa, con gestos fluidos y sin barra del navegador.
          </p>
          <Sparkles className="ic" style={{ color: 'var(--color-acento)', flex: 'none', width: 18, height: 18 }} />
        </div>
      </main>
    </>
  );
}
