import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, TrendingUp, Trophy, Zap } from 'lucide-react';
import type { AnalyticsHistory } from '../../lib/storage';
import { formatLocalDate } from '../../services/workoutEngine';
import type { Benchmark } from '../../types';

interface ProgressDashboardProps {
  benchmarks: Benchmark[];
  history: AnalyticsHistory;
  onAddBenchmark: (bm: Omit<Benchmark, 'id' | 'user_id'>) => void;
}

export function ProgressDashboard({
  benchmarks,
  history,
  onAddBenchmark,
}: ProgressDashboardProps) {
  const exerciseNames = useMemo(() => {
    const set = new Set(history.exerciseLogs.map((l) => l.exerciseName));
    return Array.from(set);
  }, [history.exerciseLogs]);

  const [selectedExercise, setSelectedExercise] = useState(exerciseNames[0] || '');
  const [showAddBm, setShowAddBm] = useState(false);

  const latestBm = benchmarks[benchmarks.length - 1];
  const prevBm = benchmarks.length > 1 ? benchmarks[benchmarks.length - 2] : null;

  const [jumpInput, setJumpInput] = useState(String(latestBm?.vertical_jump_cm ?? 48));
  const [sprintInput, setSprintInput] = useState(String(latestBm?.sprint_10m_sec ?? 1.85));
  const [agilityInput, setAgilityInput] = useState(String(latestBm?.agility_test_sec ?? 4.68));

  const exerciseSeries = useMemo(() => {
    const target = selectedExercise || exerciseNames[0];
    return history.exerciseLogs
      .filter((l) => l.exerciseName === target)
      .map((l) => ({
        date: l.date.slice(5),
        weightKg: l.weightKg,
        reps: l.reps,
        power: l.estimatedPowerIndex,
      }));
  }, [history.exerciseLogs, selectedExercise, exerciseNames]);

  const jumpSeries = useMemo(
    () =>
      benchmarks
        .filter((b) => b.vertical_jump_cm != null)
        .map((b) => ({
          date: b.date.slice(5),
          jump: b.vertical_jump_cm,
          agility: b.agility_test_sec,
        })),
    [benchmarks]
  );

  const jumpDelta =
    latestBm?.vertical_jump_cm != null && prevBm?.vertical_jump_cm != null
      ? Number((latestBm.vertical_jump_cm - prevBm.vertical_jump_cm).toFixed(1))
      : null;

  const handleSaveBenchmark = (e: React.FormEvent) => {
    e.preventDefault();
    onAddBenchmark({
      date: formatLocalDate(new Date()),
      vertical_jump_cm: jumpInput ? Number(jumpInput) : null,
      sprint_10m_sec: sprintInput ? Number(sprintInput) : null,
      agility_test_sec: agilityInput ? Number(agilityInput) : null,
      is_manual_entry: true,
    });
    setShowAddBm(false);
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#C8FF00]">
            Analítica de Rendimiento
          </span>
          <h1 className="font-display text-2xl font-bold mt-0.5">Progreso Atlético</h1>
        </div>

        <button
          type="button"
          onClick={() => setShowAddBm((v) => !v)}
          className="h-10 px-3.5 rounded-xl bg-[#C8FF00] text-[#07090D] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform"
        >
          <Plus className="w-4 h-4" /> Test
        </button>
      </div>

      {/* Add Benchmark Form */}
      {showAddBm && (
        <form
          onSubmit={handleSaveBenchmark}
          className="bg-[#0F131A] rounded-3xl p-4 ring-1 ring-[#C8FF00]/30 space-y-3"
        >
          <div className="text-xs font-bold text-[#C8FF00]">Registrar nueva marca</div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] text-[#8A94A6] block mb-1">Salto (cm)</label>
              <input
                type="number"
                step="0.5"
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                className="w-full h-10 rounded-xl bg-[#161C26] px-2.5 font-mono-num text-sm font-bold text-white outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-[#8A94A6] block mb-1">10m (s)</label>
              <input
                type="number"
                step="0.01"
                value={sprintInput}
                onChange={(e) => setSprintInput(e.target.value)}
                className="w-full h-10 rounded-xl bg-[#161C26] px-2.5 font-mono-num text-sm font-bold text-white outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-[#8A94A6] block mb-1">5-10-5 (s)</label>
              <input
                type="number"
                step="0.01"
                value={agilityInput}
                onChange={(e) => setAgilityInput(e.target.value)}
                className="w-full h-10 rounded-xl bg-[#161C26] px-2.5 font-mono-num text-sm font-bold text-white outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#C8FF00] text-[#07090D] font-bold text-xs"
          >
            Guardar marca de hoy
          </button>
        </form>
      )}

      {/* KPI Benchmarks Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-[#0F131A] rounded-2xl p-3.5 ring-1 ring-white/[0.06]">
          <div className="text-[10px] text-[#8A94A6] uppercase font-semibold">Salto CMJ</div>
          <div className="font-mono-num text-xl font-bold text-[#C8FF00] mt-1">
            {latestBm?.vertical_jump_cm ?? '—'}
            <span className="text-xs font-normal text-[#8A94A6] ml-0.5">cm</span>
          </div>
          {jumpDelta !== null && (
            <div className="text-[10px] font-mono-num text-[#34D399] mt-0.5">
              {jumpDelta >= 0 ? `+${jumpDelta}` : jumpDelta} cm
            </div>
          )}
        </div>

        <div className="bg-[#0F131A] rounded-2xl p-3.5 ring-1 ring-white/[0.06]">
          <div className="text-[10px] text-[#8A94A6] uppercase font-semibold">Sprint 10m</div>
          <div className="font-mono-num text-xl font-bold text-[#38BDF8] mt-1">
            {latestBm?.sprint_10m_sec ?? '—'}
            <span className="text-xs font-normal text-[#8A94A6] ml-0.5">s</span>
          </div>
          <div className="text-[10px] text-[#8A94A6] mt-0.5">Aceleración</div>
        </div>

        <div className="bg-[#0F131A] rounded-2xl p-3.5 ring-1 ring-white/[0.06]">
          <div className="text-[10px] text-[#8A94A6] uppercase font-semibold">5-10-5 COD</div>
          <div className="font-mono-num text-xl font-bold text-white mt-1">
            {latestBm?.agility_test_sec ?? '—'}
            <span className="text-xs font-normal text-[#8A94A6] ml-0.5">s</span>
          </div>
          <div className="text-[10px] text-[#8A94A6] mt-0.5">Agilidad</div>
        </div>
      </div>

      {/* Chart 1: Vertical Jump Benchmark Trend */}
      <div className="bg-[#0F131A] rounded-3xl p-4 ring-1 ring-white/[0.06] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#C8FF00]" />
            <h2 className="text-sm font-bold">Evolución Salto Vertical (cm)</h2>
          </div>
          <span className="text-[11px] text-[#8A94A6]">Benchmarks</span>
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={jumpSeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="voltGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#C8FF00" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#C8FF00" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: '#8A94A6', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis domain={['dataMin - 3', 'dataMax + 2']} tick={{ fill: '#8A94A6', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121822',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="jump"
                name="Salto (cm)"
                stroke="#C8FF00"
                strokeWidth={2.5}
                fill="url(#voltGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 2: Exercise Load / Power Progression */}
      <div className="bg-[#0F131A] rounded-3xl p-4 ring-1 ring-white/[0.06] space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="text-sm font-bold">Progresión por Ejercicio Clave</h2>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {exerciseNames.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedExercise(name)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold shrink-0 transition-all ${
                (selectedExercise || exerciseNames[0]) === name
                  ? 'bg-[#38BDF8] text-[#07090D]'
                  : 'bg-[#161C26] text-[#8A94A6]'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={exerciseSeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="cyanGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: '#8A94A6', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#8A94A6', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121822',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="weightKg"
                name="Carga (kg)"
                stroke="#38BDF8"
                strokeWidth={2}
                fill="url(#cyanGrad)"
              />
              <Line
                type="monotone"
                dataKey="power"
                name="Índice Potencia"
                stroke="#C8FF00"
                strokeWidth={2}
                dot={{ r: 3, fill: '#C8FF00' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 3: Weekly Load vs Fatigue (RPE) */}
      <div className="bg-[#0F131A] rounded-3xl p-4 ring-1 ring-white/[0.06] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#FF4D4F]" />
            <h2 className="text-sm font-bold">Carga Semanal vs Fatiga (RPE)</h2>
          </div>
          <span className="text-[10px] text-[#8A94A6]">Barras: Carga · Línea: RPE</span>
        </div>

        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={history.weeklyLoad} margin={{ top: 8, right: -16, left: -24, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="week" tick={{ fill: '#8A94A6', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fill: '#8A94A6', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 10]} tick={{ fill: '#FF4D4F', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121822',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="loadVolume"
                name="Carga semanal"
                fill="#1E293B"
                radius={[8, 8, 0, 0]}
                barSize={26}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgFatigue"
                name="Fatiga RPE"
                stroke="#FF4D4F"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#FF4D4F' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
