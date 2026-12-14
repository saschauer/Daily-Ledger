import { useCallback, useEffect, useMemo, useState } from 'react';
import * as api from './api';
import { addDays, ledgerDay, type DayKey } from './day';
import { allCoreStreak, taskStreak, type History } from './streaks';

const HISTORY_DAYS = 400; // enough for long streaks and the 16-week heatmap

/** Loads everything the ledger pages need and recomputes streaks from it. */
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

  return { settings, tasks, completions, visits, restDays, history, streaks, today, loading, error, reload, setSettings };
}
