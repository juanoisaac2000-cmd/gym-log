import { uid, iso, clone, kg, toKm, target } from './model.js';
export const ROUTINE_FORMAT = 'GYM LOG ROUTINE';
const obj = (v, label) => { if (!v || typeof v !== 'object' || Array.isArray(v))
    throw Error(label + ': expected object'); return v; };
const str = (v, label, max = 500) => { if (typeof v !== 'string' || v.length > max)
    throw Error(label + ': invalid text'); return v; };
const num = (v, label, min, max, integer = false) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v)))
    throw Error(label + ': invalid number'); return v; };
const month = (v) => { if (typeof v !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(v))
    throw Error('Invalid month (YYYY-MM)'); return v; };
const key = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
const kinds = ['working', 'warmup', 'drop', 'failure', 'backoff', 'superset', 'restpause'];
export function parseRoutine(text, s) {
    if (text.length > 2000000)
        throw Error('Routine file too large');
    const a = obj(JSON.parse(text), 'File');
    if (a.app !== ROUTINE_FORMAT || a.version !== 1)
        throw Error('Expected GYM LOG ROUTINE version 1 (not a full backup)');
    const u = a.weightUnit ?? 'kg', du = a.distanceUnit ?? 'km';
    if (!['kg', 'lb'].includes(u) || !['km', 'mi'].includes(du))
        throw Error('Invalid units');
    const p = obj(a.program, 'Program');
    const m = month(p.month);
    const day = (v, label) => { const d = obj(v, label); if (!Array.isArray(d.exercises) || d.exercises.length > 80)
        throw Error(label + ': invalid exercises'); if (d.rest !== undefined && typeof d.rest !== 'boolean')
        throw Error(label + ': invalid rest flag'); const exercises = d.exercises.map((raw, i) => { const t = obj(raw, label + ' exercise ' + (i + 1)); let e; if (t.exerciseId !== undefined) {
        e = s.exercises.find(x => x.id === t.exerciseId);
        if (!e)
            throw Error('Unknown exercise ID: ' + String(t.exerciseId));
    }
    else {
        const name = str(t.name, 'Exercise name');
        const matches = s.exercises.filter(x => key(x.name) === key(name) || key(x.es) === key(name));
        if (matches.length !== 1)
            throw Error('Unknown or ambiguous exercise: ' + name + ' (use catalog ID)');
        e = matches[0];
    } const x = target(e.id, s.settings); x.sets = num(t.sets ?? (e.measure === 'cardio' ? 1 : 3), 'Sets', 1, 50, true); x.min = num(t.min ?? 8, 'Minimum reps', 1, 500, true); x.max = num(t.max ?? 12, 'Maximum reps', x.min, 500, true); x.rir = num(t.rir ?? 2, 'RIR', 0, 20); x.rest = num(t.rest ?? s.settings.rest, 'Rest seconds', 0, 3600, true); if (t.increment !== undefined)
        x.increment = kg(num(t.increment, 'Increment', 0, 1000), u); if (t.weight !== undefined)
        x.weight = kg(num(t.weight, 'Weight', 0, 10000), u); if (t.group !== undefined) {
        if (typeof t.group !== 'string' || !/^[A-H]$/.test(t.group))
            throw Error('Superset group must be A–H');
        x.group = t.group;
    } if (t.duration !== undefined)
        x.duration = num(t.duration, 'Duration seconds', 0, 86400, true); if (t.distance !== undefined) {
        if (e.measure !== 'cardio')
            throw Error('Distance only for cardio');
        x.distanceKm = toKm(num(t.distance, 'Distance', 0, 1000), du);
    } if (t.notes !== undefined)
        x.notes = str(t.notes, 'Notes', 4000); if (t.kind !== undefined) {
        if (!kinds.includes(t.kind))
            throw Error('Invalid set type');
        x.kind = t.kind;
    } if (t.drops !== undefined) {
        if (e.measure === 'cardio' || !['drop', 'restpause'].includes(x.kind || '') || !Array.isArray(t.drops) || t.drops.length > 30)
            throw Error('Invalid planned drops');
        x.drops = t.drops.map((z) => { obj(z, 'Drop'); return { weight: kg(num(z.weight, 'Drop weight', 0, 10000), u), reps: num(z.reps, 'Drop reps', 1, 500, true), ...(z.rir === undefined ? {} : { rir: num(z.rir, 'Drop RIR', 0, 20) }), ...(z.seconds === undefined ? {} : { seconds: num(z.seconds, 'Pause seconds', 0, 3600, true) }) }; });
    } return x; }); return { id: uid(), name: str(d.name ?? '', label + ' name'), rest: d.rest ?? exercises.length === 0, exercises }; };
    const days = (v, label) => { if (!Array.isArray(v) || v.length !== 7)
        throw Error(label + ': expected 7 days, Monday through Sunday'); return v.map((d, i) => day(d, label + ' day ' + (i + 1))); };
    const weeks = {};
    for (const [k, v] of Object.entries(obj(p.weeks ?? {}, 'Weeks'))) {
        if (!/^[1-6]$/.test(k))
            throw Error('Invalid week number');
        weeks[k] = days(v, 'Week ' + k);
    }
    if (p.deload !== undefined && typeof p.deload !== 'boolean')
        throw Error('Invalid deload flag');
    return { id: uid(), month: m, name: str(p.name, 'Program name'), goal: str(p.goal ?? '', 'Goal', 4000), days: days(p.days, 'Base week'), weeks, deload: p.deload ?? false, created: iso(), modified: iso() };
}
export function exportRoutine(p) { const day = (d) => ({ name: d.name, rest: !!d.rest, exercises: d.exercises.map(({ id, distanceKm, ...t }) => ({ ...t, ...(distanceKm === undefined ? {} : { distance: distanceKm }) })) }); return JSON.stringify({ app: ROUTINE_FORMAT, version: 1, weightUnit: 'kg', distanceUnit: 'km', program: { month: p.month, name: p.name, goal: p.goal, deload: !!p.deload, days: p.days.map(day), weeks: Object.fromEntries(Object.entries(p.weeks).map(([k, v]) => [k, v.map(day)])) } }, null, 2); }
export function importRoutine(s, p, destination, replace = false) { month(destination); if (s.programs.some(x => x.month === destination) && !replace)
    throw Error('Destination month already exists'); const next = clone(s); next.programs = next.programs.filter(x => x.month !== destination); next.programs.push({ ...clone(p), month: destination, modified: iso() }); return next; }
export function exportAnalysis(s) { return JSON.stringify({ app: 'GYM LOG ANALYSIS', version: 1, weightUnit: 'kg', distanceUnit: 'km', sessions: s.sessions.filter(x => x.status !== 'active').map(x => ({ date: x.date, name: x.name, status: x.status, durationSeconds: Math.max(0, ((x.end ?? x.start) - x.start - x.pausedMs) / 1000), exercises: x.exercises.map(e => ({ exerciseId: e.exercise.id, name: e.exercise.name, muscle: e.exercise.muscle, measure: e.exercise.measure, target: e.target, sets: e.sets.filter(z => z.done).map(({ id, notes, ...z }) => z) })) })), catalog: s.exercises.map(({ id, name, es, equipment, muscle, measure }) => ({ id, name, es, equipment, muscle, measure })) }, null, 2); }
