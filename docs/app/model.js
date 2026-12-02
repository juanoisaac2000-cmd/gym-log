export const muscles = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs', 'Traps', 'Full body', 'Cardio'];
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const iso = () => new Date().toISOString();
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromDate = (s) => new Date(`${s}T12:00:00`);
export const shiftDate = (s, n) => { const d = fromDate(s); d.setDate(d.getDate() + n); return dateKey(d); };
export const weekStart = (s, first = 1) => shiftDate(s, -((fromDate(s).getDay() - first + 7) % 7));
export const clone = (x) => JSON.parse(JSON.stringify(x));
export const kg = (x, u) => u === 'lb' ? x * 0.45359237 : x;
export const display = (x, u) => Math.round((u === 'lb' ? x / 0.45359237 : x) * 100) / 100;
export const epley = (w, r) => r >= 1 && r <= 10 ? w * (1 + r / 30) : null;
export const defaults = { name: '', distanceUnit: 'mi', unit: 'lb', language: 'es', theme: 'dark', accent: '#b9f54b', rest: 90, increment: 2.26796185, weekStart: 1, dateFormat: 'locale', warmups: false, dashboard: ['week', 'month', 'volume', 'time', 'compliance', 'streak', 'records', 'body', 'comparison'], goals: Object.fromEntries(muscles.map(m => [m, 12])) };
export const blankDay = (name = '') => ({ id: uid(), name, exercises: [], rest: true });
export const target = (exerciseId, s) => ({ id: uid(), exerciseId, sets: 3, min: 8, max: 12, rir: 2, rest: s.rest, increment: s.increment });
export const blankProgram = (month) => ({ id: uid(), month, name: '', goal: '', days: Array.from({ length: 7 }, () => blankDay()), weeks: {}, created: iso(), modified: iso() });
export function copyDay(d) { return { ...clone(d), id: uid(), exercises: d.exercises.map(t => ({ ...t, id: uid() })) }; }
export function copyProgram(p, month) { return { ...clone(p), id: uid(), month, days: p.days.map(copyDay), weeks: Object.fromEntries(Object.entries(p.weeks).map(([k, v]) => [k, v.map(copyDay)])), archived: false, created: iso(), modified: iso() }; }
export function planned(s, date) { const override = s.schedule.find(x => x.date === date); if (override)
    return override.skipped ? undefined : override.day; const p = s.programs.find(x => x.month === date.slice(0, 7)); if (!p)
    return; const d = fromDate(date); const w = String(Math.floor((d.getDate() - 1 + ((new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7)) / 7) + 1); return (p.weeks[w] || p.days)[(d.getDay() + 6) % 7]; }
export function workoutChoices(s, date) {
    const out = [];
    const valid = (d) => !d.rest && d.exercises.length > 0;
    const month = date.slice(0, 7), programs = s.programs.slice().sort((a, b) => a.month === b.month ? 0 : a.month === month ? -1 : b.month === month ? 1 : b.month.localeCompare(a.month));
    for (const p of programs) {
        const add = (days, week) => days.forEach((day, weekday) => { if (valid(day))
            out.push({ key: `${p.id}:${week}:${weekday}:${day.id}`, day, month: p.month, week, weekday, programName: p.name, archived: p.archived }); });
        add(p.days, 'base');
        for (const [week, days] of Object.entries(p.weeks).sort(([a], [b]) => Number(a) - Number(b)))
            add(days, week);
    }
    for (const day of s.templates)
        if (valid(day))
            out.push({ key: `template:${day.id}`, day, template: true });
    return out;
}
export function resolveWorkout(s, date, key) { if (key === 'free')
    return undefined; if (key === 'today') {
    const d = planned(s, date);
    return d && !d.rest && d.exercises.length ? d : undefined;
} return workoutChoices(s, date).find(x => x.key === key)?.day; }
export const completed = (s) => s.sessions.filter(x => x.status !== 'active').sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
export const setsFor = (e, warm = false) => e.sets.filter(x => x.done && (warm || x.kind !== 'warmup'));
export const segments = (z) => [{ weight: z.weight, reps: z.reps }, ...(['drop', 'restpause'].includes(z.kind) ? z.drops || [] : [])];
export const distance = (km, u) => u === 'mi' ? km / 1.609344 : km;
export const toKm = (n, u) => u === 'mi' ? n * 1.609344 : n;
export const cardioMetrics = (e) => { const a = setsFor(e); const seconds = a.reduce((n, z) => n + z.seconds, 0), km = a.reduce((n, z) => n + (z.cardio?.distanceKm || 0), 0); return { seconds, km, speed: seconds > 0 ? km * 3600 / seconds : 0, pace: km > 0 ? seconds / km : 0 }; };
export const roundDone = (s, e, j) => !e.target.group || s.exercises.filter(x => x.target.group === e.target.group).every(x => !x.sets[j] || x.sets[j].done);
export const volume = (e, warm = false) => e.exercise.measure === 'load' || e.exercise.measure === 'body' ? setsFor(e, warm).reduce((a, x) => a + segments(x).reduce((n, d) => n + d.weight * d.reps, 0), 0) : 0;
export const stats = (s, warm = false) => ({ sets: s.exercises.reduce((a, e) => a + (e.exercise.measure === 'cardio' ? 0 : setsFor(e, warm).length), 0), reps: s.exercises.reduce((a, e) => a + setsFor(e, warm).reduce((n, x) => n + (['time', 'cardio'].includes(e.exercise.measure) ? 0 : segments(x).reduce((m, d) => m + d.reps, 0)), 0), 0), volume: s.exercises.reduce((a, e) => a + volume(e, warm), 0), cardioSeconds: s.exercises.filter(e => e.exercise.measure === 'cardio').reduce((n, e) => n + cardioMetrics(e).seconds, 0), cardioKm: s.exercises.filter(e => e.exercise.measure === 'cardio').reduce((n, e) => n + cardioMetrics(e).km, 0), minutes: Math.max(0, Math.round(((s.end || s.pausedAt || Date.now()) - s.start - s.pausedMs) / 60000)) });
export function previous(s, id, before = Infinity) { return completed(s).filter(x => x.start < before).reverse().flatMap(x => x.exercises.filter(e => e.exercise.id === id && e.sets.some(z => z.done)).map(e => ({ session: x, log: e })))[0]; }
export function makeLog(s, t) { const exercise = s.exercises.find(x => x.id === t.exerciseId); if (!exercise)
    throw Error('Exercise missing'); const old = previous(s, exercise.id)?.log.sets.filter(x => x.done && x.kind !== 'warmup') || []; return { id: uid(), exercise: clone(exercise), target: clone(t), notes: t.notes || '', sets: Array.from({ length: exercise.measure === 'cardio' ? 1 : t.sets }, (_, i) => ({ id: uid(), weight: old[i]?.weight ?? t.weight ?? 0, reps: old[i]?.reps ?? (['time', 'cardio'].includes(exercise.measure) ? 0 : t.min), rir: old[i]?.rir ?? null, rpe: null, kind: t.kind === 'superset' && !t.group ? 'working' : t.kind || 'working', done: false, notes: '', seconds: t.duration ?? old[i]?.seconds ?? 0, ...(t.drops ? { drops: t.drops.map(d => ({ ...d, id: uid() })) } : {}), ...(exercise.measure === 'cardio' ? { cardio: { distanceKm: t.distanceKm ?? old[i]?.cardio?.distanceKm ?? 0 } } : {}) })) }; }
export function startSession(s, d, date = dateKey()) { return { id: uid(), date, name: d?.name || 'Free workout', dayId: d?.id, start: Date.now(), pausedMs: 0, status: 'active', modified: iso(), exercises: (d?.exercises || []).map(t => makeLog(s, t)) }; }
export function records(s, id) { const best = new Map(), events = []; for (const session of completed(s))
    for (const e of session.exercises) {
        if (id && e.exercise.id !== id)
            continue;
        const ss = setsFor(e, s.settings.warmups);
        if (!ss.length)
            continue;
        if (e.exercise.measure === 'cardio') {
            const c = cardioMetrics(e);
            for (const [type, value] of [['cardio distance', c.km], ['cardio duration', c.seconds], ['cardio speed', c.speed]]) {
                const key = e.exercise.id + '|' + type;
                if (value > 0 && (!best.has(key) || value > best.get(key).value)) {
                    const r = { id: key, type, value, date: session.date, sessionId: session.id, exercise: e.exercise };
                    best.set(key, r);
                    events.push(r);
                }
            }
            continue;
        }
        const candidates = [['sets', ss.length], ['volume', volume(e, s.settings.warmups)]];
        for (const z of ss)
            for (const x of segments(z).map(d => ({ ...z, ...d }))) {
                if (e.exercise.measure === 'load' || e.exercise.measure === 'body') {
                    candidates.push(['weight', x.weight], [`reps@${x.weight.toFixed(6)}`, x.reps]);
                    const est = e.exercise.measure === 'load' ? epley(x.weight, x.reps) : null;
                    if (est !== null)
                        candidates.push(['1RM', est]);
                }
                else if (e.exercise.measure === 'time')
                    candidates.push(['seconds', x.seconds]);
                else
                    candidates.push(['reps', x.reps]);
            }
        for (const [type, value] of candidates) {
            if (value <= 0)
                continue;
            const key = e.exercise.id + '|' + type;
            if (!best.has(key) || value > best.get(key).value) {
                const r = { id: key, type, value, date: session.date, sessionId: session.id, exercise: e.exercise };
                best.set(key, r);
                events.push(r);
            }
        }
    } return { best: [...best.values()], events }; }
export function progression(s, e) { const logs = completed(s).reverse().flatMap(x => x.exercises.filter(y => y.exercise.id === e.exercise.id)).slice(0, 4); const t = e.target; const work = (l) => l.sets.filter(x => x.done && ['working', 'failure', 'backoff'].includes(x.kind)); const a = logs[0] ? work(logs[0]) : []; if (a.length < t.sets)
    return ['Maintain weight', 'Not enough completed working sets.']; if (e.exercise.measure !== 'load')
    return ['Increase repetitions', 'Track the movement-specific goal.']; const equal = a.every(x => x.weight === a[0].weight); if (equal && a.every(x => x.reps >= t.max && x.rir !== null && x.rir >= t.rir))
    return ['Increase weight', `All working sets reached ${t.max} reps at target RIR. +${display(t.increment, s.settings.unit)} ${s.settings.unit}`]; if (logs.length >= 3 && logs.slice(0, 3).every(l => { const z = work(l); return z.length === a.length && z.every((x, i) => x.weight === a[i].weight && x.reps === a[i].reps); }))
    return ['Consider deload', 'Three equivalent sessions without progression; review fatigue.']; if (a.every(x => x.reps < t.min))
    return ['Reduce weight', 'All working sets below the lower target.']; return ['Increase repetitions', 'Keep the load until the upper rep target is met.']; }
export function initial(exercises) { return { settings: clone(defaults), exercises: clone(exercises), programs: [], templates: [], sessions: [], schedule: [], body: [], photos: [], phases: [] }; }
