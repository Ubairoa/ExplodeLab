import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import { formatLocalDate, getWeekDates } from '../../services/workoutEngine';
import type { CalendarEvent, Profile, WorkoutPlan } from '../../types';

interface TodayWeekViewProps {
  profile: Profile;
  plans: WorkoutPlan[];
  calendarEvents: CalendarEvent[];
  regenerating: boolean;
  onStartWorkout: (plan: WorkoutPlan) => void;
  onRegenerateWeek: () => Promise<void>;
  onOpenCalendarConsent: () => void;
  onQuickSwapEquipment: (planId: string, workoutExerciseId: string) => Promise<void>;
}

const DAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const SPORT_LABELS: Record<Profile['sport'], string> = {
  badminton: 'Bádminton',
  football: 'Fútbol',
  basketball: 'Baloncesto',
  other: 'Atleta Funcional',
};

const CATEGORY_BADGES: Record<string, { label: string; cls: string }> = {
  plyometrics: { label: 'Pliometría', cls: 'text-[#C8FF00] bg-[#C8FF00]/12' },
  acceleration: { label: 'Aceleración', cls: 'text-[#38BDF8] bg-[#38BDF8]/12' },
  cod_agility: { label: 'Agilidad / COD', cls: 'text-[#F59E0B] bg-[#F59E0B]/12' },
  explosive_strength: { label: 'Potencia', cls: 'text-[#C084FC] bg-[#C084FC]/12' },
  core: { label: 'Core', cls: 'text-[#34D399] bg-[#34D399]/12' },
};

export function TodayWeekView({
  profile,
  plans,
  calendarEvents,
  regenerating,
  onStartWorkout,
  onRegenerateWeek,
  onOpenCalendarConsent,
  onQuickSwapEquipment,
}: TodayWeekViewProps) {
  const weekDates = getWeekDates();
  const todayStr = formatLocalDate(new Date());

  const defaultSelected =
    plans.find((p) => p.scheduled_date === todayStr)?.scheduled_date ||
    plans.find((p) => p.status !== 'completed')?.scheduled_date ||
    todayStr;

  const [selectedDate, setSelectedDate] = useState<string>(defaultSelected);
  const [swappingId, setSwappingId] = useState<string | null>(null);

  const selectedPlan = plans.find((p) => p.scheduled_date === selectedDate) || null;
  const selectedDayEvents = calendarEvents.filter(
    (ev) => ev.date === selectedDate && !ev.isExplodeLab
  );
  const completedCount = plans.filter((p) => p.status === 'completed').length;

  const handleSwap = async (planId: string, exId: string) => {
    setSwappingId(exId);
    try {
      await onQuickSwapEquipment(planId, exId);
    } finally {
      setSwappingId(null);
    }
  };

  return (
    <div className="space-y-5 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#C8FF00]">
              {SPORT_LABELS[profile.sport]}
            </span>
            <span className="text-white/20">•</span>
            <span className="text-xs text-[#8A94A6] font-mono-num">
              {completedCount}/{plans.length} sesiones
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight mt-0.5">
            Hola, {profile.full_name}
          </h1>
        </div>

        <button
          type="button"
          onClick={onRegenerateWeek}
          disabled={regenerating}
          className="h-10 px-3 rounded-xl bg-[#141A23] text-[#A3AEBF] hover:text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
          title="Regenerar microciclo"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin text-[#C8FF00]' : ''}`} />
          IA
        </button>
      </div>

      {/* Calendar Sync Banner (if not approved yet) */}
      {!profile.calendar_sync_approved && (
        <button
          type="button"
          onClick={onOpenCalendarConsent}
          className="w-full text-left bg-gradient-to-r from-[#38BDF8]/15 to-[#0F131A] ring-1 ring-[#38BDF8]/30 rounded-2xl p-3.5 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Conecta Google Calendar</div>
              <div className="text-[11px] text-[#A3AEBF]">
                Ajusta automáticamente tus entrenos según tus partidos
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-[#38BDF8] shrink-0">Activar</span>
        </button>
      )}

      {/* Weekly Strip Selector */}
      <div className="grid grid-cols-7 gap-1.5">
        {weekDates.map((dateStr, idx) => {
          const dayNum = dateStr.slice(-2);
          const plan = plans.find((p) => p.scheduled_date === dateStr);
          const hasSport = calendarEvents.some(
            (e) => e.date === dateStr && !e.isExplodeLab && e.isSportLoad
          );
          const isSelected = selectedDate === dateStr;
          const isToday = dateStr === todayStr;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => setSelectedDate(dateStr)}
              className={`py-2.5 rounded-2xl flex flex-col items-center gap-1 transition-all ${
                isSelected
                  ? 'bg-[#C8FF00] text-[#07090D]'
                  : isToday
                    ? 'bg-[#17202E] text-white ring-1 ring-white/15'
                    : 'bg-[#0F131A] text-[#8A94A6]'
              }`}
            >
              <span className="text-[10px] font-semibold opacity-80">{DAY_LABELS[idx]}</span>
              <span className="font-mono-num text-sm font-bold">{dayNum}</span>
              <div className="flex items-center gap-1 h-1.5">
                {plan && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected
                        ? 'bg-[#07090D]'
                        : plan.status === 'completed'
                          ? 'bg-[#34D399]'
                          : 'bg-[#C8FF00]'
                    }`}
                  />
                )}
                {hasSport && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-[#07090D]/60' : 'bg-[#38BDF8]'
                    }`}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Day Personal/Match Events */}
      {selectedDayEvents.length > 0 && (
        <div className="space-y-2">
          {selectedDayEvents.map((ev) => (
            <div
              key={ev.id}
              className="rounded-2xl px-4 py-3 bg-[#38BDF8]/10 ring-1 ring-[#38BDF8]/25 flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Flame className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span className="text-xs font-semibold text-white truncate">{ev.summary}</span>
              </div>
              <span className="font-mono-num text-[11px] text-[#38BDF8] shrink-0">
                {ev.startTime}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Selected Workout Card */}
      {selectedPlan ? (
        <div className="space-y-4">
          <div className="bg-[#0F131A] rounded-3xl p-5 ring-1 ring-white/[0.06] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[#8A94A6]">
                    <Clock className="w-3.5 h-3.5" />
                    {selectedPlan.scheduled_start_time} - {selectedPlan.scheduled_end_time}
                  </span>
                  {selectedPlan.status === 'rescheduled' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
                      Reprogramado
                    </span>
                  )}
                  {selectedPlan.status === 'completed' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#34D399]/15 text-[#34D399] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Completado
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-bold leading-snug">
                  {selectedPlan.title}
                </h2>
                <p className="text-xs text-[#8A94A6]">{selectedPlan.focus}</p>
              </div>
            </div>

            {selectedPlan.intensity_adjusted && selectedPlan.adjustment_reason && (
              <div className="rounded-2xl bg-[#38BDF8]/10 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-[#BEE6FD]">
                <Sparkles className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <span>{selectedPlan.adjustment_reason}</span>
              </div>
            )}

            {profile.sensitive_zones.length > 0 && (
              <div className="rounded-2xl bg-[#FF4D4F]/10 px-3.5 py-2 flex items-center gap-2 text-[11px] text-[#FDA4AF]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Volumen e impacto adaptados a tus zonas sensibles.</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => onStartWorkout(selectedPlan)}
              className="w-full h-14 rounded-2xl bg-[#C8FF00] text-[#07090D] font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform shadow-[0_8px_30px_rgba(200,255,0,0.18)]"
            >
              <Play className="w-4 h-4 fill-current" />
              {selectedPlan.status === 'completed'
                ? 'Revisar / Repetir sesión'
                : 'Iniciar entrenamiento'}
            </button>
          </div>

          {/* Exercise Breakdown List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8A94A6]">
                Bloques de la sesión ({selectedPlan.exercises.length})
              </h3>
              <span className="text-[11px] text-[#8A94A6]">
                {selectedPlan.exercises.reduce((acc, e) => acc + e.sets, 0)} series totales
              </span>
            </div>

            {selectedPlan.exercises.map((item, idx) => {
              const badge = CATEGORY_BADGES[item.exercise.category] || {
                label: item.exercise.category,
                cls: 'text-white bg-white/10',
              };
              const isSwapping = swappingId === item.id;

              return (
                <div
                  key={item.id}
                  className="bg-[#0F131A] rounded-2xl p-4 ring-1 ring-white/[0.05] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-[11px] text-[#8A94A6]">
                          0{idx + 1}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-white leading-snug">
                        {item.exercise.name}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-sm font-bold text-[#C8FF00]">
                        {item.sets} × {item.reps_or_time}
                      </div>
                      <div className="font-mono-num text-[11px] text-[#8A94A6]">
                        {item.rest_seconds}s desc.
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#8A94A6] capitalize">
                      Material:{' '}
                      <span className="text-[#D0D7E2]">
                        {item.exercise.required_equipment === 'body weight'
                          ? 'Sin material'
                          : item.exercise.required_equipment}
                      </span>
                    </span>

                    {item.exercise.required_equipment !== 'body weight' && (
                      <button
                        type="button"
                        disabled={isSwapping}
                        onClick={() => handleSwap(selectedPlan.id, item.id)}
                        className="text-[11px] font-medium text-[#8A94A6] hover:text-[#C8FF00] underline underline-offset-4 transition-colors"
                      >
                        {isSwapping ? 'Sustituyendo...' : 'No tengo este material'}
                      </button>
                    )}
                  </div>

                  {item.substitution_note && (
                    <p className="text-[11px] text-[#C8FF00]/90 bg-[#C8FF00]/8 rounded-xl px-3 py-1.5">
                      {item.substitution_note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-[#0F131A] rounded-3xl p-7 text-center ring-1 ring-white/[0.06] space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#161C26] text-[#38BDF8] flex items-center justify-center mx-auto">
            <Zap className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-bold">Día de recuperación / pista</h2>
          <p className="text-xs text-[#8A94A6] leading-relaxed">
            No tienes carga pliométrica programada hoy para maximizar la supercompensación neural. Selecciona un día con punto verde para ver tu próxima sesión.
          </p>
        </div>
      )}
    </div>
  );
}
