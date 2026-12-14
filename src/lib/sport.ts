import type { PlanDay, WorkoutSet } from './api';

/** One exercise from free-exercise-db (public domain), trimmed by tools/exercises/build.mjs. */
export interface Exercise {
  id: string; name: string; category: string; equipment: string; level: string;
  force: string | null; mechanic: string | null; primary: string[]; secondary: string[]; steps: string[]; flag?: string;
}
export interface ExerciseData { source: string; commit: string; sourceSha256: string; count: number; exercises: Exercise[] }

let cache: Promise<ExerciseData> | null = null;
/** Loads the bundled exercise list once (about 800 KB, cached by the service worker). */
export function loadExercises(): Promise<ExerciseData> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/exercises.json`).then((r) => {
    if (!r.ok) throw new Error(`Exercise list could not be loaded (${r.status})`);
    return r.json();
  });
  return cache;
}

export const MUSCLES = ['abdominals', 'abductors', 'adductors', 'biceps', 'calves', 'chest', 'forearms', 'glutes', 'hamstrings', 'lats',
  'lower back', 'middle back', 'neck', 'quadriceps', 'shoulders', 'traps', 'triceps'] as const;

/** Exercises that can be done with the equipment available at a place. */
export const usable = (ex: Exercise, equipment: string[]) => ex.equipment === 'body only' || equipment.includes(ex.equipment);

/**
 * Weekly sets and training days per muscle from the plan. Only an exercise's
 * primary muscles are counted (a common simplification; stated in the UI).
 */
export function planVolume(plan: PlanDay[], byId: Map<string, Exercise>) {
  const sets = new Map<string, number>();
  const days = new Map<string, Set<number>>();
  for (const d of plan) for (const it of d.items) {
    for (const m of byId.get(it.ex)?.primary ?? []) {
      sets.set(m, (sets.get(m) ?? 0) + it.sets);
      if (!days.has(m)) days.set(m, new Set());
      days.get(m)!.add(d.weekday);
    }
  }
  return { sets, days };
}

/**
 * Progression hint (ACSM 2009 position stand): when the reps of the last session
 * are 1–2 above the target range on every set, raise the load by 2–10 %.
 */
export function progression(lastSets: WorkoutSet[], max: number) {
  const weighted = lastSets.filter((s) => s.kg != null && s.kg > 0);
  if (!weighted.length || !weighted.every((s) => s.reps >= max + 1)) return null;
  const kg = Math.max(...weighted.map((s) => s.kg!));
  const round = (x: number) => Math.round(x * 2) / 2;
  return { from: kg, low: round(kg * 1.02), high: round(kg * 1.1) };
}
