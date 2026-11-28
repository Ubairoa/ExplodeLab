import { useEffect, useState } from 'react';
import { BarChart3, Calendar, User, Zap } from 'lucide-react';
import { ProgressDashboard } from './components/analytics/ProgressDashboard';
import { CalendarConsentModal } from './components/calendar/CalendarConsentModal';
import { CalendarSyncSheet } from './components/calendar/CalendarSyncSheet';
import { TodayWeekView } from './components/home/TodayWeekView';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { ProfileView } from './components/profile/ProfileView';
import { SessionPlayer } from './components/workout/SessionPlayer';
import {
  clearAllStoredState,
  createSeedAnalyticsHistory,
  loadStoredState,
  saveStoredState,
  type AnalyticsHistory,
} from './lib/storage';
import {
  createInitialDemoCalendarEvents,
  fetchGoogleCalendarWeek,
  syncPlansWithCalendar,
} from './services/googleCalendarService';
import {
  formatLocalDate,
  generateWeeklyMicrocycle,
  substituteExerciseForMissingEquipment,
} from './services/workoutEngine';
import type {
  Benchmark,
  CalendarEvent,
  CalendarSyncResolution,
  Profile,
  WorkoutPlan,
} from './types';

type TabId = 'today' | 'calendar' | 'progress' | 'profile';

export function App() {
  const [profile, setProfile] = useState<Profile | null>(() =>
    loadStoredState<Profile | null>('PROFILE', null)
  );
  const [plans, setPlans] = useState<WorkoutPlan[]>(() =>
    loadStoredState<WorkoutPlan[]>('PLANS', [])
  );
  const [benchmarks, setBenchmarks] = useState<Benchmark[]>(() =>
    loadStoredState<Benchmark[]>('BENCHMARKS', [])
  );
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() =>
    loadStoredState<CalendarEvent[]>('CALENDAR', [])
  );
  const [analyticsHistory, setAnalyticsHistory] = useState<AnalyticsHistory>(() =>
    loadStoredState<AnalyticsHistory>('WEEKLY_HISTORY', { weeklyLoad: [], exerciseLogs: [] })
  );

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [lastResolution, setLastResolution] = useState<CalendarSyncResolution | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3600);
  };

  // Persist changes automatically
  useEffect(() => {
    saveStoredState('PROFILE', profile);
  }, [profile]);
  useEffect(() => {
    saveStoredState('PLANS', plans);
  }, [plans]);
  useEffect(() => {
    saveStoredState('BENCHMARKS', benchmarks);
  }, [benchmarks]);
  useEffect(() => {
    saveStoredState('CALENDAR', calendarEvents);
  }, [calendarEvents]);
  useEffect(() => {
    saveStoredState('WEEKLY_HISTORY', analyticsHistory);
  }, [analyticsHistory]);

  // Automatic conflict detection polling on app open when Calendar sync is approved
  useEffect(() => {
    if (!profile?.calendar_sync_approved || plans.length === 0) return;
    let cancelled = false;
    (async () => {
      const liveEvents = await fetchGoogleCalendarWeek(null, profile.google_refresh_token);
      const sourceEvents = liveEvents || calendarEvents;
      const result = await syncPlansWithCalendar(plans, sourceEvents, {
        calendarSyncApproved: true,
        refreshToken: profile.google_refresh_token,
      });
      if (cancelled) return;
      if (
        result.resolution.rescheduledPlans.length > 0 ||
        result.resolution.intensityAdjustments.length > 0
      ) {
        setPlans(result.updatedPlans);
        setCalendarEvents(result.updatedCalendarEvents);
        setLastResolution(result.resolution);
        showToast('Calendario sincronizado y conflictos resueltos automáticamente.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile?.calendar_sync_approved]);

  const handleFinishOnboarding = async (
    newProfile: Profile,
    initialBm: {
      vertical_jump_cm: number | null;
      sprint_10m_sec: number | null;
      agility_test_sec: number | null;
      is_manual_entry: boolean;
    } | null
  ) => {
    const initialEvents = createInitialDemoCalendarEvents(newProfile);
    const weeklyPlans = await generateWeeklyMicrocycle(newProfile, initialEvents);

    const todayBm: Benchmark | null = initialBm
      ? {
          id: `bm-${Date.now()}`,
          user_id: newProfile.id,
          date: formatLocalDate(new Date()),
          ...initialBm,
        }
      : null;

    const seeded = createSeedAnalyticsHistory(todayBm);

    setProfile(newProfile);
    setCalendarEvents(initialEvents);
    setPlans(weeklyPlans);
    setBenchmarks(seeded.benchmarks);
    setAnalyticsHistory(seeded.history);
    setConsentModalOpen(true);
  };

  const handleApproveCalendarSync = async () => {
    if (!profile) return;
    setConsentModalOpen(false);
    setSyncingCalendar(true);
    try {
      const updatedProfile: Profile = { ...profile, calendar_sync_approved: true };
      setProfile(updatedProfile);
      const result = await syncPlansWithCalendar(plans, calendarEvents, {
        calendarSyncApproved: true,
        refreshToken: updatedProfile.google_refresh_token,
      });
      setPlans(result.updatedPlans);
      setCalendarEvents(result.updatedCalendarEvents);
      setLastResolution(result.resolution);
      showToast(
        `Semana escrita en Google Calendar (${result.resolution.createdGoogleEvents} entrenos).`
      );
    } finally {
      setSyncingCalendar(false);
    }
  };

  const handleSyncCalendarNow = async () => {
    if (!profile?.calendar_sync_approved) {
      setConsentModalOpen(true);
      return;
    }
    setSyncingCalendar(true);
    try {
      const liveEvents = await fetchGoogleCalendarWeek(null, profile.google_refresh_token);
      const result = await syncPlansWithCalendar(plans, liveEvents || calendarEvents, {
        calendarSyncApproved: true,
        refreshToken: profile.google_refresh_token,
      });
      setPlans(result.updatedPlans);
      setCalendarEvents(result.updatedCalendarEvents);
      setLastResolution(result.resolution);
      const changes =
        result.resolution.rescheduledPlans.length + result.resolution.intensityAdjustments.length;
      showToast(
        changes > 0
          ? `Sincronizado: ${changes} ajuste(s) automático(s) aplicados.`
          : 'Calendario al día sin conflictos.'
      );
    } finally {
      setSyncingCalendar(false);
    }
  };

  const handleAddPersonalCalendarEvent = async (
    ev: Omit<CalendarEvent, 'id' | 'isExplodeLab'>
  ) => {
    const newEv: CalendarEvent = {
      ...ev,
      id: `personal-${Date.now()}`,
      isExplodeLab: false,
    };
    const nextEvents = [...calendarEvents, newEv];

    if (profile?.calendar_sync_approved) {
      const result = await syncPlansWithCalendar(plans, nextEvents, {
        calendarSyncApproved: true,
        refreshToken: profile.google_refresh_token,
      });
      setPlans(result.updatedPlans);
      setCalendarEvents(result.updatedCalendarEvents);
      setLastResolution(result.resolution);
      showToast(
        result.resolution.rescheduledPlans.length > 0
          ? 'Conflicto detectado: entreno movido automáticamente sin tocar tu evento.'
          : 'Evento añadido y carga semanal verificada.'
      );
    } else {
      setCalendarEvents(nextEvents);
      showToast('Evento guardado. Activa Calendar Sync para reajustar conflictos.');
    }
  };

  const handleRegenerateWeek = async () => {
    if (!profile) return;
    setRegenerating(true);
    try {
      const newPlans = await generateWeeklyMicrocycle(profile, calendarEvents);
      if (profile.calendar_sync_approved) {
        const synced = await syncPlansWithCalendar(newPlans, calendarEvents, {
          calendarSyncApproved: true,
          refreshToken: profile.google_refresh_token,
        });
        setPlans(synced.updatedPlans);
        setCalendarEvents(synced.updatedCalendarEvents);
      } else {
        setPlans(newPlans);
      }
      showToast('Nuevo microciclo generado adaptado a tu perfil.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleSubstituteEquipment = async (planId: string, workoutExerciseId: string) => {
    if (!profile) return;
    const plan = plans.find((p) => p.id === planId);
    const targetEx = plan?.exercises.find((e) => e.id === workoutExerciseId);
    if (!plan || !targetEx) return;

    const missingEquipment = targetEx.exercise.required_equipment;
    const nextExcluded = Array.from(new Set([...profile.excluded_equipment, missingEquipment]));
    const updatedProfile: Profile = { ...profile, excluded_equipment: nextExcluded };
    setProfile(updatedProfile);

    const replacement = await substituteExerciseForMissingEquipment(
      targetEx,
      updatedProfile,
      nextExcluded
    );

    setPlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? {
              ...p,
              exercises: p.exercises.map((ex) =>
                ex.id === workoutExerciseId ? replacement : ex
              ),
            }
          : p
      )
    );
    showToast(`"${missingEquipment}" excluido. Ejercicio sustituido al instante.`);
  };

  const handleUpdatePlan = (updated: WorkoutPlan) => {
    setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleFinishSession = (planId: string, fatigueScore: number) => {
    const finishedPlan = plans.find((p) => p.id === planId);
    setPlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? { ...p, status: 'completed', fatigue_score: fatigueScore }
          : p
      )
    );

    if (finishedPlan) {
      const today = formatLocalDate(new Date());
      const completedSets = finishedPlan.exercises.reduce(
        (acc, e) => acc + Math.max(1, e.set_logs.filter((s) => s.completed).length),
        0
      );

      setAnalyticsHistory((prev) => {
        const nextWeekly = [...prev.weeklyLoad];
        if (nextWeekly.length > 0) {
          const last = nextWeekly[nextWeekly.length - 1];
          nextWeekly[nextWeekly.length - 1] = {
            ...last,
            loadVolume: last.loadVolume + completedSets * 3,
            avgFatigue: Number(((last.avgFatigue + fatigueScore) / 2).toFixed(1)),
          };
        }

        const newExerciseLogs = finishedPlan.exercises.slice(0, 2).map((ex) => {
          const weight = ex.actual_weight_kg ?? ex.target_weight_kg ?? 0;
          const repsNum = parseInt(ex.actual_reps || ex.reps_or_time, 10) || 6;
          return {
            date: today,
            exerciseName: ex.exercise.name.split('(')[0].trim().slice(0, 22),
            weightKg: weight,
            reps: repsNum,
            estimatedPowerIndex: Math.min(100, 75 + Math.round(weight * 0.5 + repsNum * 1.5)),
          };
        });

        return {
          weeklyLoad: nextWeekly,
          exerciseLogs: [...prev.exerciseLogs, ...newExerciseLogs],
        };
      });
    }

    setActiveSessionId(null);
    setActiveTab('progress');
    showToast(`Sesión completada · RPE ${fatigueScore}/10 registrado.`);
  };

  const handleAddBenchmark = (bm: Omit<Benchmark, 'id' | 'user_id'>) => {
    if (!profile) return;
    setBenchmarks((prev) => [
      ...prev,
      {
        ...bm,
        id: `bm-${Date.now()}`,
        user_id: profile.id,
      },
    ]);
    showToast('Nueva marca atlética registrada.');
  };

  const handleRemoveExcluded = (item: string) => {
    if (!profile) return;
    setProfile({
      ...profile,
      excluded_equipment: profile.excluded_equipment.filter((e) => e !== item),
    });
  };

  const handleResetApp = () => {
    clearAllStoredState();
    setProfile(null);
    setPlans([]);
    setBenchmarks([]);
    setCalendarEvents([]);
    setActiveSessionId(null);
    setActiveTab('today');
  };

  // Render Onboarding if not completed
  if (!profile || !profile.onboarding_completed) {
    return <OnboardingFlow onFinish={handleFinishOnboarding} />;
  }

  // Render Active Session Player full-screen
  const activeSessionPlan = activeSessionId
    ? plans.find((p) => p.id === activeSessionId) || null
    : null;

  if (activeSessionPlan) {
    return (
      <SessionPlayer
        plan={activeSessionPlan}
        onUpdatePlan={handleUpdatePlan}
        onSubstituteEquipment={handleSubstituteEquipment}
        onFinishSession={handleFinishSession}
        onExit={() => setActiveSessionId(null)}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-[#07090D] text-[#F5F7FA]">
      <div className="max-w-[440px] mx-auto px-5 pt-5 safe-pt min-h-dvh relative">
        {activeTab === 'today' && (
          <TodayWeekView
            profile={profile}
            plans={plans}
            calendarEvents={calendarEvents}
            regenerating={regenerating}
            onStartWorkout={(plan) => setActiveSessionId(plan.id)}
            onRegenerateWeek={handleRegenerateWeek}
            onOpenCalendarConsent={() => setConsentModalOpen(true)}
            onQuickSwapEquipment={handleSubstituteEquipment}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarSyncSheet
            profile={profile}
            plans={plans}
            calendarEvents={calendarEvents}
            lastResolution={lastResolution}
            syncing={syncingCalendar}
            onRequestConsent={() => setConsentModalOpen(true)}
            onSyncNow={handleSyncCalendarNow}
            onAddPersonalEvent={handleAddPersonalCalendarEvent}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressDashboard
            benchmarks={benchmarks}
            history={analyticsHistory}
            onAddBenchmark={handleAddBenchmark}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={profile}
            onRemoveExcludedEquipment={handleRemoveExcluded}
            onResetApp={handleResetApp}
          />
        )}
      </div>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-[408px] bg-[#161E2B]/95 backdrop-blur-xl text-xs font-semibold text-white px-4 py-3 rounded-2xl ring-1 ring-[#C8FF00]/40 shadow-2xl text-center">
          {toast}
        </div>
      )}

      {/* One-Time Explicit Google Calendar Consent Modal */}
      <CalendarConsentModal
        open={consentModalOpen}
        onApprove={handleApproveCalendarSync}
        onDismiss={() => setConsentModalOpen(false)}
      />

      {/* One-Hand Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex justify-center px-4 pb-3 safe-pb pointer-events-none">
        <div className="pointer-events-auto w-full max-w-[416px] bg-[#0F131A]/90 backdrop-blur-xl rounded-3xl p-1.5 ring-1 ring-white/[0.08] grid grid-cols-4 gap-1 shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
          {[
            { id: 'today' as TabId, label: 'Hoy', icon: Zap },
            { id: 'calendar' as TabId, label: 'Agenda', icon: Calendar },
            { id: 'progress' as TabId, label: 'Progreso', icon: BarChart3 },
            { id: 'profile' as TabId, label: 'Perfil', icon: User },
          ].map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`h-13 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all ${
                  active
                    ? 'bg-[#C8FF00] text-[#07090D]'
                    : 'text-[#8A94A6] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-bold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
