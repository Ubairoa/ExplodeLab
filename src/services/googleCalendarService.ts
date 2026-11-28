import { supabase } from '../lib/supabase';
import type { CalendarEvent, CalendarSyncResolution, Profile, WorkoutPlan } from '../types';
import { formatLocalDate, getWeekDates, isSportLoadEvent } from './workoutEngine';

const CANDIDATE_SLOTS = [
  { start: '18:00', end: '18:50' },
  { start: '19:30', end: '20:20' },
  { start: '08:00', end: '08:50' },
  { start: '13:00', end: '13:50' },
  { start: '20:30', end: '21:20' },
];

function overlaps(startA: string, endA: string, startB: string, endB: string): boolean {
  return !(endA <= startB || startA >= endB);
}

export function createInitialDemoCalendarEvents(profile: Profile): CalendarEvent[] {
  const week = getWeekDates();
  const events: CalendarEvent[] = [];

  // Add realistic personal events + match/technical training days from profile
  week.forEach((dateStr, idx) => {
    const weekday = new Date(`${dateStr}T12:00:00`).getDay();
    if (profile.match_days.includes(weekday)) {
      events.push({
        id: `personal-sport-${dateStr}`,
        summary:
          idx >= 4
            ? `Partido oficial (${profile.sport === 'badminton' ? 'Bádminton' : profile.sport === 'football' ? 'Fútbol' : profile.sport === 'basketball' ? 'Baloncesto' : 'Competición'})`
            : 'Entreno técnico en pista',
        date: dateStr,
        startTime: idx >= 4 ? '11:00' : '19:00',
        endTime: idx >= 4 ? '13:00' : '20:30',
        isExplodeLab: false,
        isSportLoad: true,
      });
    }
  });

  // Add a standard personal work/study block on Tuesday evening to show smart slot detection
  events.push({
    id: `personal-work-${week[1]}`,
    summary: 'Reunión / Compromiso personal',
    date: week[1],
    startTime: '17:30',
    endTime: '19:00',
    isExplodeLab: false,
    isSportLoad: false,
  });

  return events;
}

export async function fetchGoogleCalendarWeek(
  accessToken?: string | null,
  refreshToken?: string | null
): Promise<CalendarEvent[] | null> {
  if (!supabase || (!accessToken && !refreshToken)) return null;

  const week = getWeekDates();
  const timeMin = `${week[0]}T00:00:00Z`;
  const timeMax = `${week[6]}T23:59:59Z`;

  try {
    const { data, error } = await supabase.functions.invoke('sync-calendar', {
      body: { action: 'list', accessToken, refreshToken, timeMin, timeMax },
    });
    if (error || !Array.isArray(data?.items)) return null;

    return data.items
      .filter((item: Record<string, unknown>) => Boolean((item.start as Record<string, string>)?.dateTime))
      .map((item: Record<string, unknown>) => {
        const startIso = (item.start as Record<string, string>).dateTime;
        const endIso = (item.end as Record<string, string>).dateTime;
        const startDate = new Date(startIso);
        const endDate = new Date(endIso);
        const summary = String(item.summary || 'Evento');
        const ext = (item.extendedProperties as { private?: Record<string, string> } | undefined)?.private;
        const isExplodeLab = ext?.source === 'explodelab';

        return {
          id: String(item.id),
          summary,
          date: formatLocalDate(startDate),
          startTime: startDate.toTimeString().slice(0, 5),
          endTime: endDate.toTimeString().slice(0, 5),
          isExplodeLab,
          planId: ext?.planId,
          isSportLoad: !isExplodeLab && isSportLoadEvent(summary),
        } satisfies CalendarEvent;
      });
  } catch {
    return null;
  }
}

export async function syncPlansWithCalendar(
  plans: WorkoutPlan[],
  calendarEvents: CalendarEvent[],
  options: {
    calendarSyncApproved: boolean;
    accessToken?: string | null;
    refreshToken?: string | null;
  }
): Promise<{
  updatedPlans: WorkoutPlan[];
  updatedCalendarEvents: CalendarEvent[];
  resolution: CalendarSyncResolution;
}> {
  if (!options.calendarSyncApproved) {
    return {
      updatedPlans: plans,
      updatedCalendarEvents: calendarEvents,
      resolution: {
        rescheduledPlans: [],
        intensityAdjustments: [],
        createdGoogleEvents: 0,
        updatedGoogleEvents: 0,
      },
    };
  }

  const weekDates = getWeekDates();
  const personalEvents = calendarEvents.filter((e) => !e.isExplodeLab);
  const existingAppEvents = new Map(
    calendarEvents.filter((e) => e.isExplodeLab).map((e) => [e.id, e])
  );

  const resolution: CalendarSyncResolution = {
    rescheduledPlans: [],
    intensityAdjustments: [],
    createdGoogleEvents: 0,
    updatedGoogleEvents: 0,
  };

  const sportLoadDates = new Set(
    personalEvents
      .filter((e) => e.isSportLoad || isSportLoadEvent(e.summary))
      .map((e) => e.date)
  );

  const nextPlans: WorkoutPlan[] = [];
  const nextAppEvents: CalendarEvent[] = [];

  for (const plan of plans) {
    let workingPlan: WorkoutPlan = { ...plan };

    // 1. Check if the user moved an ExplodeLab event directly in Google Calendar
    if (workingPlan.google_event_id && existingAppEvents.has(workingPlan.google_event_id)) {
      const moved = existingAppEvents.get(workingPlan.google_event_id)!;
      if (
        moved.date !== workingPlan.scheduled_date ||
        moved.startTime !== workingPlan.scheduled_start_time
      ) {
        resolution.rescheduledPlans.push({
          planId: workingPlan.id,
          title: workingPlan.title,
          oldDate: workingPlan.scheduled_date,
          oldTime: workingPlan.scheduled_start_time,
          newDate: moved.date,
          newTime: moved.startTime,
          reason: 'Evento movido manualmente en Google Calendar',
        });
        workingPlan = {
          ...workingPlan,
          scheduled_date: moved.date,
          scheduled_start_time: moved.startTime,
          scheduled_end_time: moved.endTime,
          status: workingPlan.status === 'completed' ? 'completed' : 'rescheduled',
        };
      }
    }

    // 2. Detect collision with personal events (NEVER touch personal events; move ONLY ExplodeLab plan)
    if (workingPlan.status !== 'completed') {
      const conflict = personalEvents.find(
        (ev) =>
          ev.date === workingPlan.scheduled_date &&
          overlaps(
            workingPlan.scheduled_start_time,
            workingPlan.scheduled_end_time,
            ev.startTime,
            ev.endTime
          )
      );

      if (conflict) {
        const sameDayPersonal = personalEvents.filter((e) => e.date === workingPlan.scheduled_date);
        const freeSlotToday = CANDIDATE_SLOTS.find(
          (slot) =>
            !sameDayPersonal.some((ev) => overlaps(slot.start, slot.end, ev.startTime, ev.endTime))
        );

        const oldDate = workingPlan.scheduled_date;
        const oldTime = workingPlan.scheduled_start_time;

        if (freeSlotToday) {
          workingPlan = {
            ...workingPlan,
            scheduled_start_time: freeSlotToday.start,
            scheduled_end_time: freeSlotToday.end,
            status: 'rescheduled',
          };
          resolution.rescheduledPlans.push({
            planId: workingPlan.id,
            title: workingPlan.title,
            oldDate,
            oldTime,
            newDate: workingPlan.scheduled_date,
            newTime: freeSlotToday.start,
            reason: `Conflicto detectado con "${conflict.summary}" — movido a hueco libre.`,
          });
        } else {
          // Move to next day in the week with an available slot
          const altDate =
            weekDates.find(
              (d) =>
                d !== workingPlan.scheduled_date &&
                !sportLoadDates.has(d) &&
                !nextPlans.some((p) => p.scheduled_date === d)
            ) || workingPlan.scheduled_date;
          workingPlan = {
            ...workingPlan,
            scheduled_date: altDate,
            scheduled_start_time: '18:00',
            scheduled_end_time: '18:50',
            status: 'rescheduled',
          };
          resolution.rescheduledPlans.push({
            planId: workingPlan.id,
            title: workingPlan.title,
            oldDate,
            oldTime,
            newDate: altDate,
            newTime: '18:00',
            reason: `Día ocupado por "${conflict.summary}" — reubicado a día libre.`,
          });
        }
      }

      // 3. Check if next day has a sport load event and lower intensity if not yet adjusted
      const nextDay = new Date(`${workingPlan.scheduled_date}T12:00:00`);
      nextDay.setDate(nextDay.getDate() + 1);
      const nextDayStr = formatLocalDate(nextDay);
      const sportEventTomorrow = personalEvents.find(
        (ev) => ev.date === nextDayStr && (ev.isSportLoad || isSportLoadEvent(ev.summary))
      );

      if (sportEventTomorrow && !workingPlan.intensity_adjusted) {
        workingPlan = {
          ...workingPlan,
          intensity_adjusted: true,
          adjustment_reason: `Carga de piernas reducida por "${sportEventTomorrow.summary}" mañana.`,
          exercises: workingPlan.exercises.map((ex) => ({
            ...ex,
            sets: Math.max(2, ex.sets - 1),
            set_logs: ex.set_logs.slice(0, Math.max(2, ex.sets - 1)),
          })),
        };
        resolution.intensityAdjustments.push({
          planId: workingPlan.id,
          title: workingPlan.title,
          reason: workingPlan.adjustment_reason!,
        });
      }
    }

    // 4. Create or update Google Calendar event (real API if token present, else tracked synthetic ID)
    let gEventId = workingPlan.google_event_id;
    const isNew = !gEventId;

    if (supabase && (options.accessToken || options.refreshToken)) {
      try {
        const { data } = await supabase.functions.invoke('sync-calendar', {
          body: {
            action: 'upsert',
            accessToken: options.accessToken,
            refreshToken: options.refreshToken,
            googleEventId: gEventId,
            event: {
              planId: workingPlan.id,
              summary: `⚡ ExplodeLab: ${workingPlan.title}`,
              description: `${workingPlan.focus}\nGestionado automáticamente por ExplodeLab.`,
              start: { dateTime: `${workingPlan.scheduled_date}T${workingPlan.scheduled_start_time}:00` },
              end: { dateTime: `${workingPlan.scheduled_date}T${workingPlan.scheduled_end_time}:00` },
            },
          },
        });
        if (data?.event?.id) {
          gEventId = data.event.id;
        }
      } catch {
        // Keep local tracked id on transient error
      }
    }

    if (!gEventId) {
      gEventId = `gcal-explodelab-${workingPlan.id}`;
    }

    if (isNew) {
      resolution.createdGoogleEvents += 1;
    } else if (
      resolution.rescheduledPlans.some((r) => r.planId === workingPlan.id) ||
      resolution.intensityAdjustments.some((a) => a.planId === workingPlan.id)
    ) {
      resolution.updatedGoogleEvents += 1;
    }

    workingPlan.google_event_id = gEventId;
    nextPlans.push(workingPlan);

    nextAppEvents.push({
      id: gEventId,
      summary: `⚡ ExplodeLab: ${workingPlan.title}`,
      date: workingPlan.scheduled_date,
      startTime: workingPlan.scheduled_start_time,
      endTime: workingPlan.scheduled_end_time,
      isExplodeLab: true,
      planId: workingPlan.id,
    });
  }

  return {
    updatedPlans: nextPlans,
    updatedCalendarEvents: [...personalEvents, ...nextAppEvents].sort((a, b) =>
      `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`)
    ),
    resolution,
  };
}
