import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarPlus,
  Check,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { isSupabaseConfigured, signInWithGoogleCalendar } from '../../lib/supabase';
import type { CalendarEvent, CalendarSyncResolution, Profile, WorkoutPlan } from '../../types';

interface CalendarSyncSheetProps {
  profile: Profile;
  plans: WorkoutPlan[];
  calendarEvents: CalendarEvent[];
  lastResolution: CalendarSyncResolution | null;
  syncing: boolean;
  onRequestConsent: () => void;
  onSyncNow: () => Promise<void>;
  onAddPersonalEvent: (ev: Omit<CalendarEvent, 'id' | 'isExplodeLab'>) => Promise<void>;
}

export function CalendarSyncSheet({
  profile,
  plans,
  calendarEvents,
  lastResolution,
  syncing,
  onRequestConsent,
  onSyncNow,
  onAddPersonalEvent,
}: CalendarSyncSheetProps) {
  const firstPending = plans.find((p) => p.status !== 'completed') || plans[0];
  const [newSummary, setNewSummary] = useState('Partido amistoso');
  const [newDate, setNewDate] = useState(firstPending?.scheduled_date || new Date().toISOString().slice(0, 10));
  const [newStart, setNewStart] = useState(firstPending?.scheduled_start_time || '18:00');
  const [newEnd, setNewEnd] = useState(firstPending?.scheduled_end_time || '19:15');
  const [showAddForm, setShowAddForm] = useState(false);

  const handleAddConflictTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSummary.trim()) return;
    await onAddPersonalEvent({
      summary: newSummary.trim(),
      date: newDate,
      startTime: newStart,
      endTime: newEnd,
      isSportLoad: /partido|entreno|torneo|match/i.test(newSummary),
    });
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#38BDF8]">
            Google Calendar · Bidireccional
          </span>
          <h1 className="font-display text-2xl font-bold mt-0.5">Agenda Inteligente</h1>
        </div>

        {profile.calendar_sync_approved ? (
          <button
            type="button"
            onClick={onSyncNow}
            disabled={syncing}
            className="h-10 px-3.5 rounded-xl bg-[#161C26] text-[#C8FF00] text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sincronizar
          </button>
        ) : (
          <button
            type="button"
            onClick={onRequestConsent}
            className="h-10 px-3.5 rounded-xl bg-[#C8FF00] text-[#07090D] text-xs font-bold flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" /> Activar
          </button>
        )}
      </div>

      {/* Sync status card */}
      <div className="bg-[#0F131A] rounded-3xl p-4 ring-1 ring-white/[0.06] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                profile.calendar_sync_approved
                  ? 'bg-[#C8FF00]/15 text-[#C8FF00]'
                  : 'bg-white/5 text-[#8A94A6]'
              }`}
            >
              {profile.calendar_sync_approved ? (
                <Check className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="text-sm font-semibold">
                {profile.calendar_sync_approved ? 'Sincronización activa' : 'Pendiente de autorización'}
              </div>
              <div className="text-[11px] text-[#8A94A6]">
                {profile.calendar_sync_approved
                  ? 'Actualización automática activa en cada cambio'
                  : 'Autoriza una sola vez para escribir tus sesiones'}
              </div>
            </div>
          </div>
        </div>

        {isSupabaseConfigured && (
          <button
            type="button"
            onClick={() => signInWithGoogleCalendar()}
            className="w-full h-11 rounded-xl bg-white/[0.05] text-xs font-semibold text-white hover:bg-white/10 transition-colors"
          >
            Conectar cuenta real de Google (OAuth 2.0)
          </button>
        )}

        <div className="flex items-center gap-2 text-[11px] text-[#8A94A6] pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          <span>Solo modificamos eventos con ID de ExplodeLab. Tus eventos personales son intocables.</span>
        </div>
      </div>

      {/* Last conflict resolution alert */}
      {lastResolution &&
        (lastResolution.rescheduledPlans.length > 0 ||
          lastResolution.intensityAdjustments.length > 0) && (
          <div className="bg-[#38BDF8]/10 ring-1 ring-[#38BDF8]/30 rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#38BDF8]">
              <Sparkles className="w-4 h-4" /> Reestructuración automática aplicada
            </div>
            {lastResolution.rescheduledPlans.map((r) => (
              <p key={r.planId} className="text-xs text-[#D0D7E2] leading-relaxed">
                • <strong>{r.title}</strong> movido a {r.newDate} ({r.newTime}): {r.reason}
              </p>
            ))}
            {lastResolution.intensityAdjustments.map((adj) => (
              <p key={adj.planId} className="text-xs text-[#C8FF00] leading-relaxed">
                • <strong>{adj.title}</strong>: {adj.reason}
              </p>
            ))}
          </div>
        )}

      {/* Interactive Conflict Simulator / Personal Event Adder */}
      <div className="bg-[#0F131A] rounded-3xl p-4 ring-1 ring-white/[0.06] space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">Probar detección de conflictos</h2>
            <p className="text-[11px] text-[#8A94A6]">
              Añade un evento personal o partido que pise un entreno para ver la reestructuración automática.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="h-9 w-9 rounded-xl bg-[#161C26] text-[#C8FF00] flex items-center justify-center shrink-0"
          >
            <CalendarPlus className="w-4 h-4" />
          </button>
        </div>

        {showAddForm && (
          <form onSubmit={handleAddConflictTest} className="space-y-3 pt-2">
            <input
              type="text"
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Ej: Partido, Torneo, Cena..."
              className="w-full h-11 rounded-xl bg-[#161C26] px-3 text-sm text-white outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="h-11 rounded-xl bg-[#161C26] px-2.5 text-xs text-white font-mono-num outline-none"
              />
              <input
                type="time"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="h-11 rounded-xl bg-[#161C26] px-2.5 text-xs text-white font-mono-num outline-none"
              />
              <input
                type="time"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className="h-11 rounded-xl bg-[#161C26] px-2.5 text-xs text-white font-mono-num outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#C8FF00] text-[#07090D] font-bold text-xs"
            >
              Guardar evento y detectar conflictos
            </button>
          </form>
        )}
      </div>

      {/* Unified Timeline */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#8A94A6]">
          Eventos de esta semana ({calendarEvents.length})
        </h2>

        {calendarEvents.map((ev) => (
          <div
            key={ev.id}
            className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
              ev.isExplodeLab
                ? 'bg-[#C8FF00]/10 ring-1 ring-[#C8FF00]/30'
                : ev.isSportLoad
                  ? 'bg-[#38BDF8]/10 ring-1 ring-[#38BDF8]/30'
                  : 'bg-[#0F131A] ring-1 ring-white/[0.06]'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold truncate text-white">{ev.summary}</span>
              </div>
              <div className="text-[11px] text-[#8A94A6] font-mono-num mt-0.5">
                {ev.date} · {ev.startTime} - {ev.endTime}
              </div>
            </div>
            <span
              className={`text-[10px] font-bold uppercase px-2 py-1 rounded-lg shrink-0 ${
                ev.isExplodeLab
                  ? 'bg-[#C8FF00] text-[#07090D]'
                  : ev.isSportLoad
                    ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                    : 'bg-white/10 text-[#A3AEBF]'
              }`}
            >
              {ev.isExplodeLab ? 'ExplodeLab' : ev.isSportLoad ? 'Carga Deportiva' : 'Personal'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
