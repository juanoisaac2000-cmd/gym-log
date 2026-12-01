import { initial } from './model.js';
import { catalog } from './catalog.js';
export const DB = 'gym-log-v1';
export const tables = ['settings', 'exercises', 'programs', 'templates', 'sessions', 'schedule', 'body', 'photos', 'phases'];
export function normalize(raw) {
    if (!raw || typeof raw !== 'object')
        throw Error('Invalid backup');
    const s = raw;
    for (const k of tables) {
        if (k === 'settings')
            continue;
        if (!Array.isArray(s[k]))
            throw Error('Missing ' + k);
        const seen = new Set();
        for (const x of s[k]) {
            if (!x || typeof x.id !== 'string' || !x.id || seen.has(x.id))
                throw Error('Duplicate or invalid ID: ' + k);
            seen.add(x.id);
        }
    }
    const validNum = (v, min = 0, max = 1e9) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
    const date = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
    const str = (v) => typeof v === 'string';
    const ids = new Set(s.exercises.map(x => x.id));
    const checkTarget = (t) => { if (!t || !str(t.id) || !ids.has(t.exerciseId) || !Number.isInteger(t.sets) || !validNum(t.sets, 1, 50) || !Number.isInteger(t.min) || !Number.isInteger(t.max) || !validNum(t.min, 1, 500) || !validNum(t.max, t.min, 500) || !validNum(t.rir, 0, 20) || !validNum(t.rest, 0, 3600) || !validNum(t.increment) || (t.weight !== undefined && !validNum(t.weight)))
        throw Error('Invalid target'); };
    const day = (d) => { if (!d || !str(d.id) || !str(d.name) || !Array.isArray(d.exercises))
        throw Error('Invalid day'); d.exercises.forEach(checkTarget); };
    if (!s.settings || !['lb', 'kg'].includes(s.settings.unit) || !['es', 'en'].includes(s.settings.language) || !['dark', 'light', 'auto'].includes(s.settings.theme) || !/^#[0-9a-f]{6}$/i.test(s.settings.accent) || !str(s.settings.name) || !validNum(s.settings.rest, 0, 3600) || !validNum(s.settings.increment) || !Array.isArray(s.settings.dashboard) || !s.settings.goals || !validNum(s.settings.weekStart, 0, 6))
        throw Error('Invalid settings');
    for (const e of s.exercises) {
        if (!str(e.name) || !str(e.es) || !str(e.muscle) || !str(e.equipment) || !Array.isArray(e.secondary) || !['load', 'body', 'assisted', 'time'].includes(e.measure))
            throw Error('Invalid exercise');
    }
    const months = new Set();
    for (const p of s.programs) {
        if (!/^\d{4}-\d{2}$/.test(p.month) || months.has(p.month) || !Array.isArray(p.days) || p.days.length !== 7 || !p.weeks || !str(p.name) || !str(p.goal))
            throw Error('Invalid program');
        months.add(p.month);
        p.days.forEach(day);
        for (const w of Object.values(p.weeks)) {
            if (!Array.isArray(w) || w.length !== 7)
                throw Error('Invalid week');
            w.forEach(day);
        }
    }
    s.templates.forEach(day);
    for (const x of s.schedule) {
        if (!date(x.date))
            throw Error('Invalid scheduled date');
        day(x.day);
    }
    let active = 0;
    for (const x of s.sessions) {
        if (!date(x.date) || !str(x.name) || !validNum(x.start) || !validNum(x.pausedMs) || !['active', 'complete', 'partial'].includes(x.status) || !Array.isArray(x.exercises)) { // epoch timestamps are greater than default upper bound
            if (!date(x.date) || !str(x.name) || !validNum(x.start, 0, 1e15) || !validNum(x.pausedMs, 0, 1e15) || !['active', 'complete', 'partial'].includes(x.status) || !Array.isArray(x.exercises))
                throw Error('Invalid session');
        }
        if (x.status === 'active' && ++active > 1)
            throw Error('Multiple active sessions');
        for (const e of x.exercises) {
            if (!e.exercise || !ids.has(e.exercise.id) || !str(e.exercise.name) || !Array.isArray(e.sets))
                throw Error('Invalid exercise log');
            checkTarget(e.target);
            for (const z of e.sets) {
                if (!str(z.id) || !validNum(z.weight) || !Number.isInteger(z.reps) || !validNum(z.reps, 0, 500) || !validNum(z.seconds, 0, 86400) || !(z.rir === null || validNum(z.rir, 0, 20)) || !(z.rpe === null || validNum(z.rpe, 0, 10)) || typeof z.done !== 'boolean' || !['working', 'warmup', 'drop', 'failure', 'backoff', 'superset', 'restpause'].includes(z.kind) || !str(z.notes))
                    throw Error('Invalid set');
            }
        }
    }
    for (const b of s.body) {
        if (!date(b.date))
            throw Error('Invalid measurement date');
        for (const k of ['weight', 'fat', 'waist', 'chest', 'biceps', 'thighs', 'hip'])
            if (b[k] !== undefined && !validNum(b[k], 0, k === 'fat' ? 100 : 1000))
                throw Error('Invalid measurement');
    }
    for (const p of s.photos) {
        if (!date(p.date) || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.data))
            throw Error('Invalid photo');
    }
    for (const p of s.phases) {
        if (!date(p.start) || !date(p.end) || p.end < p.start || !str(p.type) || !str(p.goal) || !str(p.notes))
            throw Error('Invalid phase');
    }
    return s;
}
export function parseBackup(text) { const b = JSON.parse(text); if (b.app !== 'GYM LOG' || b.version !== 1)
    throw Error('Unsupported backup version'); return normalize(b.data); }
export function backup(s) { return JSON.stringify({ app: 'GYM LOG', version: 1, exportedAt: new Date().toISOString(), data: s }, null, 2); }
export const seed = () => initial(catalog);
