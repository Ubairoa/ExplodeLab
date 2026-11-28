import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Play, RotateCcw, Square, Timer, Zap } from 'lucide-react';
import { playRestCompleteBeep, playSetCompleteChime, unlockAudioEngine } from '../../lib/audio';

interface GuidedPhysicalTestProps {
  onComplete: (results: {
    vertical_jump_cm: number | null;
    sprint_10m_sec: number | null;
    agility_test_sec: number | null;
    is_manual_entry: boolean;
  }) => void;
  onCancel: () => void;
}

type TestStage = 'vertical_jump' | 'agility_5_10_5';

export function GuidedPhysicalTest({ onComplete, onCancel }: GuidedPhysicalTestProps) {
  const [stage, setStage] = useState<TestStage>('vertical_jump');
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const [verticalJumpCm, setVerticalJumpCm] = useState<string>('44');
  const [flightTimeJumpCm, setFlightTimeJumpCm] = useState<number | null>(null);
  const [agilitySec, setAgilitySec] = useState<number | null>(null);

  useEffect(() => {
    if (!running) return;
    startRef.current = performance.now() - elapsedMs;
    const tick = () => {
      setElapsedMs(performance.now() - startRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [running]);

  const handleToggleTimer = () => {
    unlockAudioEngine();
    if (!running) {
      setElapsedMs(0);
      setRunning(true);
      playSetCompleteChime(true);
    } else {
      setRunning(false);
      const sec = Number((elapsedMs / 1000).toFixed(2));
      playRestCompleteBeep(true);
      if (stage === 'vertical_jump') {
        // h = (g * t^2) / 8 in cm (flight time estimation)
        const clampedT = Math.min(Math.max(sec, 0.25), 0.95);
        const estimatedCm = Math.round(((9.81 * clampedT * clampedT) / 8) * 100);
        setFlightTimeJumpCm(estimatedCm);
        setVerticalJumpCm(String(estimatedCm));
      } else {
        setAgilitySec(sec);
      }
    }
  };

  const resetTimer = () => {
    setRunning(false);
    setElapsedMs(0);
  };

  const formatTimer = (ms: number) => {
    const totalSec = ms / 1000;
    return totalSec.toFixed(2);
  };

  return (
    <div className="flex flex-col h-full justify-between gap-5">
      <div className="space-y-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#8A94A6] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Volver a opciones
        </button>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              resetTimer();
              setStage('vertical_jump');
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
              stage === 'vertical_jump'
                ? 'bg-[#C8FF00] text-[#07090D]'
                : 'bg-[#141A23] text-[#8A94A6]'
            }`}
          >
            1. Salto Vertical (CMJ)
          </button>
          <button
            type="button"
            onClick={() => {
              resetTimer();
              setStage('agility_5_10_5');
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
              stage === 'agility_5_10_5'
                ? 'bg-[#C8FF00] text-[#07090D]'
                : 'bg-[#141A23] text-[#8A94A6]'
            }`}
          >
            2. Agilidad 5-10-5
          </button>
        </div>

        {stage === 'vertical_jump' ? (
          <div className="bg-[#0F131A] rounded-2xl p-4 space-y-3 ring-1 ring-white/[0.06]">
            <div className="flex items-center gap-2 text-[#C8FF00]">
              <Zap className="w-4 h-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">Protocolo CMJ</span>
            </div>
            <ol className="text-xs text-[#A3AEBF] space-y-1.5 leading-relaxed list-decimal list-inside">
              <li>Ponte de pie con manos en la cintura o junto a una pared.</li>
              <li>Realiza una flexión rápida de rodillas y salta al máximo verticalmente.</li>
              <li>Mide tu alcance o usa el cronómetro de tiempo de vuelo (pulsa al despegar y al caer).</li>
            </ol>

            <div className="pt-2 flex items-center justify-between gap-3">
              <label className="text-xs text-[#8A94A6]">Marca registrada (cm)</label>
              <div className="flex items-center gap-2 bg-[#161C26] rounded-xl px-3 py-2">
                <input
                  type="number"
                  inputMode="decimal"
                  value={verticalJumpCm}
                  onChange={(e) => setVerticalJumpCm(e.target.value)}
                  className="w-16 bg-transparent text-right font-mono-num text-base font-bold text-white outline-none"
                />
                <span className="text-xs text-[#8A94A6]">cm</span>
              </div>
            </div>
            {flightTimeJumpCm && (
              <p className="text-[11px] text-[#C8FF00]">
                Estimación por tiempo de vuelo: {flightTimeJumpCm} cm
              </p>
            )}
          </div>
        ) : (
          <div className="bg-[#0F131A] rounded-2xl p-4 space-y-3 ring-1 ring-white/[0.06]">
            <div className="flex items-center gap-2 text-[#38BDF8]">
              <Timer className="w-4 h-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Test Pro-Agility 5-10-5
              </span>
            </div>
            <ol className="text-xs text-[#A3AEBF] space-y-1.5 leading-relaxed list-decimal list-inside">
              <li>Coloca 3 marcas en línea recta separadas 5 metros cada una.</li>
              <li>Sal desde el centro: corre 5m a la derecha, toca, 10m a la izquierda, toca y vuelve 5m al centro.</li>
              <li>Pulsa iniciar al primer paso y detén el cronómetro al cruzar el centro.</li>
            </ol>
            {agilitySec !== null && (
              <div className="pt-1 flex items-center justify-between text-xs">
                <span className="text-[#8A94A6]">Mejor tiempo registrado</span>
                <span className="font-mono-num text-base font-bold text-[#38BDF8]">
                  {agilitySec.toFixed(2)} s
                </span>
              </div>
            )}
          </div>
        )}

        {/* Precision Stopwatch */}
        <div className="bg-[#0F131A] rounded-3xl p-5 flex flex-col items-center gap-4 ring-1 ring-white/[0.06]">
          <div className="font-mono-num text-5xl font-bold tracking-tight text-white">
            {formatTimer(elapsedMs)}
            <span className="text-lg text-[#8A94A6] ml-1">s</span>
          </div>

          <div className="flex items-center gap-3 w-full">
            <button
              type="button"
              onClick={resetTimer}
              className="h-12 w-12 rounded-2xl bg-[#161C26] text-[#8A94A6] hover:text-white flex items-center justify-center transition-colors"
              aria-label="Reiniciar cronómetro"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleToggleTimer}
              className={`flex-1 h-12 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                running
                  ? 'bg-[#FF4D4F] text-white'
                  : 'bg-[#1D2636] text-[#C8FF00] hover:bg-[#243044]'
              }`}
            >
              {running ? (
                <>
                  <Square className="w-4 h-4 fill-current" /> Detener y registrar
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" /> Iniciar cronómetro
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="pt-2 flex gap-3">
        {stage === 'vertical_jump' ? (
          <button
            type="button"
            onClick={() => {
              resetTimer();
              setStage('agility_5_10_5');
            }}
            className="w-full h-14 rounded-2xl bg-[#C8FF00] text-[#07090D] font-bold text-sm tracking-tight active:scale-[0.98] transition-transform"
          >
            Siguiente: Test 5-10-5
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              onComplete({
                vertical_jump_cm: verticalJumpCm ? Number(verticalJumpCm) : null,
                sprint_10m_sec: null,
                agility_test_sec: agilitySec ?? 4.85,
                is_manual_entry: false,
              })
            }
            className="w-full h-14 rounded-2xl bg-[#C8FF00] text-[#07090D] font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <Check className="w-5 h-5" /> Guardar evaluación y crear plan
          </button>
        )}
      </div>
    </div>
  );
}
