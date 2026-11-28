import { useEffect, useRef } from 'react';
import { Minus, Plus, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { playCountdownTick, playRestCompleteBeep } from '../../lib/audio';

interface RestTimerOverlayProps {
  secondsLeft: number;
  totalSeconds: number;
  soundEnabled: boolean;
  onAdjust: (delta: number) => void;
  onToggleSound: () => void;
  onSkip: () => void;
  onTick: () => void;
  onComplete: () => void;
}

export function RestTimerOverlay({
  secondsLeft,
  totalSeconds,
  soundEnabled,
  onAdjust,
  onToggleSound,
  onSkip,
  onTick,
  onComplete,
}: RestTimerOverlayProps) {
  const completedRef = useRef(false);

  useEffect(() => {
    if (secondsLeft <= 0) {
      if (!completedRef.current) {
        completedRef.current = true;
        playRestCompleteBeep(soundEnabled);
        onComplete();
      }
      return;
    }

    completedRef.current = false;

    if (secondsLeft <= 3) {
      playCountdownTick(soundEnabled);
    }

    const timer = window.setTimeout(() => {
      onTick();
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [secondsLeft, soundEnabled, onTick, onComplete]);

  const progressPct = totalSeconds > 0 ? Math.min(100, (secondsLeft / totalSeconds) * 100) : 0;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${mins}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[408px] bg-[#121822]/95 backdrop-blur-xl rounded-3xl p-4 ring-1 ring-[#C8FF00]/35 shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
      {/* Progress bar */}
      <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden mb-3">
        <div
          className="h-full bg-[#C8FF00] transition-all duration-700 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C8FF00]">
            Descanso activo
          </div>
          <div className="font-mono-num text-3xl font-bold text-white leading-none mt-0.5">
            {formatted}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAdjust(-15)}
            className="h-11 px-3 rounded-xl bg-white/[0.07] text-xs font-mono-num font-bold text-white flex items-center gap-0.5 active:scale-95 transition-transform"
          >
            <Minus className="w-3 h-3" />
            15s
          </button>

          <button
            type="button"
            onClick={() => onAdjust(15)}
            className="h-11 px-3 rounded-xl bg-white/[0.07] text-xs font-mono-num font-bold text-white flex items-center gap-0.5 active:scale-95 transition-transform"
          >
            <Plus className="w-3 h-3" />
            15s
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className={`h-11 w-11 rounded-xl flex items-center justify-center active:scale-95 transition-all ${
              soundEnabled ? 'bg-[#C8FF00]/15 text-[#C8FF00]' : 'bg-white/[0.07] text-[#8A94A6]'
            }`}
            aria-label={soundEnabled ? 'Silenciar aviso sonoro' : 'Activar aviso sonoro'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onSkip}
            className="h-11 w-11 rounded-xl bg-[#C8FF00] text-[#07090D] flex items-center justify-center active:scale-95 transition-transform"
            aria-label="Saltar descanso"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
}
