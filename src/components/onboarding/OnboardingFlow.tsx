import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  Gauge,
  ShieldAlert,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';
import type { EquipmentTier, Profile, SensitiveZone, SportType } from '../../types';
import { GuidedPhysicalTest } from './GuidedPhysicalTest';

interface OnboardingFlowProps {
  onFinish: (
    profile: Profile,
    initialBenchmark: {
      vertical_jump_cm: number | null;
      sprint_10m_sec: number | null;
      agility_test_sec: number | null;
      is_manual_entry: boolean;
    } | null
  ) => Promise<void>;
}

const SPORTS: Array<{ id: SportType; label: string; subtitle: string }> = [
  { id: 'badminton', label: 'Bádminton', subtitle: 'Primer paso, zancadas y reactividad' },
  { id: 'football', label: 'Fútbol', subtitle: 'Aceleración 0-10m y cambios de dirección' },
  { id: 'basketball', label: 'Baloncesto', subtitle: 'Salto vertical y agilidad defensiva' },
  { id: 'other', label: 'Otro deporte', subtitle: 'Potencia, sprint y atletismo funcional' },
];

const WEEKDAYS = [
  { id: 1, short: 'L' },
  { id: 2, short: 'M' },
  { id: 3, short: 'X' },
  { id: 4, short: 'J' },
  { id: 5, short: 'V' },
  { id: 6, short: 'S' },
  { id: 0, short: 'D' },
];

const SENSITIVE_ZONES: Array<{ id: SensitiveZone; label: string }> = [
  { id: 'knees', label: 'Rodillas' },
  { id: 'ankles', label: 'Tobillos' },
  { id: 'lower_back', label: 'Lumbares' },
  { id: 'shoulders', label: 'Hombros' },
  { id: 'hamstrings', label: 'Isquios' },
  { id: 'hips', label: 'Caderas' },
];

const EQUIPMENT_TIERS: Array<{
  id: EquipmentTier;
  title: string;
  desc: string;
  tag: string;
}> = [
  {
    id: 'none',
    title: 'Nada (suelo / pared)',
    desc: 'Peso corporal, pliometría libre y aceleración en pared',
    tag: '0€ · En cualquier sitio',
  },
  {
    id: 'portable',
    title: 'Material básico portátil',
    desc: 'Comba, mini-bandas, banco o escalón',
    tag: 'Mochila deportiva',
  },
  {
    id: 'dumbbells',
    title: 'Mancuernas',
    desc: 'Trabajo balístico y fuerza unilateral explosiva',
    tag: 'Casa / Club',
  },
  {
    id: 'bands',
    title: 'Gomas de resistencia',
    desc: 'Arrancadas resistidas, Pallof press y bisagra explosiva',
    tag: 'Bajo impacto articular',
  },
  {
    id: 'full_gym',
    title: 'Gimnasio completo',
    desc: 'Cajones pliométricos, barras, kettlebells, balón medicinal y trineo',
    tag: 'Máximo arsenal',
  },
];

export function OnboardingFlow({ onFinish }: OnboardingFlowProps) {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1
  const [fullName, setFullName] = useState('Atleta');
  const [weightKg, setWeightKg] = useState(74);
  const [heightCm, setHeightCm] = useState(179);
  const [sport, setSport] = useState<SportType>('badminton');
  const [trainingDays, setTrainingDays] = useState(3);
  const [matchDays, setMatchDays] = useState<number[]>([3, 6]);

  // Step 2
  const [sensitiveZones, setSensitiveZones] = useState<SensitiveZone[]>([]);
  const [injuriesNotes, setInjuriesNotes] = useState('');

  // Step 3
  const [equipmentTier, setEquipmentTier] = useState<EquipmentTier>('portable');

  // Step 4
  const [evalMode, setEvalMode] = useState<'choose' | 'guided' | 'manual'>('choose');
  const [manualJump, setManualJump] = useState('46');
  const [manualSprint, setManualSprint] = useState('1.88');
  const [manualAgility, setManualAgility] = useState('4.72');

  const toggleMatchDay = (dayId: number) => {
    setMatchDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId]
    );
  };

  const toggleSensitiveZone = (zone: SensitiveZone) => {
    setSensitiveZones((prev) =>
      prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone]
    );
  };

  const buildProfile = (): Profile => ({
    id: 'local-athlete',
    full_name: fullName.trim() || 'Atleta',
    weight_kg: weightKg,
    height_cm: heightCm,
    sport,
    training_days_per_week: trainingDays,
    match_days: matchDays,
    equipment_tier: equipmentTier,
    excluded_equipment: [],
    sensitive_zones: sensitiveZones,
    injuries_notes: injuriesNotes.trim(),
    calendar_sync_approved: false,
    onboarding_completed: true,
  });

  const completeOnboarding = async (
    benchmark: {
      vertical_jump_cm: number | null;
      sprint_10m_sec: number | null;
      agility_test_sec: number | null;
      is_manual_entry: boolean;
    } | null
  ) => {
    setSubmitting(true);
    try {
      await onFinish(buildProfile(), benchmark);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#07090D] text-[#F5F7FA] flex flex-col justify-between px-5 pt-6 pb-8 safe-pt safe-pb max-w-[440px] mx-auto">
      {/* Top Progress Header */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#C8FF00] flex items-center justify-center">
              <Zap className="w-4 h-4 text-[#07090D] fill-current" />
            </div>
            <span className="font-display font-bold text-base tracking-tight">ExplodeLab</span>
          </div>
          <span className="font-mono-num text-xs text-[#8A94A6]">Paso {step} / 4</span>
        </div>

        {/* Segmented Progress Bar */}
        <div className="grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={`h-1 rounded-full transition-all duration-300 ${
                idx <= step ? 'bg-[#C8FF00]' : 'bg-white/10'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Step Body */}
      <div className="flex-1 py-6 flex flex-col">
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold leading-tight">
                Tu perfil atlético
              </h1>
              <p className="text-xs text-[#8A94A6] mt-1">
                Diseñamos potencia y velocidad específica para tu deporte, sin relleno de gimnasio tradicional.
              </p>
            </div>

            {/* Name + Biometrics */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-3 bg-[#0F131A] rounded-2xl px-4 py-3 ring-1 ring-white/[0.06]">
                <label className="block text-[11px] text-[#8A94A6] mb-1">Nombre</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Tu nombre"
                  className="w-full bg-transparent text-sm font-semibold text-white outline-none"
                />
              </div>

              <div className="col-span-1.5 bg-[#0F131A] rounded-2xl px-4 py-3 ring-1 ring-white/[0.06] col-span-1">
                <label className="block text-[11px] text-[#8A94A6] mb-1">Peso (kg)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value) || 0)}
                  className="w-full bg-transparent font-mono-num text-lg font-bold text-white outline-none"
                />
              </div>

              <div className="bg-[#0F131A] rounded-2xl px-4 py-3 ring-1 ring-white/[0.06] col-span-1">
                <label className="block text-[11px] text-[#8A94A6] mb-1">Altura (cm)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value) || 0)}
                  className="w-full bg-transparent font-mono-num text-lg font-bold text-white outline-none"
                />
              </div>

              <div className="bg-[#0F131A] rounded-2xl px-4 py-3 ring-1 ring-white/[0.06] col-span-1">
                <label className="block text-[11px] text-[#8A94A6] mb-1">Días/sem</label>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setTrainingDays((d) => Math.max(2, d - 1))}
                    className="w-6 h-6 rounded-lg bg-white/10 text-sm font-bold"
                  >
                    -
                  </button>
                  <span className="font-mono-num text-lg font-bold text-[#C8FF00]">
                    {trainingDays}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTrainingDays((d) => Math.min(6, d + 1))}
                    className="w-6 h-6 rounded-lg bg-white/10 text-sm font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Sport Selector */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#8A94A6]">Deporte principal</label>
              <div className="grid grid-cols-2 gap-2.5">
                {SPORTS.map((s) => {
                  const active = sport === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSport(s.id)}
                      className={`text-left p-3.5 rounded-2xl transition-all ${
                        active
                          ? 'bg-[#C8FF00]/12 ring-1 ring-[#C8FF00]'
                          : 'bg-[#0F131A] ring-1 ring-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-sm font-bold ${active ? 'text-[#C8FF00]' : 'text-white'}`}>
                          {s.label}
                        </span>
                        {active && <Check className="w-4 h-4 text-[#C8FF00]" />}
                      </div>
                      <p className="text-[11px] text-[#8A94A6] mt-1 leading-snug">{s.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Match / Technical Days */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#8A94A6]">
                  Días de partido o entreno técnico
                </label>
                <span className="text-[11px] text-[#38BDF8]">Descarga piernas el día previo</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((day) => {
                  const selected = matchDays.includes(day.id);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => toggleMatchDay(day.id)}
                      className={`h-11 rounded-xl font-mono-num text-xs font-bold transition-all ${
                        selected
                          ? 'bg-[#38BDF8] text-[#07090D]'
                          : 'bg-[#0F131A] text-[#8A94A6] ring-1 ring-white/[0.06]'
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[#FF4D4F] text-xs font-semibold mb-1.5">
                <ShieldAlert className="w-4 h-4" /> Prevención inteligente
              </div>
              <h1 className="font-display text-2xl font-bold leading-tight">
                Historial físico y zonas sensibles
              </h1>
              <p className="text-xs text-[#8A94A6] mt-1">
                Adaptamos el impacto pliométrico y los ángulos de carga para proteger tus articulaciones.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {SENSITIVE_ZONES.map((zone) => {
                const active = sensitiveZones.includes(zone.id);
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => toggleSensitiveZone(zone.id)}
                    className={`h-13 px-4 rounded-2xl flex items-center justify-between text-sm font-semibold transition-all ${
                      active
                        ? 'bg-[#FF4D4F]/15 text-[#FF8586] ring-1 ring-[#FF4D4F]/60'
                        : 'bg-[#0F131A] text-[#D0D7E2] ring-1 ring-white/[0.06]'
                    }`}
                  >
                    <span>{zone.label}</span>
                    {active ? (
                      <AlertTriangle className="w-4 h-4 text-[#FF4D4F]" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-white/15" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="bg-[#0F131A] rounded-2xl p-4 ring-1 ring-white/[0.06]">
              <label className="block text-xs font-medium text-[#8A94A6] mb-2">
                Operaciones o molestias recientes (opcional)
              </label>
              <textarea
                rows={4}
                value={injuriesNotes}
                onChange={(e) => setInjuriesNotes(e.target.value)}
                placeholder="Ej: Esguince de tobillo derecho hace 2 meses, tendinopatía rotuliana leve..."
                className="w-full bg-transparent text-sm text-white placeholder:text-[#556072] outline-none resize-none leading-relaxed"
              />
            </div>

            {sensitiveZones.length === 0 && !injuriesNotes && (
              <div className="flex items-center gap-2 text-xs text-[#8A94A6] bg-[#0F131A]/70 rounded-xl px-3.5 py-2.5">
                <Activity className="w-4 h-4 text-[#C8FF00] shrink-0" />
                <span>Sin restricciones: activaremos pliometría reactiva completa.</span>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[#C8FF00] text-xs font-semibold mb-1.5">
                <Dumbbell className="w-4 h-4" /> Equipamiento real
              </div>
              <h1 className="font-display text-2xl font-bold leading-tight">
                ¿Con qué material entrenas?
              </h1>
              <p className="text-xs text-[#8A94A6] mt-1">
                Si un día te falta algo, podrás sustituir cualquier ejercicio con un toque y lo recordaremos.
              </p>
            </div>

            <div className="space-y-2.5">
              {EQUIPMENT_TIERS.map((tier) => {
                const active = equipmentTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setEquipmentTier(tier.id)}
                    className={`w-full text-left p-4 rounded-2xl transition-all flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#C8FF00]/12 ring-1 ring-[#C8FF00]'
                        : 'bg-[#0F131A] ring-1 ring-white/[0.06]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold ${active ? 'text-[#C8FF00]' : 'text-white'}`}>
                          {tier.title}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.07] text-[#A3AEBF]">
                          {tier.tag}
                        </span>
                      </div>
                      <p className="text-xs text-[#8A94A6] leading-snug">{tier.desc}</p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center ${
                        active ? 'bg-[#C8FF00] text-[#07090D]' : 'bg-white/10'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && evalMode === 'choose' && (
          <div className="space-y-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[#38BDF8] text-xs font-semibold mb-1.5">
                <Gauge className="w-4 h-4" /> Evaluación inicial (Opcional)
              </div>
              <h1 className="font-display text-2xl font-bold leading-tight">
                Establece tu punto de partida
              </h1>
              <p className="text-xs text-[#8A94A6] mt-1">
                Medir tu salto vertical y agilidad nos permite cuantificar tu progreso real semana a semana.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setEvalMode('guided')}
                className="w-full text-left p-5 rounded-3xl bg-gradient-to-br from-[#C8FF00]/15 to-[#0F131A] ring-1 ring-[#C8FF00]/50 space-y-2 active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[#C8FF00]">
                    <Timer className="w-4 h-4" /> Hacer test físico guiado ahora
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#C8FF00]" />
                </div>
                <p className="text-xs text-[#A3AEBF] leading-relaxed">
                  Cronómetro de precisión e instrucciones rápidas para Salto Vertical (CMJ) y Test de Agilidad 5-10-5 (3 min).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setEvalMode('manual')}
                className="w-full text-left p-5 rounded-3xl bg-[#0F131A] ring-1 ring-white/[0.06] space-y-2 active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
                    <Flame className="w-4 h-4 text-[#38BDF8]" /> Introducir mis marcas a mano
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#8A94A6]" />
                </div>
                <p className="text-xs text-[#8A94A6] leading-relaxed">
                  Si ya conoces tu salto vertical, sprint 10m o 5-10-5, regístralos directamente.
                </p>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => completeOnboarding(null)}
                className="w-full p-4 rounded-2xl bg-white/[0.04] text-center text-xs font-semibold text-[#A3AEBF] hover:text-white transition-colors"
              >
                {submitting ? 'Generando tu microciclo...' : 'Empezar en nivel base (saltar por ahora)'}
              </button>
            </div>
          </div>
        )}

        {step === 4 && evalMode === 'guided' && (
          <GuidedPhysicalTest
            onCancel={() => setEvalMode('choose')}
            onComplete={(res) => completeOnboarding(res)}
          />
        )}

        {step === 4 && evalMode === 'manual' && (
          <div className="space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setEvalMode('choose')}
                className="inline-flex items-center gap-2 text-xs text-[#8A94A6] hover:text-white"
              >
                <ArrowLeft className="w-4 h-4" /> Volver
              </button>

              <div>
                <h2 className="font-display text-xl font-bold">Tus marcas actuales</h2>
                <p className="text-xs text-[#8A94A6] mt-1">
                  Deja en blanco cualquier métrica que no conozcas.
                </p>
              </div>

              <div className="space-y-3">
                <div className="bg-[#0F131A] rounded-2xl px-4 py-3.5 ring-1 ring-white/[0.06] flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Salto Vertical (CMJ)</div>
                    <div className="text-[11px] text-[#8A94A6]">Centímetros desde parado</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      inputMode="decimal"
                      value={manualJump}
                      onChange={(e) => setManualJump(e.target.value)}
                      className="w-16 bg-[#161C26] rounded-xl px-2.5 py-2 text-right font-mono-num text-sm font-bold text-white outline-none"
                    />
                    <span className="text-xs text-[#8A94A6]">cm</span>
                  </div>
                </div>

                <div className="bg-[#0F131A] rounded-2xl px-4 py-3.5 ring-1 ring-white/[0.06] flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Sprint 10 metros</div>
                    <div className="text-[11px] text-[#8A94A6]">Aceleración pura</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      inputMode="decimal"
                      value={manualSprint}
                      onChange={(e) => setManualSprint(e.target.value)}
                      className="w-16 bg-[#161C26] rounded-xl px-2.5 py-2 text-right font-mono-num text-sm font-bold text-white outline-none"
                    />
                    <span className="text-xs text-[#8A94A6]">s</span>
                  </div>
                </div>

                <div className="bg-[#0F131A] rounded-2xl px-4 py-3.5 ring-1 ring-white/[0.06] flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Agilidad 5-10-5</div>
                    <div className="text-[11px] text-[#8A94A6]">Pro Agility Shuttle</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      inputMode="decimal"
                      value={manualAgility}
                      onChange={(e) => setManualAgility(e.target.value)}
                      className="w-16 bg-[#161C26] rounded-xl px-2.5 py-2 text-right font-mono-num text-sm font-bold text-white outline-none"
                    />
                    <span className="text-xs text-[#8A94A6]">s</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                completeOnboarding({
                  vertical_jump_cm: manualJump ? Number(manualJump) : null,
                  sprint_10m_sec: manualSprint ? Number(manualSprint) : null,
                  agility_test_sec: manualAgility ? Number(manualAgility) : null,
                  is_manual_entry: true,
                })
              }
              className="w-full h-14 rounded-2xl bg-[#C8FF00] text-[#07090D] font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <Sparkles className="w-4 h-4" />
              {submitting ? 'Diseñando microciclo...' : 'Generar mi microciclo semanal'}
            </button>
          </div>
        )}
      </div>

      {/* Bottom Thumb-Zone Navigation for steps 1-3 */}
      {step < 4 && (
        <div className="flex items-center gap-3 pt-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="h-14 w-14 rounded-2xl bg-[#141A23] text-[#A3AEBF] flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              aria-label="Paso anterior"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setStep((s) => s + 1)}
            className="flex-1 h-14 rounded-2xl bg-[#C8FF00] text-[#07090D] font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            Continuar <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
