import { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Info,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { playSetCompleteChime, unlockAudioEngine } from '../../lib/audio';
import { resolveExerciseMedia } from '../../services/exerciseDbService';
import type { WorkoutExercise, WorkoutPlan } from '../../types';
import { RestTimerOverlay } from './RestTimerOverlay';

interface SessionPlayerProps {
  plan: WorkoutPlan;
  onUpdatePlan: (updated: WorkoutPlan) => void;
  onSubstituteEquipment: (planId: string, workoutExerciseId: string) => Promise<void>;
  onFinishSession: (planId: string, fatigueScore: number) => void;
  onExit: () => void;
}

const RPE_LABELS: Record<number, string> = {
  1: 'Muy suave · Recuperación',
  2: 'Suave · Activación ligera',
  3: 'Moderado-bajo · Fresco',
  4: 'Moderado · Buena chispa',
  5: 'Controlado · Estímulo óptimo',
  6: 'Exigente · Alta velocidad',
  7: 'Duro · Fatiga notable',
  8: 'Muy duro · Cerca del límite',
  9: 'Extremo · Máxima exigencia',
  10: 'Agotamiento total',
};

export function SessionPlayer({
  plan,
  onUpdatePlan,
  onSubstituteEquipment,
  onFinishSession,
  onExit,
}: SessionPlayerProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [restState, setRestState] = useState<{ active: boolean; left: number; total: number }>({
    active: false,
    left: 0,
    total: 90,
  });
  const [swapping, setSwapping] = useState(false);
  const [loadingGif, setLoadingGif] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [showCues, setShowCues] = useState(true);
  const [showRpeModal, setShowRpeModal] = useState(false);
  const [rpeScore, setRpeScore] = useState(6);

  const currentExercise: WorkoutExercise | undefined = plan.exercises[activeIdx];

  // Auto-resolve ExerciseDB GIF if not yet present on the active exercise
  useEffect(() => {
    if (!currentExercise) return;
    setImgError(false);
    if (currentExercise.exercise.video_url) return;

    let cancelled = false;
    setLoadingGif(true);
    resolveExerciseMedia(currentExercise.exercise)
      .then((media) => {
        if (cancelled || !media.video_url) return;
        const nextExercises = plan.exercises.map((ex, i) =>
          i === activeIdx
            ? {
                ...ex,
                exercise: {
                  ...ex.exercise,
                  video_url: media.video_url,
                  external_exercise_id: media.external_exercise_id ?? ex.exercise.external_exercise_id,
                },
              }
            : ex
        );
        onUpdatePlan({ ...plan, exercises: nextExercises });
      })
      .finally(() => {
        if (!cancelled) setLoadingGif(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeIdx, currentExercise?.exercise.id, currentExercise?.exercise.video_url]);

  if (!currentExercise) return null;

  const activeSetIdx = currentExercise.set_logs.findIndex((s) => !s.completed);
  const currentSetNumber = activeSetIdx === -1 ? currentExercise.sets : activeSetIdx + 1;
  const allSetsDoneForExercise = activeSetIdx === -1;

  const currentWeight =
    activeSetIdx !== -1
      ? currentExercise.set_logs[activeSetIdx].weight_kg ?? currentExercise.target_weight_kg ?? 0
      : currentExercise.actual_weight_kg ?? currentExercise.target_weight_kg ?? 0;

  const currentRepsText =
    activeSetIdx !== -1
      ? currentExercise.set_logs[activeSetIdx].reps_or_time
      : currentExercise.actual_reps || currentExercise.reps_or_time;

  const totalSetsPlan = plan.exercises.reduce((sum, e) => sum + e.sets, 0);
  const completedSetsPlan = plan.exercises.reduce(
    (sum, e) => sum + e.set_logs.filter((s) => s.completed).length,
    0
  );
  const overallProgress = totalSetsPlan > 0 ? Math.round((completedSetsPlan / totalSetsPlan) * 100) : 0;

  const updateCurrentSetField = (field: 'weight_kg' | 'reps_or_time', value: number | string | null) => {
    const targetSet = activeSetIdx === -1 ? currentExercise.set_logs.length - 1 : activeSetIdx;
    const updatedExercises = plan.exercises.map((ex, idx) => {
      if (idx !== activeIdx) return ex;
      const nextLogs = ex.set_logs.map((log, sIdx) =>
        sIdx >= targetSet ? { ...log, [field]: value } : log
      );
      return {
        ...ex,
        set_logs: nextLogs,
        actual_weight_kg: field === 'weight_kg' ? (value as number | null) : ex.actual_weight_kg,
        actual_reps: field === 'reps_or_time' ? String(value) : ex.actual_reps,
      };
    });
    onUpdatePlan({ ...plan, exercises: updatedExercises });
  };

  const handleCompleteSet = () => {
    unlockAudioEngine();
    playSetCompleteChime(soundEnabled);

    if (allSetsDoneForExercise) {
      if (activeIdx < plan.exercises.length - 1) {
        setActiveIdx((i) => i + 1);
      } else {
        setShowRpeModal(true);
      }
      return;
    }

    const updatedExercises = plan.exercises.map((ex, idx) => {
      if (idx !== activeIdx) return ex;
      const nextLogs = ex.set_logs.map((log, sIdx) =>
        sIdx === activeSetIdx ? { ...log, completed: true } : log
      );
      const isNowAllDone = nextLogs.every((l) => l.completed);
      return {
        ...ex,
        set_logs: nextLogs,
        completed: isNowAllDone,
        actual_weight_kg: nextLogs[activeSetIdx].weight_kg,
        actual_reps: nextLogs[activeSetIdx].reps_or_time,
      };
    });

    const updatedPlan = { ...plan, exercises: updatedExercises };
    onUpdatePlan(updatedPlan);

    const isWholeWorkoutFinished = updatedExercises.every((e) => e.completed);
    if (isWholeWorkoutFinished) {
      setRestState({ active: false, left: 0, total: currentExercise.rest_seconds });
      setShowRpeModal(true);
    } else {
      setRestState({
        active: true,
        left: currentExercise.rest_seconds,
        total: currentExercise.rest_seconds,
      });
    }
  };

  const handleSwapNoEquipment = async () => {
    setSwapping(true);
    try {
      await onSubstituteEquipment(plan.id, currentExercise.id);
    } finally {
      setSwapping(false);
    }
  };

  const adjustReps = (delta: number) => {
    const match = currentRepsText.match(/^(\d+)(.*)$/);
    if (!match) return;
    const nextVal = Math.max(1, Number(match[1]) + delta);
    updateCurrentSetField('reps_or_time', `${nextVal}${match[2]}`);
  };

  const isWeighted = currentExercise.exercise.required_equipment !== 'body weight';

  return (
    <div className="min-h-dvh bg-[#07090D] text-[#F5F7FA] flex flex-col max-w-[440px] mx-auto px-4 pt-4 pb-32 safe-pt">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <button
          type="button"
          onClick={onExit}
          className="h-10 w-10 rounded-xl bg-[#0F131A] text-[#A3AEBF] flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Salir de sesión"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex-1 text-center">
          <div className="text-[11px] font-semibold text-[#8A94A6] truncate">{plan.title}</div>
          <div className="mt-1 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#C8FF00] transition-all duration-300"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          className={`h-10 w-10 rounded-xl flex items-center justify-center transition-colors ${
            soundEnabled ? 'bg-[#C8FF00]/15 text-[#C8FF00]' : 'bg-[#0F131A] text-[#8A94A6]'
          }`}
          aria-label="Sonido"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      {/* Exercise Stepper Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-3">
        {plan.exercises.map((ex, idx) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => setActiveIdx(idx)}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono-num font-bold shrink-0 flex items-center gap-1.5 transition-all ${
              idx === activeIdx
                ? 'bg-[#C8FF00] text-[#07090D]'
                : ex.completed
                  ? 'bg-[#34D399]/15 text-[#34D399]'
                  : 'bg-[#0F131A] text-[#8A94A6]'
            }`}
          >
            {ex.completed && <Check className="w-3 h-3 stroke-[3]" />}
            <span>E{idx + 1}</span>
          </button>
        ))}
      </div>

      {/* Looping GIF / Visual Demonstration Container */}
      <div className="relative rounded-3xl overflow-hidden bg-[#0F131A] ring-1 ring-white/[0.06] aspect-[16/11] flex items-center justify-center mb-4">
        {currentExercise.exercise.video_url && !imgError ? (
          <img
            src={currentExercise.exercise.video_url}
            alt={currentExercise.exercise.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-contain bg-[#111620]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 p-6 text-center">
            {loadingGif ? (
              <>
                <Loader2 className="w-7 h-7 text-[#C8FF00] animate-spin" />
                <span className="text-xs text-[#8A94A6]">
                  Cargando demostración desde ExerciseDB...
                </span>
              </>
            ) : (
              <>
                <div className="relative w-14 h-14 rounded-2xl bg-[#C8FF00]/12 text-[#C8FF00] flex items-center justify-center">
                  <Activity className="w-7 h-7" />
                  <span className="absolute inset-0 rounded-2xl ring-2 ring-[#C8FF00]/40 animate-pulse-ring" />
                </div>
                <span className="text-xs font-semibold text-white">
                  {currentExercise.exercise.name}
                </span>
                <span className="text-[11px] text-[#8A94A6]">
                  Ejecución explosiva · Máxima intención de velocidad
                </span>
              </>
            )}
          </div>
        )}

        {/* Top-left badge */}
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#07090D]/80 backdrop-blur-md text-[10px] font-bold uppercase tracking-wider text-[#C8FF00]">
          {currentExercise.exercise.required_equipment === 'body weight'
            ? 'Peso corporal'
            : currentExercise.exercise.required_equipment}
        </span>

        {/* Top-right discreet "No tengo este material" */}
        {currentExercise.exercise.required_equipment !== 'body weight' && (
          <button
            type="button"
            disabled={swapping}
            onClick={handleSwapNoEquipment}
            className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-[#07090D]/85 backdrop-blur-md text-[11px] font-semibold text-[#D0D7E2] hover:text-[#C8FF00] ring-1 ring-white/10 flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${swapping ? 'animate-spin text-[#C8FF00]' : ''}`} />
            {swapping ? 'Buscando sustituto...' : 'No tengo este material'}
          </button>
        )}
      </div>

      {/* Exercise Title & Substitution Note */}
      <div className="space-y-2 mb-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="font-display text-xl font-bold leading-snug">
            {currentExercise.exercise.name}
          </h1>
          <button
            type="button"
            onClick={() => setShowCues((v) => !v)}
            className="h-8 w-8 rounded-lg bg-[#0F131A] text-[#8A94A6] flex items-center justify-center shrink-0"
            aria-label="Mostrar claves técnicas"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>

        {currentExercise.substitution_note && (
          <div className="text-[11px] text-[#C8FF00] bg-[#C8FF00]/10 rounded-xl px-3 py-2">
            {currentExercise.substitution_note}
          </div>
        )}

        {/* 3 Key Execution Cues */}
        {showCues && currentExercise.exercise.execution_cues.length > 0 && (
          <div className="bg-[#0F131A] rounded-2xl p-3.5 ring-1 ring-white/[0.05] space-y-1.5">
            {currentExercise.exercise.execution_cues.slice(0, 3).map((cue, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs text-[#B4BECE] leading-snug">
                <span className="font-mono-num text-[10px] font-bold text-[#C8FF00] mt-0.5">
                  0{idx + 1}
                </span>
                <span>{cue}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Set Pills */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        {currentExercise.set_logs.map((log, idx) => {
          const isCurrent = idx === activeSetIdx;
          return (
            <div
              key={log.set_number}
              className={`rounded-2xl py-2.5 px-2 text-center transition-all ${
                log.completed
                  ? 'bg-[#34D399]/15 text-[#34D399] ring-1 ring-[#34D399]/30'
                  : isCurrent
                    ? 'bg-[#161E2B] text-white ring-1 ring-[#C8FF00]'
                    : 'bg-[#0F131A] text-[#8A94A6]'
              }`}
            >
              <div className="text-[10px] font-semibold opacity-75">Serie {log.set_number}</div>
              <div className="font-mono-num text-xs font-bold mt-0.5">
                {log.completed ? '✓ Hecha' : log.reps_or_time}
              </div>
            </div>
          );
        })}
      </div>

      {/* Thumb-Zone Quick Input Controls */}
      <div className="bg-[#0F131A] rounded-3xl p-4 ring-1 ring-white/[0.06] space-y-4 mt-auto">
        <div className={`grid gap-3 ${isWeighted ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {isWeighted && (
            <div className="bg-[#07090D] rounded-2xl p-3 space-y-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[#8A94A6] font-semibold">
                Carga (kg)
              </span>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => updateCurrentSetField('weight_kg', Math.max(0, currentWeight - 2))}
                  className="w-10 h-10 rounded-xl bg-[#161C26] text-white flex items-center justify-center active:scale-90 transition-transform"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono-num text-xl font-bold text-white">{currentWeight}</span>
                <button
                  type="button"
                  onClick={() => updateCurrentSetField('weight_kg', currentWeight + 2)}
                  className="w-10 h-10 rounded-xl bg-[#161C26] text-white flex items-center justify-center active:scale-90 transition-transform"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="bg-[#07090D] rounded-2xl p-3 space-y-1.5">
            <span className="text-[10px] uppercase tracking-wider text-[#8A94A6] font-semibold">
              Repeticiones / Tiempo
            </span>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => adjustReps(-1)}
                className="w-10 h-10 rounded-xl bg-[#161C26] text-white flex items-center justify-center active:scale-90 transition-transform"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-mono-num text-xl font-bold text-[#C8FF00]">
                {currentRepsText}
              </span>
              <button
                type="button"
                onClick={() => adjustReps(1)}
                className="w-10 h-10 rounded-xl bg-[#161C26] text-white flex items-center justify-center active:scale-90 transition-transform"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Primary One-Hand Action Row */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={activeIdx === 0}
            onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
            className="h-14 w-12 rounded-2xl bg-[#161C26] text-[#A3AEBF] disabled:opacity-30 flex items-center justify-center shrink-0"
            aria-label="Ejercicio anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleCompleteSet}
            className="flex-1 h-14 rounded-2xl bg-[#C8FF00] text-[#07090D] font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform shadow-[0_8px_28px_rgba(200,255,0,0.2)]"
          >
            <Check className="w-5 h-5 stroke-[2.5]" />
            {allSetsDoneForExercise
              ? activeIdx < plan.exercises.length - 1
                ? 'Siguiente ejercicio'
                : 'Cerrar sesión y evaluar RPE'
              : `Completar serie ${currentSetNumber}/${currentExercise.sets}`}
          </button>

          <button
            type="button"
            disabled={activeIdx === plan.exercises.length - 1}
            onClick={() => setActiveIdx((i) => Math.min(plan.exercises.length - 1, i + 1))}
            className="h-14 w-12 rounded-2xl bg-[#161C26] text-[#A3AEBF] disabled:opacity-30 flex items-center justify-center shrink-0"
            aria-label="Siguiente ejercicio"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowRpeModal(true)}
          className="w-full py-1 text-[11px] font-medium text-[#8A94A6] hover:text-white transition-colors"
        >
          Finalizar entrenamiento ahora
        </button>
      </div>

      {/* Required ExerciseDB Attribution Footer */}
      <footer className="pt-4 text-center">
        <p className="text-[10px] text-[#5F6A7D] tracking-wide">
          Exercise media powered by AscendAPI / ExerciseDB
        </p>
      </footer>

      {/* Floating Rest Timer */}
      {restState.active && (
        <RestTimerOverlay
          secondsLeft={restState.left}
          totalSeconds={restState.total}
          soundEnabled={soundEnabled}
          onAdjust={(delta) =>
            setRestState((prev) => {
              const nextLeft = Math.max(5, prev.left + delta);
              return { ...prev, left: nextLeft, total: Math.max(prev.total, nextLeft) };
            })
          }
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onSkip={() => setRestState((prev) => ({ ...prev, active: false, left: 0 }))}
          onTick={() =>
            setRestState((prev) => ({ ...prev, left: Math.max(0, prev.left - 1) }))
          }
          onComplete={() => setRestState((prev) => ({ ...prev, active: false, left: 0 }))}
        />
      )}

      {/* Session Closing RPE Slider Modal */}
      {showRpeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-[420px] bg-[#0F131A] rounded-3xl p-6 ring-1 ring-white/10 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#C8FF00]">
                <Flame className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-wider">Cierre de sesión</span>
              </div>
              <button
                type="button"
                onClick={() => setShowRpeModal(false)}
                className="w-8 h-8 rounded-lg bg-white/5 text-[#8A94A6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold">¿Cómo sientes la fatiga (RPE)?</h2>
              <p className="text-xs text-[#8A94A6] mt-1">
                Usamos este dato para calibrar tu carga semanal y prevenir sobrecargas.
              </p>
            </div>

            <div className="bg-[#07090D] rounded-2xl p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="font-mono-num text-5xl font-bold text-[#C8FF00]">
                  {rpeScore}
                  <span className="text-base text-[#8A94A6] font-normal">/10</span>
                </span>
                <span className="text-xs font-semibold text-[#D0D7E2] text-right max-w-[190px]">
                  {RPE_LABELS[rpeScore]}
                </span>
              </div>

              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={rpeScore}
                onChange={(e) => setRpeScore(Number(e.target.value))}
                className="w-full accent-[#C8FF00] h-2 bg-white/10 rounded-lg cursor-pointer"
              />

              <div className="flex justify-between font-mono-num text-[10px] text-[#8A94A6]">
                <span>1 Muy fácil</span>
                <span>5 Óptimo</span>
                <span>10 Máximo</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="bg-[#161C26] rounded-2xl p-3">
                <div className="text-[11px] text-[#8A94A6]">Series hechas</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {completedSetsPlan}/{totalSetsPlan}
                </div>
              </div>
              <div className="bg-[#161C26] rounded-2xl p-3">
                <div className="text-[11px] text-[#8A94A6]">Bloques</div>
                <div className="font-mono-num text-lg font-bold text-[#38BDF8]">
                  {plan.exercises.length}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onFinishSession(plan.id, rpeScore)}
              className="w-full h-14 rounded-2xl bg-[#C8FF00] text-[#07090D] font-bold text-sm active:scale-[0.98] transition-transform"
            >
              Guardar sesión y actualizar progreso
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
