import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from './api';
import { addDays, ledgerDay, type DayKey } from './day';
import { allCoreStreak, taskStreak, type History } from './streaks';
import { toast } from './toast';

const HISTORY_DAYS = 400; // enough for long streaks and the 16-week heatmap

/**
 * Loads everything the ledger pages need and recomputes streaks from it.
 *
 * Changes are "optimistic": the screen updates immediately, the database write
 * runs in the background, and if it fails the change is rolled back and an
 * error message is shown. So buttons react instantly instead of waiting for a
 * full reload.
 */
export function useLedger() {
  const [settings, setSettings] = useState<api.Settings | null>(null);
  const [tasks, setTasks] = useState<api.Task[]>([]);
  const [completions, setCompletions] = useState<api.Completion[]>([]);
  const [visits, setVisits] = useState<api.Visit[]>([]);
  const [restDays, setRestDays] = useState<DayKey[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const today = useMemo(
    () => ledgerDay(new Date(), settings?.timezone ?? 'Europe/Vienna', settings?.day_start_hour ?? 4),
    [settings],
  );
  const since = addDays(today, -HISTORY_DAYS);

  const reload = useCallback(async () => {
    try {
      const s = await api.loadSettings();
      const t = ledgerDay(new Date(), s.timezone, s.day_start_hour);
      const from = addDays(t, -HISTORY_DAYS);
      const [tk, c, v, r] = await Promise.all([
        api.loadTasks(), api.loadCompletions(from), api.loadVisits(addDays(t, -120)), api.loadRestDays(from),
      ]);
      setSettings(s); setTasks(tk); setCompletions(c); setVisits(v); setRestDays(r); setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  // Keep a ref to the latest state so rollbacks restore what was there before.
  const latest = useRef({ completions, restDays, visits, settings, tasks });
  latest.current = { completions, restDays, visits, settings, tasks };

  /** Apply a change locally, write it, roll back on failure. */
  async function optimistic(apply: () => void, rollback: () => void, write: () => Promise<unknown>, okText?: string) {
    apply();
    try {
      await write();
      if (okText) toast(okText);
    } catch (e) {
      rollback();
      toast(`Couldn't save: ${(e as Error).message}`, 'error');
    }
  }

  const actions = {
    /** Mark a task done (full or minimum version), or undo when the same button is pressed again. */
    toggleDone(taskId: string, minimum = false) {
      const prev = latest.current.completions;
      const cur = prev.find((c) => c.task_id === taskId && c.day === today);
      const undo = !!cur && cur.minimum === minimum;
      const next = prev.filter((c) => !(c.task_id === taskId && c.day === today));
      if (!undo) next.push({ task_id: taskId, day: today, minimum });
      return optimistic(() => setCompletions(next), () => setCompletions(prev), () => api.setDone(taskId, today, !undo, minimum));
    },
    toggleRest() {
      const prev = latest.current.restDays;
      const isRest = prev.includes(today);
      const next = isRest ? prev.filter((d) => d !== today) : [...prev, today];
      return optimistic(() => setRestDays(next), () => setRestDays(prev), () => api.setRestDay(today, !isRest),
        isRest ? 'Rest day removed' : 'Rest day taken — streaks are paused today');
    },
    logVisit(taskId: string) {
      const prev = latest.current.visits;
      const next = [...prev, { task_id: taskId, day: today, opened_at: new Date().toISOString() }];
      return optimistic(() => setVisits(next), () => setVisits(prev), () => api.logVisit(taskId, today));
    },
    saveSettings(patch: Partial<api.Settings>, okText = 'Saved') {
      const prev = latest.current.settings;
      if (!prev) return Promise.resolve();
      return optimistic(() => setSettings({ ...prev, ...patch }), () => setSettings(prev), () => api.saveSettings(patch), okText);
    },
    async saveTask(task: Partial<api.Task> & { id?: string }) {
      try { await api.saveTask(task); await reload(); toast(task.id ? 'Task saved' : 'Task added'); return true; }
      catch (e) { toast(`Couldn't save: ${(e as Error).message}`, 'error'); return false; }
    },
    archiveTask(id: string) {
      const prev = latest.current.tasks;
      return optimistic(() => setTasks(prev.filter((t) => t.id !== id)), () => setTasks(prev), () => api.archiveTask(id), 'Task removed (history kept)');
    },
  };

  const history: History = useMemo(() => {
    const done = new Map<string, Set<DayKey>>();
    for (const c of completions) {
      if (!done.has(c.task_id)) done.set(c.task_id, new Set());
      done.get(c.task_id)!.add(c.day);
    }
    return { done, restDays: new Set(restDays) };
  }, [completions, restDays]);

  const streaks = useMemo(() => {
    const per = new Map(tasks.map((t) => [t.id, taskStreak(t, history, today, since)]));
    return { per, allCore: allCoreStreak(tasks, history, today, since) };
  }, [tasks, history, today, since]);

  return { settings, tasks, completions, visits, restDays, history, streaks, today, loading, error, reload, actions };
}
