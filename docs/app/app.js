import React from './react.js';
import { backup, parseBackup, migrate } from './storage.js';
import { uid, iso, dateKey, shiftDate, weekStart, fromDate, clone, kg, display, epley, blankProgram, copyDay, copyProgram, target, planned, completed, stats, setsFor, volume, previous, makeLog, startSession, records, progression, muscles, cardioMetrics, distance, toKm, roundDone, segments, workoutChoices, resolveWorkout } from './model.js';
import { parseRoutine, exportRoutine, importRoutine, exportAnalysis } from './routine-io.js';
import { Icon, Graph } from './visuals.js';
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const english = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const kinds = ['working', 'warmup', 'drop', 'failure', 'backoff', 'superset', 'restpause'];
const VERSION = '1.3.4';
const tabs = [['home', 'Inicio', 'Home'], ['dumbbell', 'Entrenar', 'Train'], ['calendar', 'Rutinas', 'Routines'], ['chart', 'Progreso', 'Progress'], ['user', 'Perfil', 'Profile']];
const fmt = (n) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(n);
const time = (ms) => { const n = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
function download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
const csv = (rows) => rows.map(r => r.map(x => '"' + String(x ?? '').replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"').join(',')).join('\r\n');
const field = (label, node) => React.createElement("label", { className: "field" },
    React.createElement("span", null, label),
    node);
class NumericInput extends React.Component {
    constructor() {
        super(...arguments);
        this.state = { draft: '', focused: false };
    }
    render() { const { label, value, onChange, min, max, step } = this.props; return React.createElement("input", { "aria-label": label, type: "text", inputMode: step === 1 ? 'numeric' : 'decimal', autoComplete: "off", spellCheck: false, value: this.state.focused ? this.state.draft : String(value), onFocus: e => { this.setState({ focused: true, draft: String(value) }); if (String(value) === '0')
            e.currentTarget.select(); }, onChange: e => { const draft = e.target.value; const pattern = step === 1 ? /^\d*$/ : /^\d*(?:[.,]\d*)?$/; if (!pattern.test(draft))
            return; this.setState({ draft }); if (!draft || /[.,]$/.test(draft))
            return; const n = Number(draft.replace(',', '.')); if (Number.isFinite(n) && n >= min && n <= max && (step !== 1 || Number.isInteger(n)))
            onChange(n); }, onBlur: () => this.setState({ focused: false, draft: '' }) }); }
}
const num = (label, value, onChange, min = 0, max = 10000, step = 1) => React.createElement(NumericInput, { label: label, value: value, onChange: onChange, min: min, max: max, step: step });
const button = (label, click, cls = 'secondary') => React.createElement("button", { className: cls, onClick: click }, label);
class PageGuard extends React.Component {
    constructor() {
        super(...arguments);
        this.state = { failed: false };
    }
    componentDidCatch(error) { console.error('GYM LOG page error', error); this.setState({ failed: true }); }
    render() { return this.state.failed ? React.createElement("section", { className: "card" },
        React.createElement("h2", null, this.props.es ? 'No se pudo abrir esta pantalla' : 'Could not open this screen'),
        React.createElement("p", null, this.props.es ? 'Tus datos no se han borrado.' : 'Your data has not been deleted.'),
        React.createElement("button", { onClick: this.props.onHome }, this.props.es ? 'Volver a Inicio' : 'Back to Home')) : React.createElement(PageContent, { renderPage: this.props.children }); }
}
function PageContent({ renderPage }) { return React.createElement(React.Fragment, null, renderPage()); }
export class App extends React.Component {
    constructor() {
        super(...arguments);
        this.state = { keepAwake: false, wakeStatus: '', homeWorkout: 'today', routineEditing: false, updateStatus: '', updateReady: false, routineText: '', routinePreview: null, routineDestination: '', routineError: '', data: null, tab: 0, month: dateKey().slice(0, 7), week: 'base', day: 0, date: dateKey(), modal: '', search: '', muscle: '', equip: '', favorites: false, editId: '', exerciseId: '', range: '3m', metric: 'weight', customStart: shiftDate(dateKey(), -28), customEnd: dateKey(), progressTab: 'exercises', now: Date.now(), error: '', message: '', saving: false, libraryMode: '', newExercise: false, editExercise: '', summary: '', bodyDraft: {}, phaseDraft: {} };
        this.queue = Promise.resolve();
        this.beeped = 0;
        this.sounded = 0;
        this.wakePending = false;
        this.wakeAttemptAt = 0;
        this.disposed = false;
        this.current = null;
        this.restoring = false;
        this.updating = false;
        this.updateRequested = false;
        this.closeModal = () => { if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur(); this.setState({ modal: '', newExercise: false, editExercise: '' }); };
        this.handleKey = (e) => { if (e.key === 'Escape' && this.state.modal)
            this.closeModal(); };
        this.onControllerChange = () => { if (this.updateRequested && !this.active)
            window.location.reload(); };
        this.onUpdateMessage = (e) => { if (e.data?.type === 'GYM_UPDATE_BLOCKED') {
            this.updateRequested = false;
            this.setState({ updateStatus: this.t('Cierra las otras ventanas de GYM LOG y vuelve a intentar.', 'Close other GYM LOG windows and try again.') });
        } };
        this.checkUpdate = async () => { if (this.updating)
            return; this.updating = true; try {
            if (!('serviceWorker' in navigator))
                throw Error('Service Worker unavailable');
            const reg = await navigator.serviceWorker.getRegistration();
            if (!reg)
                throw Error('Service Worker not registered');
            this.setState({ updateStatus: this.t('Buscando…', 'Checking…') });
            await reg.update();
            const candidate = reg.installing;
            if (candidate)
                await new Promise(resolve => { let timer; const done = () => { if (['installed', 'activated', 'redundant'].includes(candidate.state)) {
                    clearTimeout(timer);
                    candidate.removeEventListener('statechange', done);
                    resolve();
                } }; timer = setTimeout(() => { candidate.removeEventListener('statechange', done); resolve(); }, 12000); candidate.addEventListener('statechange', done); done(); });
            this.setState({ updateReady: !!reg.waiting, updateStatus: reg.waiting ? this.t('Actualización lista.', 'Update ready.') : this.t('No hay una actualización lista.', 'No update ready.') });
        }
        catch (e) {
            this.setState({ updateStatus: this.t('No se pudo buscar la actualización. Comprueba tu conexión.', 'Could not check for updates. Check your connection.') });
        }
        finally {
            this.updating = false;
        } };
        this.applyUpdate = async () => { if (this.active || this.restoring) {
            this.setState({ updateStatus: this.t('Finaliza el entrenamiento antes de actualizar.', 'Finish the workout before updating.') });
            return;
        } try {
            await this.queue;
            if (this.active || this.state.error || this.restoring)
                throw Error('Save not confirmed');
            const reg = await navigator.serviceWorker.getRegistration();
            if (!reg?.waiting) {
                this.setState({ updateReady: false, updateStatus: this.t('No hay una actualización pendiente.', 'No pending update.') });
                return;
            }
            this.updateRequested = true;
            reg.waiting.postMessage({ type: 'GYM_ACTIVATE_UPDATE' });
            this.setState({ updateStatus: this.t('Activando actualización…', 'Activating update…') });
            setTimeout(() => { if (this.updateRequested) {
                this.updateRequested = false;
                this.setState({ updateStatus: this.t('Si no se actualizó, cierra todas las ventanas y abre la app de nuevo.', 'If not updated, close all windows and reopen the app.') });
            } }, 15000);
        }
        catch (e) {
            this.updateRequested = false;
            this.setState({ updateStatus: this.t('No se pudo confirmar el guardado o la actualización.', 'Could not confirm save or update.') });
        } };
        // AudioContext is unlocked by a user gesture; browsers may suspend it in background.
        this.unlockAudio = () => { try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC && !this.audio)
                this.audio = new AC();
            return this.audio?.resume().then(() => this.checkRest()).catch(() => { });
        }
        catch {
            return undefined;
        } };
        this.playRestSound = () => { const a = this.audio; if (!a || a.state !== 'running')
            return false; try {
            const start = a.currentTime;
            for (let i = 0; i < 3; i++) {
                const o = a.createOscillator(), g = a.createGain(), t = start + i * .25;
                o.type = 'sine';
                o.frequency.value = i === 2 ? 880 : 660;
                g.gain.setValueAtTime(0, t);
                g.gain.linearRampToValueAtTime(.13, t + .015);
                g.gain.exponentialRampToValueAtTime(.001, t + .18);
                o.connect(g);
                g.connect(a.destination);
                o.onended = () => { o.disconnect(); g.disconnect(); };
                o.start(t);
                o.stop(t + .2);
            }
            return true;
        }
        catch {
            return false;
        } };
        this.checkRest = () => { if (this.disposed)
            return; const now = Date.now(), a = this.current?.sessions.find(x => x.status === 'active'), end = a?.restUntil; if (Math.floor(now / 1000) !== Math.floor(this.state.now / 1000))
            this.setState({ now }); if (!end || now < end)
            return; if (end !== this.beeped) {
            this.beeped = end;
            this.toast(this.t('Descanso terminado', 'Rest complete'));
            try {
                navigator.vibrate?.([150, 80, 150]);
            }
            catch { }
        } if (end !== this.sounded && now - end < 120000 && this.playRestSound())
            this.sounded = end; };
        this.onReturn = () => { if (document.visibilityState === 'hidden')
            return; this.checkRest(); if (this.audio && this.audio.state !== 'running')
            this.audio.resume().then(this.checkRest).catch(() => { }); this.wakeAttemptAt = 0; void this.syncWake(); };
        this.syncWake = async () => { const end = this.current?.sessions.find(x => x.status === 'active')?.restUntil; const want = !!(this.state.keepAwake && end && end > Date.now() && document.visibilityState === 'visible' && !this.disposed); if (!want) {
            if (this.wake) {
                const w = this.wake;
                this.wake = undefined;
                await w.release().catch(() => { });
            }
            return;
        } if (this.wake && !this.wake.released || this.wakePending || Date.now() - this.wakeAttemptAt < 10000)
            return; this.wakeAttemptAt = Date.now(); const api = navigator.wakeLock; if (!api) {
            this.setState({ wakeStatus: this.t('No disponible en este navegador.', 'Unavailable in this browser.') });
            return;
        } this.wakePending = true; try {
            const w = await api.request('screen');
            const latest = this.current?.sessions.find(x => x.status === 'active')?.restUntil;
            if (this.disposed || !this.state.keepAwake || !latest || latest <= Date.now() || document.visibilityState !== 'visible') {
                await w.release();
                return;
            }
            this.wake = w;
            this.setState({ wakeStatus: this.t('Pantalla activa durante el descanso.', 'Screen stays awake during rest.') });
            w.addEventListener('release', () => { if (this.wake === w)
                this.wake = undefined; if (!this.disposed)
                this.setState({ wakeStatus: '' }); });
        }
        catch {
            if (!this.disposed)
                this.setState({ wakeStatus: this.t('No se pudo mantener la pantalla activa.', 'Could not keep screen awake.') });
        }
        finally {
            this.wakePending = false;
        } };
        this.startRest = (id, seconds) => { void this.unlockAudio(); this.editSession(id, s => s.restUntil = Date.now() + seconds * 1000); void this.syncWake(); };
        this.nativeRest = () => { const end = this.current?.sessions.find(x => x.status === 'active')?.restUntil, seconds = Math.ceil(((end || 0) - Date.now()) / 1000); if (seconds <= 0) {
            this.toast(this.t('No hay un descanso activo.', 'No active rest timer.'));
            return;
        } window.location.href = 'shortcuts://run-shortcut?name=GYM%20LOG%20Rest&input=text&text=' + encodeURIComponent(String(seconds)); };
        this.isAppleMobile = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        this.t = (es, en) => this.state.data?.settings.language === 'en' ? en : es;
        this.name = (e) => { const a = this.s.exercises.find(x => x.id === e.id); return this.s.settings.language === 'es' ? (a?.es || e.es) : e.name; };
        this.label = (v) => this.s.settings.language === 'en' ? v : { Chest: 'Pecho', Back: 'Espalda', Shoulders: 'Hombros', Biceps: 'Bíceps', Triceps: 'Tríceps', Forearms: 'Antebrazos', Quads: 'Cuádriceps', Hamstrings: 'Isquiotibiales', Glutes: 'Glúteos', Calves: 'Gemelos', Abs: 'Abdominales', Traps: 'Trapecios', 'Full body': 'Cuerpo completo', Cardio: 'Cardio', Barbell: 'Barra', Dumbbells: 'Mancuernas', Cable: 'Polea', Machine: 'Máquina', 'Smith machine': 'Máquina Smith', Bodyweight: 'Peso corporal', Kettlebells: 'Pesas rusas', Bands: 'Bandas elásticas', Other: 'Otro', Outdoor: 'Al aire libre', Treadmill: 'Cinta de correr', Bicycle: 'Bicicleta', 'Stationary bike': 'Bicicleta fija', 'Stair climber': 'Escaladora', Elliptical: 'Elíptica', 'Rowing machine': 'Remo ergómetro', Pool: 'Piscina', 'Jump rope': 'Cuerda', 'Air bike': 'Bicicleta de aire', 'Ski ergometer': 'Ergómetro de esquí', working: 'Efectiva', warmup: 'Calentamiento', drop: 'Serie descendente', failure: 'Al fallo', backoff: 'Serie de descarga', superset: 'Superserie', restpause: 'Rest-pause', load: 'Carga externa', body: 'Peso corporal', assisted: 'Asistido', time: 'Tiempo', cardio: 'Cardio', weight: 'Peso máximo', average: 'Peso promedio', reps: 'Repeticiones', volume: 'Volumen', sets: 'Series', frequency: 'Frecuencia', seconds: 'Duración', speed: 'Velocidad', distance: 'Distancia', pace: 'Ritmo', dark: 'Oscuro', light: 'Claro', auto: 'Automático' }[v] || v;
        this.applyTheme = (s) => { document.documentElement.dataset.theme = s.settings.theme; document.documentElement.style.setProperty('--accent', s.settings.accent); };
        this.toast = (message) => { clearTimeout(this.messageTick); this.setState({ message }); this.messageTick = setTimeout(() => this.setState({ message: '' }), 4000); };
        this.change = (fn) => { if (!this.current || this.restoring)
            return; const s = clone(this.current); fn(s); this.current = s; this.setState({ data: s, saving: true }); this.applyTheme(s); this.queue = this.queue.catch(() => { }).then(() => this.props.store.save(s)).then(() => { if (this.current === s)
            this.setState({ saving: false, error: '' }); }).catch(e => this.setState({ error: 'Error de almacenamiento / Storage error: ' + String(e), saving: false })); };
        this.nav = (tab) => { if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur(); this.setState({ tab, routineEditing: false, modal: '', editId: '', newExercise: false, editExercise: '' }, () => { window.scrollTo(0, 0); document.querySelector('.main')?.scrollTo(0, 0); }); };
        this.openLibrary = (mode) => this.setState({ modal: 'library', libraryMode: mode, search: '', muscle: '', equip: '', favorites: false, newExercise: false, editExercise: '' });
        this.editSession = (id, fn) => this.change(s => { const x = s.sessions.find(x => x.id === id); if (x) {
            fn(x);
            if (x.status !== 'active') {
                const all = x.exercises.flatMap(e => e.sets);
                x.status = all.length && all.every(z => z.done) ? 'complete' : 'partial';
            }
            x.modified = iso();
        } });
        this.start = (d, date = dateKey()) => { if (this.current?.sessions.some(x => x.status === 'active')) {
            this.nav(1);
            return;
        } if (d && (d.rest || !d.exercises.length)) {
            this.toast(this.t('Este día no tiene ejercicios programados.', 'This day has no scheduled exercises.'));
            return;
        } try {
            this.change(s => { s.sessions.push(startSession(s, d, date)); });
            this.setState({ homeWorkout: 'today' });
            this.nav(1);
        }
        catch (err) {
            this.toast(this.t('No se pudo iniciar la rutina: ', 'Could not start routine: ') + String(err));
        } };
        this.startChoice = (key) => { const date = dateKey(), s = this.current || this.s, d = resolveWorkout(s, date, key); if (key !== 'free' && !d) {
            this.toast(this.t('No hay ejercicios disponibles para esa rutina. Elige otra o inicia una libre.', 'No exercises available for that routine. Choose another or start a free workout.'));
            return;
        } this.start(d, date); };
        this.deleteProgram = (p) => { if (!confirm(this.t('¿Eliminar la rutina de ', 'Delete routine for ') + p.month + '? ' + this.t('Se eliminará la planificación mensual, pero no los entrenamientos realizados, la sesión activa ni las plantillas guardadas.', 'The monthly plan will be removed, but logged workouts, the active session and saved templates will be kept.')))
            return; this.change(s => { s.programs = s.programs.filter(x => x.id !== p.id); }); this.setState({ routineEditing: false, week: 'base', day: 0, homeWorkout: 'today' }); this.toast(this.t('Rutina eliminada. Historial conservado.', 'Routine deleted. History preserved.')); };
        this.editProgram = (fn) => this.change(s => { const p = s.programs.find(p => p.month === this.state.month); if (p) {
            fn(p);
            p.modified = iso();
        } });
        this.editDay = (fn) => this.editProgram(p => { if (this.state.week !== 'base' && !p.weeks[this.state.week])
            p.weeks[this.state.week] = p.days.map(copyDay); fn((this.state.week === 'base' ? p.days : p.weeks[this.state.week])[this.state.day]); });
        this.move = (a, i, n) => { if (i + n >= 0 && i + n < a.length) {
            const [x] = a.splice(i, 1);
            a.splice(i + n, 0, x);
        } };
        this.setEdit = (id, eid, zid, fn) => this.editSession(id, s => { const z = s.exercises.find(e => e.id === eid)?.sets.find(z => z.id === zid); if (z)
            fn(z); });
        this.toggle = (s, e, z) => { if (!z.done && ((['time', 'cardio'].includes(e.exercise.measure) && z.seconds <= 0) || (!['time', 'cardio'].includes(e.exercise.measure) && (z.reps <= 0 || (['drop', 'restpause'].includes(z.kind) && (z.drops || []).some(d => d.reps <= 0)))))) {
            this.toast(this.t('Introduce un valor válido', 'Enter a valid value'));
            return;
        } void this.unlockAudio(); this.editSession(s.id, x => { const set = x.exercises.find(y => y.id === e.id).sets.find(y => y.id === z.id); set.done = !set.done; if (set.done && x.status === 'active' && e.exercise.measure !== 'cardio') {
            if (roundDone(x, e, e.sets.findIndex(y => y.id === z.id)))
                x.restUntil = Date.now() + e.target.rest * 1000;
            else
                x.restUntil = undefined;
        } }); };
        this.header = (kicker, title, action) => React.createElement("header", { className: "page-head select-none" },
            React.createElement("div", null,
                React.createElement("div", { className: "eyebrow" }, kicker),
                React.createElement("h1", null, title)),
            action);
        this.card = (title, children) => React.createElement("section", { className: "card" },
            React.createElement("h2", null, title),
            children);
        this.metric = (label, value, sub) => React.createElement("div", { className: "metric" },
            React.createElement("span", null, label),
            React.createElement("strong", null, value),
            sub && React.createElement("small", null, sub));
        this.openRoutineImport = () => this.setState({ modal: 'routine-import', routineText: '', routinePreview: null, routineDestination: this.state.month, routineError: '' });
        this.previewRoutine = (text) => { try {
            const p = parseRoutine(text, this.s);
            this.setState({ routineText: text, routinePreview: p, routineDestination: p.month, routineError: '' });
        }
        catch (e) {
            this.setState({ routineText: text, routinePreview: null, routineError: String(e) });
        } };
    }
    async componentDidMount() { window.addEventListener('keydown', this.handleKey); window.addEventListener('focus', this.onReturn); window.addEventListener('pageshow', this.onReturn); document.addEventListener('visibilitychange', this.onReturn); navigator.serviceWorker?.addEventListener('controllerchange', this.onControllerChange); navigator.serviceWorker?.addEventListener('message', this.onUpdateMessage); try {
        const s = migrate(await this.props.store.load());
        this.current = s;
        this.setState({ data: s });
        this.applyTheme(s);
        await this.props.store.save(s);
        navigator.storage?.persist?.().catch(() => { });
    }
    catch (e) {
        this.setState({ error: String(e) });
    } this.checkRest(); this.tick = setInterval(() => { this.checkRest(); void this.syncWake(); }, 250); }
    componentWillUnmount() { this.disposed = true; window.removeEventListener('keydown', this.handleKey); window.removeEventListener('focus', this.onReturn); window.removeEventListener('pageshow', this.onReturn); document.removeEventListener('visibilitychange', this.onReturn); navigator.serviceWorker?.removeEventListener('controllerchange', this.onControllerChange); navigator.serviceWorker?.removeEventListener('message', this.onUpdateMessage); clearInterval(this.tick); clearTimeout(this.messageTick); void this.syncWake(); this.audio?.close().catch(() => { }); }
    get s() { return this.state.data; }
    get active() { return this.s.sessions.find(x => x.status === 'active'); }
    get unit() { return this.s.settings.unit; }
    equipmentName(e) { const names = { 'ex-012': ['Máquina de aperturas (pec deck)', 'Pec deck machine'], 'ex-013': ['Máquina de press de pecho', 'Chest press machine'], 'ex-023': ['Máquina de dominadas asistidas', 'Assisted pull-up machine'], 'ex-035': ['Máquina de remo', 'Row machine'], 'ex-045': ['Máquina de press de hombros', 'Shoulder press machine'], 'ex-049': ['Máquina de elevación lateral', 'Lateral raise machine'], 'ex-053': ['Máquina de aperturas inversas', 'Reverse pec deck'], 'ex-069': ['Máquina de curl de bíceps', 'Biceps curl machine'], 'ex-084': ['Máquina de extensión de tríceps', 'Triceps extension machine'], 'ex-097': ['Máquina de sentadilla hack', 'Hack squat machine'], 'ex-098': ['Prensa de piernas', 'Leg press machine'], 'ex-099': ['Prensa de piernas', 'Leg press machine'], 'ex-100': ['Máquina de extensión de cuádriceps', 'Leg extension machine'], 'ex-101': ['Máquina de extensión de cuádriceps', 'Leg extension machine'], 'ex-114': ['Máquina de curl femoral acostado', 'Lying leg curl machine'], 'ex-115': ['Máquina de curl femoral sentado', 'Seated leg curl machine'], 'ex-116': ['Máquina de curl femoral de pie', 'Standing leg curl machine'], 'ex-122': ['Máquina de hip thrust', 'Hip thrust machine'], 'ex-127': ['Máquina de abducción de cadera', 'Hip abduction machine'], 'ex-132': ['Máquina de gemelos de pie', 'Standing calf raise machine'], 'ex-133': ['Máquina de gemelos sentado', 'Seated calf raise machine'], 'ex-141': ['Máquina de abdominales', 'Abdominal crunch machine'] }; const n = names[e.id]; return e.equipment === 'Machine' && n ? this.t(...n) : this.label(e.equipment); }
    get du() { return this.s.settings.distanceUnit || 'km'; }
    groupSelect(value, change) { return React.createElement("div", { className: "group-control" },
        React.createElement("span", { className: "muted" }, this.t('Tipo de agrupación', 'Exercise grouping')),
        React.createElement("div", { className: "row grouping-buttons" },
            React.createElement("button", { type: "button", "aria-pressed": !value, className: !value ? 'selected' : '', onClick: () => change('') }, this.t('Serie simple', 'Single exercise')),
            React.createElement("button", { type: "button", "aria-pressed": !!value, className: value ? 'selected' : '', onClick: () => change(value || 'A') }, this.t('Superserie', 'Superset'))),
        value && field(this.t('Grupo de superserie', 'Superset group'), React.createElement("select", { value: value, onChange: ev => change(ev.target.value) }, 'ABCDEFGH'.split('').map(k => React.createElement("option", { key: k, value: k },
            this.t('Superserie', 'Superset'),
            " ",
            k))))); }
    groupEdit(s, e) { return React.createElement("div", { className: "group-link" },
        this.groupSelect(e.target.group, v => this.editSession(s.id, x => { const l = x.exercises.find(y => y.id === e.id); l.target.group = v || undefined; if (!v) {
            if (l.target.kind === 'superset')
                l.target.kind = 'working';
            for (const z of l.sets)
                if (z.kind === 'superset')
                    z.kind = 'working';
        } })),
        e.target.group && React.createElement("small", { className: "accent" }, s.exercises.filter(x => x.target.group === e.target.group).map(x => this.name(x.exercise)).join(' + '))); }
    cardioCard(s, e, i) { const z = e.sets[0]; if (!z)
        return null; const c = z.cardio || { distanceKm: 0 }, u = this.du, d = distance(c.distanceKm, u), edit = (fn) => this.setEdit(s.id, e.id, z.id, fn), ce = (key, n) => edit(x => { x.cardio = { distanceKm: 0, ...x.cardio, [key]: n }; }), speed = z.seconds ? d * 3600 / z.seconds : 0; return React.createElement("section", { key: e.id, className: "card exercise" },
        React.createElement("div", { className: "exercise-head" },
            React.createElement("div", null,
                React.createElement("div", { className: "eyebrow" },
                    "CARDIO \u00B7 ",
                    this.equipmentName(e.exercise)),
                React.createElement("h2", null, this.name(e.exercise))),
            React.createElement("div", { className: "tiny-actions" },
                React.createElement("button", { onClick: () => this.editSession(s.id, x => this.move(x.exercises, i, -1)) }, "\u2191"),
                React.createElement("button", { onClick: () => this.editSession(s.id, x => this.move(x.exercises, i, 1)) }, "\u2193"),
                React.createElement("button", { onClick: () => { if (confirm(this.t('¿Eliminar actividad?', 'Remove activity?')))
                        this.editSession(s.id, x => x.exercises = x.exercises.filter(y => y.id !== e.id)); } }, "\u00D7"))),
        React.createElement("div", { className: "target-grid" },
            field(this.t('Minutos', 'Minutes'), num('Minutes', Math.floor(z.seconds / 60), n => edit(x => x.seconds = n * 60 + x.seconds % 60), 0, 1440)),
            field(this.t('Segundos', 'Seconds'), num('Seconds', z.seconds % 60, n => edit(x => x.seconds = Math.floor(x.seconds / 60) * 60 + n), 0, 59)),
            field(this.t('Distancia', 'Distance') + ' (' + u + ')', num('Distance', Math.round(d * 1000) / 1000, n => ce('distanceKm', toKm(n, u)), 0, 1000, .01)),
            field(this.t('Velocidad', 'Speed') + ' (' + u + '/h)', num('Speed', Math.round(speed * 100) / 100, n => { if (z.seconds > 0)
                ce('distanceKm', toKm(n * z.seconds / 3600, u));
            else
                this.toast(this.t('Ingresa primero la duración', 'Enter duration first')); }, 0, 200, .1))),
        button(this.t('Introducir ritmo (min:seg)', 'Enter pace (min:sec)'), () => { const v = prompt(this.t('Ritmo por ', 'Pace per ') + u, '6:00'); if (v && /^\d{1,3}:[0-5]\d$/.test(v) && z.seconds > 0) {
            const [m, s] = v.split(':').map(Number), p = m * 60 + s;
            if (p > 0)
                ce('distanceKm', toKm(z.seconds / p, u));
        } }),
        React.createElement("div", { className: "metrics three" },
            this.metric(this.t('Ritmo', 'Pace'), d > 0 && z.seconds > 0 ? time(z.seconds / d * 1000) : '—', 'min/' + u),
            this.metric(this.t('Velocidad', 'Speed'), fmt(speed), u + '/h'),
            this.metric(this.t('Duración', 'Duration'), time(z.seconds * 1000))),
        React.createElement("details", null,
            React.createElement("summary", null, this.t('Datos opcionales', 'Optional metrics')),
            React.createElement("div", { className: "target-grid" },
                [['incline', 'Inclinación (%)', 'Incline (%)', 100], ['resistance', 'Resistencia / nivel', 'Resistance / level', 100], ['watts', 'Potencia (W)', 'Power (W)', 3000], ['hr', 'FC promedio', 'Average HR', 250], ['maxHr', 'FC máxima', 'Max HR', 250], ['calories', 'Calorías', 'Calories', 10000], ['steps', 'Pisos / saltos', 'Floors / jumps', 100000], ['work', 'Intervalo activo (s)', 'Work interval (s)', 3600], ['rest', 'Intervalo descanso (s)', 'Rest interval (s)', 3600]].map(([k, es, en, max]) => React.createElement(React.Fragment, { key: k }, field(this.t(es, en), num(en, c[k] ?? '', n => ce(k, n), 0, max, .1)))),
                field('RPE', num('RPE', z.rpe ?? '', n => edit(x => x.rpe = n), 0, 10, .1)))),
        React.createElement("input", { placeholder: this.t('Notas', 'Notes'), value: z.notes, onChange: ev => edit(x => x.notes = ev.target.value) }),
        button(z.done ? this.t('Completado ✓', 'Completed ✓') : this.t('Completar cardio', 'Complete cardio'), () => this.toggle(s, e, z), z.done ? 'secondary full' : 'primary')); }
    dropFields(z, edit) { return React.createElement("div", { className: "drop-fields" },
        React.createElement("small", { className: "accent" }, this.t('Etapas adicionales · peso y repeticiones', 'Additional stages · weight and reps')),
        React.createElement("small", null,
            this.t('Etapa · Peso', 'Stage · Weight'),
            " (",
            this.unit,
            ") \u00B7 ",
            this.t('Reps', 'Reps'),
            " \u00B7 RIR"),
        (z.drops || []).map((d, i) => React.createElement("div", { className: "drop-row", key: d.id },
            React.createElement("span", null,
                z.kind === 'drop' ? 'Drop' : 'Mini',
                " ",
                i + 1),
            num('Weight', display(d.weight, this.unit), n => edit(x => x.drops[i].weight = kg(n, this.unit)), 0, 10000, .01),
            num('Reps', d.reps, n => edit(x => x.drops[i].reps = n), 0, 500),
            num('RIR', d.rir ?? '', n => edit(x => x.drops[i].rir = n), 0, 20, .1),
            z.kind === 'restpause' && num('Rest seconds', d.seconds ?? 0, n => edit(x => x.drops[i].seconds = n), 0, 3600),
            React.createElement("button", { onClick: () => edit(x => x.drops.splice(i, 1)) }, "\u00D7"))),
        button(this.t('+ Agregar etapa', '+ Add stage'), () => edit(x => { const last = x.drops?.slice(-1)[0]; x.done = false; (x.drops ?? (x.drops = [])).push({ id: uid(), weight: (last?.weight ?? x.weight) * (x.kind === 'drop' ? .8 : 1), reps: 0, rir: null, seconds: 0 }); })),
        React.createElement("small", null,
            this.t('Volumen de la serie', 'Set volume'),
            ": ",
            fmt(display(segments(z).reduce((n, d) => n + d.weight * d.reps, 0), this.unit)),
            " ",
            this.unit)); }
    get program() { return this.s.programs.find(p => p.month === this.state.month); }
    get days() { const p = this.program; return p ? (this.state.week === 'base' ? p.days : p.weeks[this.state.week] || p.days) : []; }
    get day() { return this.days[this.state.day]; }
    ;
    homeWorkoutPicker(date) { const s = this.s, choices = workoutChoices(s, date), today = resolveWorkout(s, date, 'today'), requested = this.state.homeWorkout, selection = requested === 'today' && !today ? 'free' : requested === 'today' || requested === 'free' || choices.some(x => x.key === requested) ? requested : 'free', selected = resolveWorkout(s, date, selection), groups = new Map(); for (const x of choices) {
        const group = x.template ? this.t('Plantillas guardadas', 'Saved templates') : `${fromDate(x.month + '-01').toLocaleDateString(s.settings.language, { month: 'long', year: 'numeric' })}${x.programName ? ' · ' + x.programName : ''}${x.archived ? ' · ' + this.t('Archivada', 'Archived') : ''}`;
        if (!groups.has(group))
            groups.set(group, []);
        groups.get(group).push(x);
    } return React.createElement("div", { className: "home-workout-picker" },
        field(this.t('Elegir entrenamiento', 'Choose workout'), React.createElement("select", { "aria-label": this.t('Elegir entrenamiento', 'Choose workout'), value: selection, onChange: e => this.setState({ homeWorkout: e.target.value }) },
            today && React.createElement("option", { value: "today" },
                this.t('Rutina de hoy', 'Today’s routine'),
                " \u00B7 ",
                today.name || this.t('Sin nombre', 'Unnamed')),
            React.createElement("option", { value: "free" }, this.t('Entrenamiento libre', 'Free workout')),
            Array.from(groups, ([group, items]) => React.createElement("optgroup", { key: group, label: group }, items.map(x => React.createElement("option", { key: x.key, value: x.key }, x.template ? x.day.name || this.t('Sin nombre', 'Unnamed') : `${(s.settings.language === 'es' ? weekdays : english)[x.weekday]} · ${x.day.name || this.t('Sin nombre', 'Unnamed')}${x.week !== 'base' ? ' · ' + this.t('Semana', 'Week') + ' ' + x.week : ' · ' + this.t('Semana base', 'Base week')}`)))))),
        React.createElement("p", { className: "muted workout-choice-preview" }, selected ? `${selected.exercises.length} ${this.t('ejercicios', 'exercises')} · ${selected.name || this.t('Rutina', 'Routine')}` : this.t('Agrega los ejercicios durante la sesión.', 'Add exercises during the session.')),
        selection !== 'today' && selection !== 'free' && React.createElement("small", { className: "muted" }, this.t('Se registra hoy sin cambiar el calendario.', 'Logged today without changing the schedule.')),
        selected && React.createElement("details", { className: "workout-preview" },
            React.createElement("summary", null, this.t('Ver ejercicios de esta rutina', 'View exercises in this routine')),
            selected.exercises.map(t => { const e = s.exercises.find(x => x.id === t.exerciseId); return React.createElement("div", { className: "line-item", key: t.id },
                React.createElement("div", null,
                    e ? this.name(e) : t.exerciseId,
                    React.createElement("small", null,
                        e?.measure === 'cardio' ? `${(t.duration || 0) / 60} min` : `${t.sets} × ${t.min}–${t.max} · RIR ${t.rir}`,
                        t.group ? ' · ' + this.t('Superserie', 'Superset') + ' ' + t.group : ''))); })),
        React.createElement("button", { className: "primary", onClick: () => this.startChoice(selection) },
            React.createElement(Icon, { name: "dumbbell" }),
            this.t('Iniciar entrenamiento', 'Start workout'))); }
    dashboard() { const s = this.s, now = dateKey(), start = weekStart(now, s.settings.weekStart), month = now.slice(0, 7), all = completed(s), w = all.filter(x => x.date >= start && x.date <= now), m = all.filter(x => x.date.startsWith(month) && x.date <= now), sum = (xs, key) => xs.reduce((n, x) => n + stats(x, s.settings.warmups)[key], 0), today = planned(s, now), vis = (x) => s.settings.dashboard.includes(x), prevMonth = shiftDate(month + '-01', -1).slice(0, 7), prev = all.filter(x => x.date.startsWith(prevMonth)); let expected = 0, fulfilled = 0; for (let d = month + '-01'; d <= now; d = shiftDate(d, 1)) {
        const p = planned(s, d);
        if (p && !p.rest && p.exercises.length) {
            expected++;
            if (m.some(x => x.date === d && x.status === 'complete' && (x.dayId === p.id || x.name === p.name)))
                fulfilled++;
        }
    } let streak = 0; for (let d = all.some(x => x.date === now) ? now : shiftDate(now, -1); all.some(x => x.date === d); d = shiftDate(d, -1))
        streak++; const rec = records(s).events.slice(-5).reverse(); return React.createElement(React.Fragment, null,
        this.header('GYM / LOG', s.settings.name ? this.t('Hola, ', 'Hi, ') + s.settings.name : this.t('Tu entrenamiento', 'Your training'), React.createElement("span", { className: "pill" },
            React.createElement("i", null),
            " LOCAL")),
        React.createElement("p", { className: "muted date-line" }, fromDate(now).toLocaleDateString(s.settings.language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
        React.createElement("section", { className: "hero" },
            React.createElement("div", { className: "eyebrow" }, this.t('HOY', 'TODAY')),
            React.createElement("h2", null, this.active ? this.active.name : today && !today.rest ? today.name || this.t('Entrenamiento programado', 'Scheduled workout') : this.t('Entrena a tu ritmo', 'Train at your pace')),
            React.createElement("p", null, this.active ? this.t('Sesión en curso', 'Session in progress') : today && !today.rest ? `${today.exercises.length} ${this.t('ejercicios programados', 'scheduled exercises')}` : this.t('Sin sesión programada. Puedes iniciar una libre.', 'No scheduled session. Start a free workout.')),
            this.active ? React.createElement("button", { className: "primary", onClick: () => this.nav(1) },
                React.createElement(Icon, { name: "dumbbell" }),
                this.t('Continuar entrenamiento', 'Resume workout')) : this.homeWorkoutPicker(now)),
        React.createElement("div", { className: "week-strip" }, Array.from({ length: 7 }, (_, i) => { const d = shiftDate(start, i), p = planned(s, d), done = all.some(x => x.date === d); return React.createElement("button", { className: (d === now ? 'today ' : '') + (done ? 'done' : ''), key: d, onClick: () => this.setState({ tab: 3, progressTab: 'calendar', date: d, month: d.slice(0, 7) }) },
            React.createElement("small", null, fromDate(d).toLocaleDateString(s.settings.language, { weekday: 'short' })),
            React.createElement("strong", null, Number(d.slice(-2))),
            React.createElement("i", { className: done ? 'solid' : p && !p.rest ? 'planned' : '' })); })),
        React.createElement("div", { className: "section-title" }, this.t('Actividad', 'Activity')),
        React.createElement("div", { className: "metrics" },
            vis('week') && this.metric(this.t('Esta semana', 'This week'), w.length, this.t('entrenamientos', 'workouts')),
            vis('month') && this.metric(this.t('Este mes', 'This month'), m.length, this.t('entrenamientos', 'workouts')),
            vis('volume') && this.metric(this.t('Volumen semanal', 'Weekly volume'), fmt(display(sum(w, 'volume'), this.unit)), this.unit),
            vis('volume') && this.metric(this.t('Volumen mensual', 'Monthly volume'), fmt(display(sum(m, 'volume'), this.unit)), this.unit),
            vis('time') && this.metric(this.t('Tiempo mensual', 'Monthly time'), sum(m, 'minutes'), 'min'),
            vis('compliance') && this.metric(this.t('Cumplimiento', 'Adherence'), expected ? `${Math.round(fulfilled / expected * 100)}%` : '—', `${fulfilled}/${expected}`),
            vis('streak') && this.metric(this.t('Racha', 'Streak'), streak, this.t('días consecutivos', 'consecutive days')),
            vis('comparison') && this.metric(this.t('Mes anterior', 'Previous month'), `${m.length} / ${prev.length}`, this.t('sesiones, mes actual / anterior', 'sessions, current / previous'))),
        this.card(this.t('Cardio', 'Cardio'), React.createElement("div", { className: "metrics" },
            this.metric(this.t('Minutos esta semana', 'Minutes this week'), fmt(w.reduce((n, x) => n + stats(x).cardioSeconds, 0) / 60)),
            this.metric(this.t('Distancia esta semana', 'Distance this week'), fmt(distance(w.reduce((n, x) => n + stats(x).cardioKm, 0), this.du)), this.du),
            this.metric(this.t('Minutos este mes', 'Minutes this month'), fmt(m.reduce((n, x) => n + stats(x).cardioSeconds, 0) / 60)),
            this.metric(this.t('Distancia este mes', 'Distance this month'), fmt(distance(m.reduce((n, x) => n + stats(x).cardioKm, 0), this.du)), this.du))),
        vis('records') && this.card(this.t('Récords recientes', 'Recent records'), rec.length ? rec.map((r, i) => React.createElement("div", { className: "line-item", key: i },
            React.createElement("div", null,
                React.createElement("strong", null, this.name(r.exercise)),
                React.createElement("small", null,
                    r.date,
                    " \u00B7 ",
                    r.type)),
            React.createElement("span", { className: "accent" }, r.type === 'cardio duration' ? time(r.value * 1000) : r.type === 'cardio speed' ? fmt(distance(r.value, this.du)) + ' ' + this.du + '/h' : r.type === 'cardio distance' ? fmt(distance(r.value, this.du)) + ' ' + this.du : fmt(['weight', 'volume', '1RM'].includes(r.type) ? display(r.value, this.unit) : r.value)))) : React.createElement("p", { className: "muted" }, this.t('Tus récords aparecerán después de entrenar.', 'Records appear after logging a workout.'))),
        vis('body') && this.card(this.t('Peso corporal', 'Body weight'), React.createElement(Graph, { label: "Body weight", data: s.body.filter(b => b.weight !== undefined).sort((a, b) => a.date.localeCompare(b.date)).map(b => ({ date: b.date, value: display(b.weight, this.unit) })) })),
        all.length > 0 && this.card(this.t('Último entrenamiento', 'Last workout'), React.createElement("button", { className: "line-item", onClick: () => this.setState({ tab: 1, editId: all[all.length - 1].id }) },
            React.createElement("div", null,
                all[all.length - 1].name,
                React.createElement("small", null, all[all.length - 1].date)),
            React.createElement(Icon, { name: "chevron" })))); }
    train() {
        const x = this.state.editId ? this.s.sessions.find(x => x.id === this.state.editId) : this.active;
        if (!x)
            return React.createElement(React.Fragment, null,
                this.header(this.t('REGISTRO', 'LOG'), this.t('Entrenar', 'Train')),
                React.createElement("section", { className: "hero" },
                    React.createElement("h2", null, this.t('Listo para entrenar', 'Ready to train')),
                    React.createElement("p", null, this.t('Elige la rutina de hoy, de otro día o una sesión libre.', 'Choose today’s routine, another day or a free workout.')),
                    resolveWorkout(this.s, dateKey(), 'today') ? React.createElement("button", { className: "secondary full", onClick: () => this.startChoice('today') },
                        this.t('Iniciar rutina de hoy', 'Start today’s routine'),
                        " \u00B7 ",
                        resolveWorkout(this.s, dateKey(), 'today').name || this.t('Sin nombre', 'Unnamed')) : React.createElement("p", { className: "muted" }, this.t('Hoy no hay una rutina con ejercicios programados.', 'No workout with exercises scheduled today.')),
                    this.homeWorkoutPicker(dateKey()),
                    button(this.t('Entrenamiento libre', 'Free workout'), () => this.startChoice('free'), 'secondary full')),
                this.card(this.t('Historial', 'History'), completed(this.s).reverse().map(s => React.createElement("button", { className: "line-item", key: s.id, onClick: () => this.setState({ editId: s.id }) },
                    React.createElement("div", null,
                        s.name,
                        React.createElement("small", null,
                            s.date,
                            " \u00B7 ",
                            stats(s).sets,
                            " sets")),
                    React.createElement(Icon, { name: "chevron" })))));
        const live = x.status === 'active', st = stats(x, this.s.settings.warmups), total = x.exercises.reduce((a, e) => a + e.sets.length, 0), done = x.exercises.reduce((a, e) => a + e.sets.filter(z => z.done).length, 0), rest = x.restUntil ? Math.max(0, x.restUntil - this.state.now) : 0;
        return React.createElement(React.Fragment, null,
            this.header(live ? this.t('SESIÓN ACTIVA', 'ACTIVE SESSION') : x.date, x.name, React.createElement("span", { className: "pill" }, time((x.end || x.pausedAt || this.state.now) - x.start - x.pausedMs))),
            React.createElement("div", { className: "row" },
                field(this.t('Nombre de sesión', 'Session name'), React.createElement("input", { value: x.name, onChange: e => this.editSession(x.id, s => s.name = e.target.value) })),
                !live && button(this.t('Volver', 'Back'), () => this.setState({ editId: '' }))),
            React.createElement("div", { className: "metrics three" },
                this.metric(this.t('Completados', 'Completed'), `${done}/${total}`),
                this.metric(this.t('Ejercicios', 'Exercises'), `${x.exercises.filter(e => e.sets.length && e.sets.every(z => z.done)).length}/${x.exercises.length}`),
                this.metric(this.t('Volumen', 'Volume'), fmt(display(st.volume, this.unit)), this.unit)),
            React.createElement("div", { className: "progress" },
                React.createElement("i", { style: { width: (total ? done / total * 100 : 0) + '%' } })),
            live && React.createElement("section", { className: "timer card" },
                React.createElement("div", null,
                    React.createElement("small", null, this.t('DESCANSO', 'REST TIMER')),
                    React.createElement("strong", { className: rest ? 'accent' : '' }, time(rest))),
                React.createElement("div", { className: "timer-buttons" },
                    [30, 60, 90, 120, 180, 240].map(n => React.createElement("button", { key: n, onClick: () => this.startRest(x.id, n) },
                        n,
                        "s")),
                    React.createElement("button", { onClick: () => { const n = Number(prompt(this.t('Segundos de descanso', 'Rest seconds'), '90')); if (Number.isFinite(n) && n > 0 && n <= 3600)
                            this.startRest(x.id, n); } }, "Custom"),
                    React.createElement("button", { onClick: () => this.editSession(x.id, s => s.restUntil = undefined) }, this.t('Detener', 'Stop'))),
                React.createElement("div", { className: "rest-options" },
                    button(this.t('Probar sonido', 'Test sound'), () => { void this.unlockAudio()?.then(() => { if (!this.playRestSound())
                        this.toast(this.t('No se pudo reproducir el sonido.', 'Could not play sound.')); }); }),
                    React.createElement("label", { className: "switch" },
                        React.createElement("input", { type: "checkbox", checked: this.state.keepAwake, onChange: ev => this.setState({ keepAwake: ev.target.checked, wakeStatus: '' }, () => { this.wakeAttemptAt = 0; void this.syncWake(); }) }),
                        this.t('Mantener pantalla activa durante el descanso', 'Keep screen awake during rest')),
                    this.state.wakeStatus && React.createElement("small", { role: "status" }, this.state.wakeStatus),
                    this.isAppleMobile() && rest > 0 && button(this.t('Temporizador del iPhone (Atajo)', 'iPhone timer (Shortcut)'), this.nativeRest, 'secondary full'),
                    React.createElement("small", null, this.t('El sonido en segundo plano no está garantizado. Para bloquear el teléfono, usa Reloj/Siri o configura el atajo en Perfil.', 'Background sound is not guaranteed. To lock your phone, use Clock/Siri or set up the shortcut in Profile.')))),
            x.exercises.map((e, i) => this.exerciseCard(x, e, i)),
            button(this.t('+ Agregar ejercicio', '+ Add exercise'), () => this.openLibrary('session'), 'secondary full'),
            live ? React.createElement(React.Fragment, null,
                React.createElement("div", { className: "row" },
                    button(x.pausedAt ? this.t('Reanudar', 'Resume') : this.t('Pausar', 'Pause'), () => this.editSession(x.id, s => { if (s.pausedAt) {
                        s.pausedMs += Date.now() - s.pausedAt;
                        s.pausedAt = undefined;
                    }
                    else
                        s.pausedAt = Date.now(); })),
                    button(this.t('Finalizar entrenamiento', 'Finish workout'), () => { if (!done) {
                        this.toast(this.t('Completa al menos una serie', 'Complete at least one set'));
                        return;
                    } if (!confirm(this.t('¿Finalizar sesión?', 'Finish session?')))
                        return; this.editSession(x.id, s => { s.end = Date.now(); if (s.pausedAt) {
                        s.pausedMs += s.end - s.pausedAt;
                        s.pausedAt = undefined;
                    } s.restUntil = undefined; s.status = done === total ? 'complete' : 'partial'; }); this.setState({ summary: x.id, modal: 'summary', editId: '' }); }, 'primary')),
                button(this.t('Descartar sesión', 'Discard session'), () => { if (confirm(this.t('¿Eliminar sesión activa?', 'Delete active session?')))
                    this.change(s => s.sessions = s.sessions.filter(y => y.id !== x.id)); }, 'danger full')) : React.createElement("div", { className: "row" },
                button(this.t('Ver resumen', 'View summary'), () => this.setState({ summary: x.id, modal: 'summary' })),
                button(this.t('Eliminar entrenamiento', 'Delete workout'), () => { if (confirm(this.t('¿Eliminar este entrenamiento y recalcular récords?', 'Delete workout and recalculate records?'))) {
                    this.change(s => s.sessions = s.sessions.filter(y => y.id !== x.id));
                    this.setState({ editId: '' });
                } }, 'danger')));
    }
    exerciseCard(s, e, i) { if (e.exercise.measure === 'cardio')
        return this.cardioCard(s, e, i); const id = s.id, old = previous(this.s, e.exercise.id, s.start), u = this.unit, mode = e.exercise.measure, pr = records(this.s, e.exercise.id).best.find(x => x.type === 'weight'), suggest = progression(this.s, e); return React.createElement("section", { className: "card exercise", key: e.id },
        React.createElement("div", { className: "exercise-head" },
            React.createElement("div", null,
                React.createElement("div", { className: "eyebrow" },
                    this.label(e.exercise.muscle),
                    " \u00B7 ",
                    this.equipmentName(e.exercise)),
                React.createElement("h2", null, this.name(e.exercise)),
                React.createElement("small", { className: "muted" },
                    e.exercise.name !== this.name(e.exercise) ? e.exercise.name + ' · ' : '',
                    e.target.sets,
                    " \u00D7 ",
                    e.target.min,
                    "\u2013",
                    e.target.max,
                    " \u00B7 RIR ",
                    e.target.rir)),
            React.createElement("div", { className: "tiny-actions" },
                React.createElement("button", { "aria-label": "Move up", onClick: () => this.editSession(id, x => this.move(x.exercises, i, -1)) }, "\u2191"),
                React.createElement("button", { "aria-label": "Move down", onClick: () => this.editSession(id, x => this.move(x.exercises, i, 1)) }, "\u2193"),
                React.createElement("button", { "aria-label": "Remove exercise", onClick: () => { if (confirm('Remove exercise?'))
                        this.editSession(id, x => x.exercises = x.exercises.filter(y => y.id !== e.id)); } }, "\u00D7"))),
        React.createElement("div", { className: "subline" },
            old ? `${this.t('Anterior', 'Previous')}: ${old.session.date}` : this.t('Primera sesión', 'First session'),
            " ",
            pr ? ` · PR ${display(pr.value, u)} ${u}` : ''),
        this.groupEdit(s, e),
        React.createElement("div", { className: "subline accent" },
            suggest[0],
            " \u00B7 ",
            suggest[1]),
        React.createElement("div", { className: "set-head set-grid" },
            React.createElement("span", null, "SET"),
            React.createElement("span", null, "PREV"),
            React.createElement("span", null, mode === 'time' ? 'SEC' : mode === 'assisted' ? `ASSIST ${u}` : u.toUpperCase()),
            React.createElement("span", null, "REPS"),
            React.createElement("span", null, "RIR"),
            React.createElement("span", null, "\u2713")),
        e.sets.map((z, j) => { const p = old?.log.sets.filter(x => x.done)[j]; const edit = (fn) => this.setEdit(id, e.id, z.id, fn); return React.createElement("div", { key: z.id, className: 'set-wrap ' + (z.done ? 'checked' : '') },
            React.createElement("div", { className: "set-grid" },
                React.createElement("span", { className: "set-index" }, j + 1),
                React.createElement("span", { className: "previous" }, p ? (mode === 'time' ? `${p.seconds}s` : `${display(p.weight, u)}×${p.reps}`) : '—'),
                mode === 'time' ? num(`Set ${j + 1} seconds`, z.seconds, n => edit(x => x.seconds = n), 0, 86400) : num(`Set ${j + 1} weight`, display(z.weight, u), n => edit(x => x.weight = kg(n, u)), 0, 10000, .01),
                num(`Set ${j + 1} reps`, z.reps, n => edit(x => x.reps = n), 0, 500),
                React.createElement("input", { "aria-label": `Set ${j + 1} RIR`, type: "number", inputMode: "decimal", min: "0", max: "20", value: z.rir ?? '', placeholder: "\u2013", onChange: ev => { const v = ev.target.value; if (v === '' || (+v >= 0 && +v <= 20))
                        edit(x => x.rir = v === '' ? null : +v); } }),
                React.createElement("button", { className: 'check ' + (z.done ? 'on' : ''), "aria-label": `Complete set ${j + 1}`, "aria-pressed": z.done, onClick: () => this.toggle(s, e, z) },
                    React.createElement(Icon, { name: "check", size: 19 }))),
            React.createElement("details", { className: "set-details" },
                React.createElement("summary", null,
                    this.label(z.kind),
                    " \u00B7 ",
                    this.t('Opciones de serie', 'Set options')),
                React.createElement("div", { className: "row wrap" },
                    field(this.t('Tipo de serie', 'Set type'), React.createElement("select", { value: z.kind, onChange: ev => edit(x => x.kind = ev.target.value) }, kinds.map(k => React.createElement("option", { key: k, value: k }, this.label(k))))),
                    field('RPE', React.createElement("input", { type: "number", inputMode: "decimal", min: "0", max: "10", value: z.rpe ?? '', onChange: ev => { const v = ev.target.value; if (v === '' || (+v >= 0 && +v <= 10))
                            edit(x => x.rpe = v === '' ? null : +v); } })),
                    button('− / + ' + u, () => { const n = Number(prompt(`Weight change (${u})`, String(display(e.target.increment, u)))); if (Number.isFinite(n))
                        edit(x => x.weight = Math.max(0, x.weight + kg(n, u))); }),
                    button('− rep', () => edit(x => x.reps = Math.max(0, x.reps - 1))),
                    button('+ rep', () => edit(x => x.reps = Math.min(500, x.reps + 1))),
                    button('− ' + u, () => edit(x => x.weight = Math.max(0, x.weight - e.target.increment))),
                    button('+ ' + u, () => edit(x => x.weight += e.target.increment)),
                    button(this.t('Eliminar serie', 'Delete set'), () => { if (confirm('Delete set?'))
                        this.editSession(id, x => { const l = x.exercises.find(y => y.id === e.id); l.sets = l.sets.filter(y => y.id !== z.id); }); }, 'danger')),
                React.createElement("input", { placeholder: this.t('Notas de la serie', 'Set notes'), value: z.notes, onChange: ev => edit(x => x.notes = ev.target.value) })),
            ['drop', 'restpause'].includes(z.kind) && this.dropFields(z, edit)); }),
        React.createElement("div", { className: "row" },
            React.createElement("button", { className: "text-button", onClick: () => this.editSession(id, x => { const l = x.exercises.find(y => y.id === e.id); const last = l.sets[l.sets.length - 1]; l.sets.push({ id: uid(), weight: last?.weight ?? 0, reps: last?.reps ?? e.target.min, rir: null, rpe: null, done: false, kind: 'working', notes: '', seconds: last?.seconds ?? 0 }); }) }, this.t('+ Serie', '+ Set')),
            field(this.t('Descanso (s)', 'Rest (s)'), num('Rest seconds', e.target.rest, n => this.editSession(id, x => x.exercises.find(y => y.id === e.id).target.rest = n), 0, 3600)),
            button(this.t('Reemplazar', 'Replace'), () => this.openLibrary('replace:' + e.id))),
        React.createElement("input", { placeholder: this.t('Notas del ejercicio', 'Exercise notes'), value: e.notes, onChange: ev => this.editSession(id, x => x.exercises.find(y => y.id === e.id).notes = ev.target.value) })); }
    routineImport() { const p = this.state.routinePreview, month = this.state.routineDestination, existing = this.s.programs.some(x => x.month === month); return React.createElement(React.Fragment, null,
        React.createElement("p", null, this.t('Importa un archivo de rutina o pega el JSON de ChatGPT. No se modifica el historial ni el perfil.', 'Import a routine file or paste JSON from ChatGPT. History and profile are not modified.')),
        field(this.t('Archivo JSON', 'JSON file'), React.createElement("input", { type: "file", accept: ".json,application/json,text/plain", onChange: async (e) => { const f = e.target.files?.[0]; if (!f)
                return; if (f.size > 2000000) {
                this.setState({ routinePreview: null, routineError: 'File too large / Archivo demasiado grande' });
                return;
            } try {
                this.previewRoutine(await f.text());
            }
            catch (err) {
                this.setState({ routinePreview: null, routineError: String(err) });
            } } })),
        field(this.t('Pegar JSON', 'Paste JSON'), React.createElement("textarea", { rows: 6, value: this.state.routineText, onChange: e => this.setState({ routineText: e.target.value, routinePreview: null, routineError: '' }) })),
        button(this.t('Validar y previsualizar', 'Validate and preview'), () => this.previewRoutine(this.state.routineText), 'primary'),
        this.state.routineError && React.createElement("p", { role: "alert", className: "error" }, this.state.routineError),
        p && React.createElement(React.Fragment, null, this.card(p.name || this.t('Programa', 'Program'), React.createElement(React.Fragment, null,
            React.createElement("p", null, p.goal),
            field(this.t('Mes de destino', 'Destination month'), React.createElement("input", { type: "month", value: month, onChange: e => this.setState({ routineDestination: e.target.value }) })),
            p.days.map((d, i) => React.createElement("details", { key: d.id },
                React.createElement("summary", null,
                    (this.s.settings.language === 'es' ? weekdays : english)[i],
                    " \u00B7 ",
                    d.name || this.t('Descanso', 'Rest'),
                    " \u00B7 ",
                    d.exercises.length),
                d.exercises.map(t => React.createElement("div", { key: t.id, className: "line-item" },
                    React.createElement("div", null,
                        this.name(this.s.exercises.find(e => e.id === t.exerciseId)),
                        React.createElement("small", null,
                            t.sets,
                            " \u00D7 ",
                            t.min,
                            "\u2013",
                            t.max,
                            " \u00B7 RIR ",
                            t.rir,
                            t.group ? ' · SS ' + t.group : '',
                            t.duration ? ' · ' + t.duration / 60 + ' min' : '',
                            t.drops?.length ? ' · ' + t.drops.length + ' drops' : '')))))),
            React.createElement("p", null,
                Object.keys(p.weeks).length,
                " ",
                this.t('semanas personalizadas', 'custom weeks')),
            existing && React.createElement("p", { className: "error" }, this.t('Ya existe una rutina en este mes. Solo se reemplazará si lo confirmas; las sesiones y reprogramaciones existentes se conservan.', 'A routine already exists for this month. Replacement requires confirmation; existing sessions and reschedules are preserved.')),
            button(this.t('Importar programa', 'Import program'), () => { try {
                if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
                    throw Error('Invalid month');
                if (existing && !confirm(this.t('¿Reemplazar únicamente el programa de ' + month + '?', 'Replace only the program for ' + month + '?')))
                    return;
                this.change(s => { s.programs = importRoutine(s, p, month, existing).programs; });
                this.setState({ modal: '', month, week: 'base', day: 0, routineEditing: false, routinePreview: null, routineText: '' });
                this.toast(this.t('Programa importado', 'Program imported'));
            }
            catch (e) {
                this.setState({ routineError: String(e) });
            } }, 'primary'))))); }
    routines() { const p = this.program, d = this.day, week = this.state.week; const editing = !!p && this.state.routineEditing; return React.createElement(React.Fragment, null,
        this.header(this.t('PLANIFICACIÓN', 'PLANNING'), editing ? this.t('Editar rutina', 'Edit routine') : this.t('Rutinas', 'Routines')),
        editing ? React.createElement("button", { className: "back-home", onClick: () => { if (document.activeElement instanceof HTMLElement)
                document.activeElement.blur(); this.setState({ routineEditing: false, modal: '' }, () => { window.scrollTo(0, 0); document.querySelector('.main')?.scrollTo(0, 0); }); } },
            "\u2190 ",
            this.t('Volver a Rutinas', 'Back to Routines')) : React.createElement(React.Fragment, null,
            React.createElement("div", { className: "row wrap" },
                button(this.t('Importar rutina / JSON', 'Import routine / JSON'), this.openRoutineImport, 'primary'),
                p && button(this.t('Exportar rutina', 'Export routine'), () => download('gym-log-routine-' + p.month + '.json', exportRoutine(p), 'application/json')),
                button(this.t('Exportar para análisis', 'Export for analysis'), () => download('gym-log-analysis.json', exportAnalysis(this.s), 'application/json'))),
            React.createElement("div", { className: "row month-control" },
                React.createElement("button", { "aria-label": "Previous month", onClick: () => this.setState({ month: shiftDate(this.state.month + '-01', -1).slice(0, 7), week: 'base' }) }, "\u2039"),
                React.createElement("input", { "aria-label": "Month", type: "month", value: this.state.month, onChange: e => e.target.value && this.setState({ month: e.target.value, week: 'base' }) }),
                React.createElement("button", { "aria-label": "Next month", onClick: () => this.setState({ month: shiftDate(this.state.month + '-01', 32).slice(0, 7), week: 'base' }) }, "\u203A")),
            !p ? React.createElement("section", { className: "hero" },
                React.createElement("h2", null, this.t('Crea tu programa mensual', 'Create your monthly program')),
                React.createElement("p", null, this.t('Cada mes conserva su propio programa.', 'Each month keeps its own program.')),
                button(this.t('Crear rutina', 'Create routine'), () => { this.change(s => s.programs.push(blankProgram(this.state.month))); this.setState({ routineEditing: true, week: 'base', day: 0 }); }, 'primary'),
                button(this.t('Copiar mes anterior', 'Copy another month'), () => { const m = prompt('Source month (YYYY-MM)', shiftDate(this.state.month + '-01', -1).slice(0, 7)); const src = this.s.programs.find(x => x.month === m); if (src) {
                    this.change(s => s.programs.push(copyProgram(src, this.state.month)));
                    this.setState({ routineEditing: true, week: 'base', day: 0 });
                }
                else
                    this.toast('Month not found'); })) : React.createElement("section", { className: "hero" },
                React.createElement("h2", null, p.name || this.t('Programa mensual', 'Monthly program')),
                React.createElement("p", null, p.goal || this.t('Programa guardado para este mes.', 'Saved program for this month.')),
                button(this.t('Editar rutina', 'Edit routine'), () => this.setState({ routineEditing: true, week: 'base', day: 0 }), 'primary'),
                button(this.t('Eliminar rutina', 'Delete routine'), () => this.deleteProgram(p), 'danger full')),
            this.card(this.t('Programas guardados', 'Saved programs'), this.s.programs.slice().sort((a, b) => b.month.localeCompare(a.month)).map(p => React.createElement("div", { key: p.id, className: "line-item saved-program" },
                React.createElement("button", { className: "saved-program-open", onClick: () => this.setState({ month: p.month, week: 'base', day: 0, routineEditing: true }) },
                    React.createElement("div", null,
                        p.month,
                        " \u00B7 ",
                        p.name || this.t('Programa', 'Program'),
                        React.createElement("small", null, p.archived ? this.t('Archivada', 'Archived') : p.deload ? 'Deload' : p.goal)),
                    React.createElement(Icon, { name: "chevron" })),
                React.createElement("button", { className: "danger", "aria-label": this.t('Eliminar rutina de ', 'Delete routine for ') + p.month, onClick: () => this.deleteProgram(p) }, this.t('Eliminar', 'Delete')))))),
        editing && p && React.createElement(React.Fragment, null,
            React.createElement("section", { className: "card" },
                field(this.t('Nombre del programa', 'Program name'), React.createElement("input", { placeholder: "Push / Pull / Legs", value: p.name, onChange: e => this.editProgram(x => x.name = e.target.value) })),
                field(this.t('Objetivo mensual', 'Monthly goal'), React.createElement("textarea", { value: p.goal, onChange: e => this.editProgram(x => x.goal = e.target.value) })),
                React.createElement("div", { className: "row wrap" },
                    button(p.archived ? 'Unarchive' : 'Archive', () => this.editProgram(x => x.archived = !x.archived)),
                    button(this.t('Duplicar mes', 'Duplicate month'), () => { const m = prompt('Destination YYYY-MM', shiftDate(p.month + '-01', 32).slice(0, 7)); if (!m || !/^\d{4}-(0[1-9]|1[0-2])$/.test(m) || m === p.month)
                        return; if (this.s.programs.some(x => x.month === m) && !confirm('Replace destination month? Historical sessions are preserved.'))
                        return; this.change(s => { s.programs = s.programs.filter(x => x.month !== m); s.programs.push(copyProgram(p, m)); }); this.setState({ month: m, week: 'base' }); }),
                    button(p.deload ? 'Deload ✓' : 'Deload', () => this.editProgram(x => x.deload = !x.deload)),
                    button(this.t('Eliminar rutina', 'Delete routine'), () => this.deleteProgram(p), 'danger'))),
            React.createElement("div", { className: "row" },
                field(this.t('Semana', 'Week'), React.createElement("select", { value: week, onChange: e => this.setState({ week: e.target.value }) },
                    React.createElement("option", { value: "base" }, "Base / default"),
                    [1, 2, 3, 4, 5, 6].map(n => React.createElement("option", { key: n, value: n },
                        "Week ",
                        n,
                        p.weeks[n] ? ' •' : '')))),
                button(this.t('Copiar semana', 'Copy week'), () => { const to = prompt('Destination week (1–6)'); if (to && /^[1-6]$/.test(to) && (!p.weeks[to] || confirm('Replace destination week?')))
                    this.editProgram(x => x.weeks[to] = this.days.map(copyDay)); }),
                week !== 'base' && button('Deload 50%', () => { if (confirm('Reduce planned sets by 50% for this week?'))
                    this.editProgram(x => { x.weeks[week] = this.days.map(copyDay).map(d => ({ ...d, exercises: d.exercises.map(t => ({ ...t, sets: Math.max(1, Math.ceil(t.sets / 2)), rir: Math.min(20, t.rir + 2) })) })); }); })),
            React.createElement("div", { className: "day-list" }, this.days.map((x, i) => React.createElement("button", { className: this.state.day === i ? 'selected' : '', key: i, onClick: () => this.setState({ day: i }) },
                React.createElement("span", null, (this.s.settings.language === 'es' ? weekdays : english)[i]),
                React.createElement("small", null, x.rest ? this.t('Descanso', 'Rest') : x.name || 'Workout')))),
            d && React.createElement("section", { className: "card" },
                React.createElement("div", { className: "section-title" }, (this.s.settings.language === 'es' ? weekdays : english)[this.state.day]),
                field(this.t('Nombre del día', 'Day name'), React.createElement("input", { placeholder: "Push A", value: d.name, onChange: e => this.editDay(x => x.name = e.target.value) })),
                React.createElement("label", { className: "switch" },
                    React.createElement("input", { type: "checkbox", checked: !!d.rest, onChange: e => this.editDay(x => x.rest = e.target.checked) }),
                    this.t('Día de descanso', 'Rest day')),
                React.createElement("div", { className: "row wrap" },
                    button(this.t('Duplicar día', 'Duplicate day'), () => { const n = Number(prompt('Destination weekday 1 (Mon) to 7 (Sun)')); if (n >= 1 && n <= 7 && Number.isInteger(n) && n - 1 !== this.state.day && confirm('Replace destination day?'))
                        this.editProgram(x => { if (week !== 'base' && !x.weeks[week])
                            x.weeks[week] = x.days.map(copyDay); (week === 'base' ? x.days : x.weeks[week])[n - 1] = copyDay(d); }); }),
                    button(this.t('Guardar plantilla', 'Save template'), () => { if (!d.exercises.length)
                        return; this.change(s => s.templates.push(copyDay(d))); this.toast('Template saved'); }),
                    button(this.t('Usar plantilla', 'Use template'), () => this.setState({ modal: 'templates' })),
                    (d.exercises.length > 0 || d.name) && button(this.t('Eliminar entrenamiento de este día', 'Delete this day’s workout'), () => { if (confirm(this.t('¿Eliminar la rutina de este día? El historial no se modificará.', 'Delete this day’s routine? History will not change.')))
                        this.editDay(x => { x.name = ''; x.exercises = []; x.rest = true; }); }, 'danger')),
                d.exercises.map((t, i) => this.targetCard(t, i)),
                button(this.t('+ Agregar ejercicio', '+ Add exercise'), () => this.openLibrary('routine'), 'secondary full'),
                !d.rest && button(this.t('Entrenar este día', 'Train this day'), () => this.start(d), 'primary')),
            button(this.t('Guardar y volver a Rutinas', 'Save and return to Routines'), () => { if (document.activeElement instanceof HTMLElement)
                document.activeElement.blur(); this.setState({ routineEditing: false }, () => { window.scrollTo(0, 0); document.querySelector('.main')?.scrollTo(0, 0); }); }, 'primary full'))); }
    targetCard(t, i) { const e = this.s.exercises.find(x => x.id === t.exerciseId); if (!e)
        return null; const edit = (fn) => this.editDay(d => fn(d.exercises[i])); return React.createElement("div", { className: "target", key: t.id },
        React.createElement("div", { className: "line-item" },
            React.createElement("strong", null, this.name(e)),
            React.createElement("div", { className: "tiny-actions" },
                React.createElement("button", { "aria-label": "Move target up", onClick: () => this.editDay(d => this.move(d.exercises, i, -1)) }, "\u2191"),
                React.createElement("button", { "aria-label": "Move target down", onClick: () => this.editDay(d => this.move(d.exercises, i, 1)) }, "\u2193"),
                React.createElement("button", { "aria-label": "Remove target", onClick: () => { if (confirm('Remove exercise?'))
                        this.editDay(d => d.exercises.splice(i, 1)); } }, "\u00D7"))),
        e.measure === 'cardio' ? React.createElement(React.Fragment, null,
            field(this.t('Duración objetivo (min)', 'Target duration (min)'), num('Minutes', (t.duration || 0) / 60, n => edit(x => x.duration = n * 60), 0, 1440)),
            field(this.t('Distancia objetivo', 'Target distance') + ' (' + this.du + ')', num('Distance', Math.round(distance(t.distanceKm || 0, this.du) * 100) / 100, n => edit(x => x.distanceKm = toKm(n, this.du)), 0, 1000, .01))) : React.createElement(React.Fragment, null,
            this.groupSelect(t.group, v => edit(x => { x.group = v || undefined; if (!v && x.kind === 'superset')
                x.kind = 'working'; })),
            t.group && React.createElement("small", { className: "accent" }, this.day?.exercises.filter(x => x.group === t.group).map(x => { const e = this.s.exercises.find(y => y.id === x.exerciseId); return e ? this.name(e) : x.exerciseId; }).join(' + ')),
            field(this.t('Tipo de serie', 'Set type'), React.createElement("select", { "aria-label": this.t('Tipo de serie programada', 'Planned set type'), value: t.kind === 'superset' ? 'working' : t.kind || 'working', onChange: ev => edit(x => { x.kind = ev.target.value; if (!['drop', 'restpause'].includes(x.kind || ''))
                    delete x.drops; }) }, kinds.filter(k => k !== 'superset').map(k => React.createElement("option", { key: k, value: k }, this.label(k))))),
            React.createElement("div", { className: "target-grid" },
                field(this.t('Series', 'Sets'), num('Target sets', t.sets, n => edit(x => x.sets = n), 1, 50)),
                field(this.t('Reps mín.', 'Min reps'), num('Minimum reps', t.min, n => edit(x => { x.min = n; x.max = Math.max(n, x.max); }), 1, 500)),
                field(this.t('Reps máx.', 'Max reps'), num('Maximum reps', t.max, n => edit(x => { x.max = n; x.min = Math.min(n, x.min); }), 1, 500)),
                field('RIR', num('Target RIR', t.rir, n => edit(x => x.rir = n), 0, 20)),
                field(this.t('Descanso (s)', 'Rest (s)'), num('Target rest', t.rest, n => edit(x => x.rest = n), 0, 3600)),
                field('+' + this.unit, num('Weight increment', display(t.increment, this.unit), n => edit(x => x.increment = kg(n, this.unit)), 0, 1000, .01)),
                field('Load ' + this.unit, num('Target weight', display(t.weight || 0, this.unit), n => edit(x => x.weight = kg(n, this.unit)), 0, 10000, .01)))),
        t.kind && React.createElement("small", null,
            this.label(t.kind),
            " \u00B7 ",
            t.drops?.length || 0,
            " ",
            this.t('etapas', 'stages')),
        field(this.t('Notas del objetivo', 'Target notes'), React.createElement("textarea", { value: t.notes || '', onChange: e => edit(x => x.notes = e.target.value) }))); }
    selectExercise(e) { const mode = this.state.libraryMode; if (mode === 'routine') {
        this.editDay(d => { d.rest = false; d.exercises.push(target(e.id, this.s.settings)); });
        this.setState({ modal: '' });
    }
    else if (mode === 'session' || mode.startsWith('replace:')) {
        const id = this.state.editId || this.active?.id;
        if (!id)
            return;
        this.change(s => { const x = s.sessions.find(z => z.id === id); const log = makeLog(s, target(e.id, s.settings)); if (mode.startsWith('replace:')) {
            const i = x.exercises.findIndex(l => l.id === mode.slice(8));
            if (i >= 0 && (!x.exercises[i].sets.some(z => z.done) || confirm('Replace logged exercise and its sets?')))
                x.exercises[i] = log;
        }
        else
            x.exercises.push(log); });
        this.setState({ modal: '' });
    }
    else {
        this.setState({ exerciseId: e.id, metric: e.measure === 'cardio' ? 'seconds' : 'weight', tab: 3, progressTab: 'exercises', modal: '' });
    } }
    library() { const search = this.state.search.toLowerCase(), ex = this.s.exercises.filter(e => (!search || `${e.name} ${e.es} ${e.equipment} ${this.label(e.equipment)} ${this.equipmentName(e)} ${e.muscle} ${this.label(e.muscle)}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(search.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) && (!this.state.muscle || e.muscle === this.state.muscle) && (!this.state.equip || e.equipment === this.state.equip) && (!this.state.favorites || e.favorite)); return React.createElement(React.Fragment, null,
        React.createElement("div", { className: "row" },
            button('+ ' + this.t('Ejercicio personalizado', 'Custom exercise'), () => this.setState({ newExercise: true, editExercise: '' })),
            button(this.state.favorites ? '★ Favorites' : '☆ Favorites', () => this.setState({ favorites: !this.state.favorites }))),
        (this.state.newExercise || this.state.editExercise) && this.exerciseForm(),
        React.createElement("input", { autoFocus: true, placeholder: this.t('Buscar ejercicios', 'Search exercises'), "aria-label": "Search exercises", type: "search", value: this.state.search, onChange: e => this.setState({ search: e.target.value }) }),
        React.createElement("div", { className: "row" },
            " ",
            React.createElement("select", { "aria-label": "Muscle filter", value: this.state.muscle, onChange: e => this.setState({ muscle: e.target.value }) },
                React.createElement("option", { value: "" }, this.t('Todos los músculos', 'All muscles')),
                muscles.map(x => React.createElement("option", { key: x, value: x }, this.label(x)))),
            React.createElement("select", { "aria-label": "Equipment filter", value: this.state.equip, onChange: e => this.setState({ equip: e.target.value }) },
                React.createElement("option", { value: "" }, this.t('Todo el equipamiento', 'All equipment')),
                Array.from(new Set(this.s.exercises.map(x => x.equipment))).map(x => React.createElement("option", { key: x, value: x }, this.label(x))))),
        React.createElement("p", { className: "muted" },
            ex.length,
            " ",
            this.t('ejercicios', 'exercises')),
        React.createElement("div", { className: "library-list" }, ex.map(e => React.createElement("div", { key: e.id, className: "line-item" },
            React.createElement("button", { className: "exercise-select", onClick: () => this.selectExercise(e) },
                React.createElement("strong", null, this.name(e)),
                React.createElement("small", null,
                    this.s.settings.language === 'es' ? e.name : e.es,
                    " \u00B7 ",
                    this.label(e.muscle),
                    " \u00B7 ",
                    this.equipmentName(e))),
            React.createElement("button", { "aria-label": 'Favorite ' + e.name, className: e.favorite ? 'accent' : '', onClick: () => this.change(s => { const x = s.exercises.find(x => x.id === e.id); x.favorite = !x.favorite; }) }, e.favorite ? '★' : '☆'),
            React.createElement("button", { "aria-label": 'Edit ' + e.name, onClick: () => this.setState({ editExercise: e.id, newExercise: false }) }, "\u270E"))))); }
    exerciseForm() { const e = this.s.exercises.find(x => x.id === this.state.editExercise); return React.createElement("form", { key: e?.id || 'new', className: "card", onSubmit: ev => { ev.preventDefault(); const f = new FormData(ev.currentTarget), name = String(f.get('name')).trim(), es = String(f.get('es')).trim(); if (!name)
            return; const x = { id: e?.id || uid(), name, es: es || name, muscle: String(f.get('muscle')), secondary: String(f.get('secondary')).split(',').map(x => x.trim()).filter(x => muscles.includes(x)), equipment: String(f.get('equipment')), measure: String(f.get('measure')), instructions: String(f.get('instructions')), notes: String(f.get('notes')), favorite: e?.favorite, custom: e?.custom ?? true }; this.change(s => { const i = s.exercises.findIndex(y => y.id === x.id); if (i < 0)
            s.exercises.push(x);
        else
            s.exercises[i] = x; }); this.setState({ newExercise: false, editExercise: '' }); } },
        field('English name', React.createElement("input", { name: "name", required: true, defaultValue: e?.name })),
        field('Nombre español', React.createElement("input", { name: "es", defaultValue: e?.es })),
        field(this.t('Grupo muscular', 'Muscle'), React.createElement("select", { name: "muscle", defaultValue: e?.muscle || 'Chest' }, muscles.map(m => React.createElement("option", { key: m, value: m }, this.label(m))))),
        field('Secondary muscles (comma-separated English names)', React.createElement("input", { name: "secondary", defaultValue: e?.secondary.join(',') })),
        field(this.t('Equipamiento / máquina', 'Equipment / machine'), React.createElement("select", { name: "equipment", defaultValue: e?.equipment || 'Barbell' }, Array.from(new Set([...this.s.exercises.map(x => x.equipment), 'Other'])).map(m => React.createElement("option", { key: m, value: m }, this.label(m))))),
        field(this.t('Tipo de medición', 'Measurement'), React.createElement("select", { name: "measure", defaultValue: e?.measure || 'load' }, ['load', 'body', 'assisted', 'time', 'cardio'].map(m => React.createElement("option", { key: m, value: m }, this.label(m))))),
        field(this.t('Instrucciones', 'Instructions'), React.createElement("textarea", { name: "instructions", defaultValue: e?.instructions })),
        field(this.t('Notas personales', 'Personal notes'), React.createElement("textarea", { name: "notes", defaultValue: e?.notes })),
        React.createElement("button", { className: "primary", type: "submit" }, this.t('Guardar ejercicio', 'Save exercise'))); }
    rangeFilter(s) { const now = dateKey(), r = this.state.range; return r === 'all' || (r === 'custom' ? s.date >= this.state.customStart && s.date <= this.state.customEnd : s.date >= shiftDate(now, -({ '4w': 28, '3m': 92, '6m': 183, '1y': 365 }[r] || 92)) && s.date <= now); }
    progressPage() { return React.createElement(React.Fragment, null,
        this.header(this.t('ANÁLISIS', 'ANALYTICS'), this.t('Progreso', 'Progress')),
        React.createElement("div", { className: "segmented scroll" }, [['exercises', 'Ejercicios', 'Exercises'], ['muscles', 'Músculos', 'Muscles'], ['calendar', 'Calendario', 'Calendar'], ['body', 'Cuerpo', 'Body'], ['records', 'Récords', 'Records']].map(([k, es, en]) => React.createElement("button", { key: k, className: this.state.progressTab === k ? 'selected' : '', onClick: () => this.setState({ progressTab: k }) }, this.t(es, en)))),
        this.state.progressTab === 'exercises' ? this.exerciseProgress() : this.state.progressTab === 'muscles' ? this.muscleProgress() : this.state.progressTab === 'calendar' ? this.calendar() : this.state.progressTab === 'body' ? this.bodyPage() : this.recordPage()); }
    exerciseProgress() { const e = this.s.exercises.find(x => x.id === this.state.exerciseId), u = this.unit; const data = completed(this.s).filter(s => this.rangeFilter(s)).flatMap(s => s.exercises.filter(x => x.exercise.id === e?.id).map(l => ({ s, l }))).filter(x => setsFor(x.l, this.s.settings.warmups).length); const metric = this.state.metric, points = data.flatMap(({ s, l }) => { const a = setsFor(l, this.s.settings.warmups), parts = a.flatMap(segments), weights = parts.map(x => x.weight), rir = a.filter(x => x.rir !== null).map(x => x.rir), est = parts.map(x => epley(x.weight, x.reps)).filter(x => x !== null); let v; switch (metric) {
        case 'distance':
            v = distance(cardioMetrics(l).km, this.du);
            break;
        case 'speed':
            v = distance(cardioMetrics(l).speed, this.du);
            break;
        case 'pace': {
            const c = cardioMetrics(l);
            if (c.km > 0)
                v = c.seconds / distance(c.km, this.du) / 60;
            break;
        }
        case 'weight':
            v = display(Math.max(...weights), u);
            break;
        case 'average':
            v = display(weights.reduce((n, x) => n + x, 0) / weights.length, u);
            break;
        case 'reps':
            v = parts.reduce((n, x) => n + x.reps, 0);
            break;
        case 'volume':
            v = display(volume(l, this.s.settings.warmups), u);
            break;
        case '1RM':
            if (l.exercise.measure === 'load' && est.length)
                v = display(Math.max(...est), u);
            break;
        case 'RIR':
            if (rir.length)
                v = rir.reduce((n, x) => n + x, 0) / rir.length;
            break;
        case 'seconds':
            v = a.reduce((n, x) => n + x.seconds, 0);
            break;
        case 'frequency':
            v = 1;
            break;
        case 'sets':
            v = a.length;
            break;
    } return v === undefined ? [] : [{ date: s.date, value: v }]; }); const grouped = {}; for (const x of points) {
        const k = metric === 'frequency' ? x.date.slice(0, 7) : x.date;
        grouped[k] = metric === 'frequency' || metric === 'sets' || metric === 'volume' || metric === 'reps' || metric === 'seconds' || metric === 'distance' ? (grouped[k] || 0) + x.value : Math.max(grouped[k] ?? -Infinity, x.value);
    } const chart = Object.entries(grouped).map(([date, value]) => ({ date, value })); return React.createElement(React.Fragment, null,
        button(e ? this.name(e) : this.t('Seleccionar ejercicio', 'Select exercise'), () => this.openLibrary('progress'), 'primary'),
        e && React.createElement(React.Fragment, null,
            React.createElement("p", { className: "muted" },
                e.instructions,
                " ",
                e.notes),
            React.createElement("div", { className: "row" },
                React.createElement("select", { "aria-label": "Period", value: this.state.range, onChange: x => this.setState({ range: x.target.value }) }, [['4w', '4 weeks'], ['3m', '3 months'], ['6m', '6 months'], ['1y', '1 year'], ['all', 'All'], ['custom', 'Custom']].map(([v, l]) => React.createElement("option", { key: v, value: v }, l))),
                React.createElement("select", { "aria-label": "Metric", value: metric, onChange: x => this.setState({ metric: x.target.value }) }, (e.measure === 'cardio' ? ['seconds', 'distance', 'speed', 'pace', 'frequency'] : ['weight', 'average', 'reps', 'volume', '1RM', 'RIR', 'sets', 'frequency', 'seconds']).map(x => React.createElement("option", { key: x, value: x }, this.label(x))))),
            this.state.range === 'custom' && React.createElement("div", { className: "row" },
                React.createElement("input", { type: "date", "aria-label": "From", value: this.state.customStart, onChange: e => this.setState({ customStart: e.target.value }) }),
                React.createElement("input", { type: "date", "aria-label": "To", value: this.state.customEnd, onChange: e => this.setState({ customEnd: e.target.value }) })),
            this.card(metric, React.createElement(React.Fragment, null,
                React.createElement(Graph, { label: metric, data: chart }),
                React.createElement("p", { className: "muted" }, e.measure === 'assisted' ? 'Assistance load; less assistance may indicate progress.' : e.measure === 'body' ? 'External load only; body weight is not added to volume.' : e.measure === 'cardio' ? this.t('Distancia en ' + this.du + '; ritmo en min/' + this.du, 'Distance in ' + this.du + '; pace in min/' + this.du) : e.measure === 'time' ? 'Time-based movement; use seconds.' : '1RM: Epley estimate, only 1–10 reps.'))),
            this.card(this.t('Historial del ejercicio', 'Exercise history'), data.slice().reverse().map(({ s, l }, i) => React.createElement("button", { key: i, className: "line-item", onClick: () => this.setState({ tab: 1, editId: s.id }) },
                React.createElement("div", null,
                    s.date,
                    React.createElement("small", null, setsFor(l).map(z => e.measure === 'cardio' ? `${time(z.seconds * 1000)} · ${fmt(distance(z.cardio?.distanceKm || 0, this.du))} ${this.du}` : e.measure === 'time' ? `${z.seconds}s` : `${display(z.weight, u)}×${z.reps}`).join(' · '))),
                React.createElement(Icon, { name: "chevron" })))))); }
    muscleProgress() { const start = weekStart(dateKey(), this.s.settings.weekStart), xs = completed(this.s).filter(s => s.date >= start && s.date <= dateKey()), m = Object.fromEntries(muscles.map(m => [m, { direct: 0, indirect: 0, volume: 0, last: '', freq: new Set() }])); for (const s of completed(this.s))
        for (const e of s.exercises) {
            const z = setsFor(e, this.s.settings.warmups), a = m[e.exercise.muscle];
            if (!a || !z.length || e.exercise.measure === 'cardio')
                continue;
            a.last = s.date;
            if (s.date < start || s.date > dateKey())
                continue;
            a.direct += z.length;
            a.volume += volume(e, this.s.settings.warmups);
            a.freq.add(s.date);
            for (const sec of e.exercise.secondary) {
                if (m[sec])
                    m[sec].indirect += z.length;
            }
        } const color = (k) => m[k]?.direct ? `color-mix(in srgb, var(--accent) ${Math.min(100, 20 + m[k].direct * 6)}%, var(--card))` : 'var(--line)'; const figure = (back) => React.createElement("svg", { viewBox: "0 0 120 245", role: "img", "aria-label": back ? 'Posterior muscle map' : 'Anterior muscle map' },
        React.createElement("g", { stroke: "var(--bg)", strokeWidth: "2" },
            React.createElement("circle", { cx: "60", cy: "20", r: "15", fill: "var(--line)" }),
            [[back ? 'Traps' : 'Shoulders', 'M45 36 Q60 31 75 36 L85 51 73 61 47 61 35 51Z'], [back ? 'Back' : 'Chest', 'M38 55 58 59 58 92 43 84Z M62 59 82 55 77 84 62 92Z'], [back ? 'Back' : 'Abs', 'M45 87 58 95 58 124 47 132 40 110Z M62 95 75 87 80 110 73 132 62 124Z'], [back ? 'Triceps' : 'Biceps', 'M35 51 22 55 15 92 29 96 42 77Z M85 51 98 55 105 92 91 96 78 77Z'], ['Forearms', 'M15 94 29 98 20 135 8 133Z M105 94 91 98 100 135 112 133Z'], [back ? 'Glutes' : 'Quads', 'M43 128 58 129 59 158 37 151Z M62 129 77 128 83 151 61 158Z'], [back ? 'Hamstrings' : 'Quads', 'M37 153 58 160 54 199 32 195Z M62 160 83 153 88 195 66 199Z'], ['Calves', 'M32 198 54 201 48 232 33 232Z M66 201 88 198 87 232 72 232Z']].map(([k, d], i) => React.createElement("path", { key: i, d: d, fill: color(k), role: "button", tabIndex: 0, "aria-label": k, onClick: () => this.toast(`${k}: ${m[k].direct} direct sets, ${m[k].indirect} indirect`), onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ')
                    this.toast(`${k}: ${m[k].direct} direct sets`); } },
                React.createElement("title", null,
                    k,
                    ": ",
                    m[k].direct))))); return React.createElement(React.Fragment, null,
        this.card(this.t('Mapa muscular · semana actual', 'Muscle map · current week'), React.createElement(React.Fragment, null,
            React.createElement("div", { className: "body-map" },
                figure(false),
                figure(true)),
            React.createElement("p", { className: "muted" }, this.t('Esquema de series directas, no mide recuperación fisiológica. Las series indirectas se cuentan por separado.', 'Direct-set schematic, not physiological recovery. Indirect sets are counted separately.')))),
        this.card(this.t('Objetivos semanales', 'Weekly goals'), muscles.filter(k => k !== 'Cardio').map(k => React.createElement("div", { className: "muscle-row", key: k },
            React.createElement("div", { className: "row" },
                React.createElement("strong", null, this.label(k)),
                React.createElement("span", null,
                    m[k].direct,
                    " / ",
                    this.s.settings.goals[k] ?? 12)),
            React.createElement("div", { className: "progress" },
                React.createElement("i", { style: { width: Math.min(100, m[k].direct / Math.max(1, this.s.settings.goals[k] ?? 12) * 100) + '%' } })),
            React.createElement("small", null,
                m[k].indirect,
                " indirect \u00B7 ",
                m[k].freq.size,
                " days \u00B7 ",
                fmt(display(m[k].volume, this.unit)),
                " ",
                this.unit,
                " \u00B7 Last: ",
                m[k].last || '—'),
            field('Weekly goal', num(k + ' goal', this.s.settings.goals[k] ?? 12, n => this.change(s => s.settings.goals[k] = n), 0, 200)))))); }
    calendar() { const m = this.state.month, first = m + '-01', start = weekStart(first, this.s.settings.weekStart), all = completed(this.s), pr = new Set(records(this.s).events.map(x => x.date)), today = dateKey(), date = this.state.date, p = planned(this.s, date), sess = all.filter(s => s.date === date); return React.createElement(React.Fragment, null,
        React.createElement("div", { className: "row month-control" },
            React.createElement("button", { onClick: () => this.setState({ month: shiftDate(first, -1).slice(0, 7) }) }, "\u2039"),
            React.createElement("input", { "aria-label": "Calendar month", type: "month", value: m, onChange: e => e.target.value && this.setState({ month: e.target.value }) }),
            React.createElement("button", { onClick: () => this.setState({ month: shiftDate(first, 32).slice(0, 7) }) }, "\u203A")),
        React.createElement("div", { className: "calendar-grid" }, Array.from({ length: 42 }, (_, i) => { const d = shiftDate(start, i), x = all.filter(s => s.date === d), plan = planned(this.s, d); const status = x.some(s => s.status === 'complete') ? 'complete' : x.length ? 'partial' : plan?.rest ? 'rest' : plan?.exercises.length ? (d < today ? 'missed' : 'planned') : ''; return React.createElement("button", { key: d, className: `${d === date ? 'selected' : ''} ${d.startsWith(m) ? '' : 'outside'}`, onClick: () => this.setState({ date: d }) },
            React.createElement("span", null, Number(d.slice(-2))),
            React.createElement("i", { className: status }),
            pr.has(d) && React.createElement("b", { className: "record-dot" }, "\u2605")); })),
        React.createElement("small", { className: "muted" }, "\u25CF Complete \u00B7 \u25D0 Partial \u00B7 \u25CB Planned \u00B7 \u00D7 Missed \u00B7 \u2013 Rest \u00B7 \u2605 PR"),
        this.card(date, React.createElement(React.Fragment, null,
            React.createElement("p", null, p && !p.rest ? p.name || 'Planned workout' : this.t('Descanso o sin plan', 'Rest or no plan')),
            sess.map(s => React.createElement("button", { key: s.id, className: "line-item", onClick: () => this.setState({ tab: 1, editId: s.id }) },
                s.name,
                " \u00B7 ",
                s.status,
                React.createElement(Icon, { name: "chevron" }))),
            p && !p.rest && React.createElement("div", { className: "row wrap" },
                button('Start', () => this.start(p, date)),
                button(this.t('Reprogramar', 'Reschedule'), () => { const to = prompt('New date YYYY-MM-DD', date); if (!to || !/^\d{4}-\d{2}-\d{2}$/.test(to) || isNaN(Date.parse(to)) || to === date)
                    return; if (!confirm('Move planned session? Historical workouts remain unchanged.'))
                    return; this.change(s => { s.schedule = s.schedule.filter(x => x.date !== date && x.date !== to); s.schedule.push({ id: uid(), date, day: clone(p), skipped: true }, { id: uid(), date: to, day: clone(p), movedFrom: date }); }); }))))); }
    recordPage() { const r = records(this.s); return this.card(this.t('Línea temporal de récords', 'Record timeline'), r.events.slice().reverse().map((x, i) => React.createElement("div", { className: "line-item", key: i },
        React.createElement("div", null,
            React.createElement("strong", null, this.name(x.exercise)),
            React.createElement("small", null,
                x.date,
                " \u00B7 ",
                x.type)),
        React.createElement("span", { className: "accent" }, x.type === 'cardio duration' ? time(x.value * 1000) : x.type === 'cardio speed' ? fmt(distance(x.value, this.du)) + ' ' + this.du + '/h' : x.type === 'cardio distance' ? fmt(distance(x.value, this.du)) + ' ' + this.du : fmt(['weight', 'volume', '1RM'].includes(x.type) ? display(x.value, this.unit) : x.value))))); }
    bodyPage() { const draft = this.state.bodyDraft, phase = this.state.phaseDraft, u = this.unit, items = this.s.body.slice().sort((a, b) => a.date.localeCompare(b.date)); return React.createElement(React.Fragment, null,
        this.card(this.t('Mediciones', 'Measurements'), React.createElement("form", { onSubmit: e => { e.preventDefault(); const d = this.state.bodyDraft, b = { id: uid(), date: d.date || dateKey() }; for (const k of ['weight', 'fat', 'waist', 'chest', 'biceps', 'thighs', 'hip']) {
                if (d[k] !== undefined && d[k] !== '' && Number(d[k]) >= 0)
                    b[k] = k === 'weight' ? kg(Number(d[k]), u) : Number(d[k]);
            } if (Object.keys(b).length > 2) {
                this.change(s => s.body.push(b));
                this.setState({ bodyDraft: {} });
            } } },
            React.createElement("div", { className: "target-grid" },
                field('Date', React.createElement("input", { type: "date", value: draft.date || dateKey(), onChange: e => this.setState({ bodyDraft: { ...draft, date: e.target.value } }) })),
                ['weight', 'fat', 'waist', 'chest', 'biceps', 'thighs', 'hip'].map(k => React.createElement("label", { className: "field", key: k },
                    React.createElement("span", null,
                        k,
                        " ",
                        k === 'weight' ? u : k === 'fat' ? '%' : 'cm'),
                    React.createElement("input", { type: "number", inputMode: "decimal", step: ".01", min: "0", max: k === 'fat' ? 100 : 1000, value: draft[k] || '', onChange: e => this.setState({ bodyDraft: { ...draft, [k]: e.target.value } }) })))),
            React.createElement("button", { className: "primary", type: "submit" }, this.t('Guardar medición', 'Save measurement')))),
        this.card(this.t('Tendencia de peso', 'Weight trend'), React.createElement(React.Fragment, null,
            React.createElement(Graph, { label: "Body weight", data: items.filter(b => b.weight !== undefined).map(b => ({ date: b.date, value: display(b.weight, u) })) }),
            items.slice().reverse().map(b => React.createElement("div", { key: b.id, className: "line-item" },
                React.createElement("div", null,
                    b.date,
                    React.createElement("small", null, Object.entries(b).filter(([k]) => !['id', 'date'].includes(k)).map(([k, v]) => `${k}: ${k === 'weight' ? display(Number(v), u) : v}`).join(' · '))),
                React.createElement("button", { onClick: () => { if (confirm('Delete measurement?'))
                        this.change(s => s.body = s.body.filter(x => x.id !== b.id)); } }, "\u00D7"))))),
        this.card(this.t('Fases de entrenamiento', 'Training phases'), React.createElement(React.Fragment, null,
            React.createElement("form", { onSubmit: e => { e.preventDefault(); const start = phase.start || dateKey(), end = phase.end || start; if (end < start) {
                    this.toast('Invalid dates');
                    return;
                } this.change(s => s.phases.push({ id: uid(), type: phase.type || 'Lean bulk', start, end, goal: phase.goal || '', notes: phase.notes || '' })); this.setState({ phaseDraft: {} }); } },
                field('Phase', React.createElement("select", { value: phase.type || 'Lean bulk', onChange: e => this.setState({ phaseDraft: { ...phase, type: e.target.value } }) }, ['Lean bulk', 'Bulking', 'Cutting', 'Maintenance', 'Recomposition'].map(x => React.createElement("option", { key: x, value: x }, this.label(x))))),
                React.createElement("div", { className: "row" },
                    field('Start', React.createElement("input", { type: "date", value: phase.start || dateKey(), onChange: e => this.setState({ phaseDraft: { ...phase, start: e.target.value } }) })),
                    field('End', React.createElement("input", { type: "date", value: phase.end || dateKey(), onChange: e => this.setState({ phaseDraft: { ...phase, end: e.target.value } }) }))),
                field('Goal', React.createElement("input", { value: phase.goal || '', onChange: e => this.setState({ phaseDraft: { ...phase, goal: e.target.value } }) })),
                field('Notes', React.createElement("textarea", { value: phase.notes || '', onChange: e => this.setState({ phaseDraft: { ...phase, notes: e.target.value } }) })),
                React.createElement("button", { type: "submit", className: "primary" }, "Save phase")),
            this.s.phases.map(p => React.createElement("div", { key: p.id, className: "line-item" },
                React.createElement("div", null,
                    p.type,
                    React.createElement("small", null,
                        p.start,
                        " \u2192 ",
                        p.end,
                        " \u00B7 ",
                        p.goal,
                        " \u00B7 ",
                        p.notes)),
                React.createElement("button", { onClick: () => { if (confirm('Delete phase?'))
                        this.change(s => s.phases = s.phases.filter(x => x.id !== p.id)); } }, "\u00D7"))))),
        this.card(this.t('Fotografías privadas', 'Private photos'), React.createElement(React.Fragment, null,
            React.createElement("p", { className: "muted" }, this.t('Solo en este dispositivo; se incluyen al exportar una copia JSON.', 'Local only; included when exporting a JSON backup.')),
            React.createElement("input", { "aria-label": "Add progress photo", type: "file", accept: "image/jpeg,image/png,image/webp", onChange: e => { const f = e.target.files?.[0]; if (!f)
                    return; if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 10 * 1024 * 1024) {
                    this.toast('JPEG/PNG/WebP, max 10 MB');
                    return;
                } const r = new FileReader(); r.onload = () => { const data = String(r.result); if (/^data:image\/(jpeg|png|webp);base64,/.test(data))
                    this.change(s => s.photos.push({ id: uid(), date: dateKey(), data })); }; r.readAsDataURL(f); e.target.value = ''; } }),
            React.createElement("div", { className: "photos" }, this.s.photos.map(p => React.createElement("div", { key: p.id },
                React.createElement("img", { src: p.data, alt: 'Progress ' + p.date }),
                React.createElement("small", null, p.date),
                React.createElement("button", { className: "danger", onClick: () => { if (confirm('Delete photo?'))
                        this.change(s => s.photos = s.photos.filter(x => x.id !== p.id)); } }, "Delete"))))))); }
    profile() { const s = this.s.settings, edit = (fn) => this.change(s => fn(s.settings)); return React.createElement(React.Fragment, null,
        this.header('GYM / LOG', this.t('Perfil', 'Profile')),
        this.card(this.t('Preferencias', 'Preferences'), React.createElement(React.Fragment, null,
            field(this.t('Nombre', 'Name'), React.createElement("input", { value: s.name, onChange: e => edit(x => x.name = e.target.value) })),
            React.createElement("div", { className: "target-grid" },
                field(this.t('Unidades', 'Units'), React.createElement("select", { value: s.unit, onChange: e => edit(x => x.unit = e.target.value) },
                    React.createElement("option", null, "lb"),
                    React.createElement("option", null, "kg"))),
                field(this.t('Distancia', 'Distance units'), React.createElement("select", { value: this.du, onChange: e => edit(x => x.distanceUnit = e.target.value) },
                    React.createElement("option", { value: "km" }, "km"),
                    React.createElement("option", { value: "mi" }, "mi"))),
                field(this.t('Idioma', 'Language'), React.createElement("select", { value: s.language, onChange: e => edit(x => x.language = e.target.value) },
                    React.createElement("option", { value: "es" }, "Espa\u00F1ol"),
                    React.createElement("option", { value: "en" }, "English"))),
                field(this.t('Tema', 'Theme'), React.createElement("select", { value: s.theme, onChange: e => edit(x => x.theme = e.target.value) }, ['dark', 'light', 'auto'].map(x => React.createElement("option", { key: x, value: x }, this.label(x))))),
                field(this.t('Acento', 'Accent'), React.createElement("input", { type: "color", value: s.accent, onChange: e => edit(x => x.accent = e.target.value) })),
                field(this.t('Descanso (s)', 'Rest (s)'), num('Default rest', s.rest, n => edit(x => x.rest = n), 0, 3600)),
                field('Increment ' + s.unit, num('Default increment', display(s.increment, s.unit), n => edit(x => x.increment = kg(n, s.unit)), 0, 1000, .01)),
                field(this.t('Inicio de semana', 'Week starts'), React.createElement("select", { value: s.weekStart, onChange: e => edit(x => x.weekStart = Number(e.target.value)) },
                    React.createElement("option", { value: "1" }, "Monday"),
                    React.createElement("option", { value: "0" }, "Sunday")))),
            React.createElement("label", { className: "switch" },
                React.createElement("input", { type: "checkbox", checked: s.warmups, onChange: e => edit(x => x.warmups = e.target.checked) }),
                this.t('Incluir calentamientos en estadísticas', 'Include warmups in statistics')))),
        this.card('Dashboard', React.createElement("div", { className: "checklist" }, ['week', 'month', 'volume', 'time', 'compliance', 'streak', 'records', 'body', 'comparison'].map(k => React.createElement("label", { key: k },
            React.createElement("input", { type: "checkbox", checked: s.dashboard.includes(k), onChange: e => edit(x => x.dashboard = e.target.checked ? [...x.dashboard, k] : x.dashboard.filter(y => y !== k)) }),
            k)))),
        this.card(this.t('Biblioteca', 'Exercise library'), React.createElement(React.Fragment, null,
            button(`${this.s.exercises.length} exercises →`, () => this.openLibrary('progress'), 'secondary full'),
            button(this.t('Seguimiento corporal', 'Body tracking'), () => this.setState({ tab: 3, progressTab: 'body' }), 'secondary full'))),
        this.card(this.t('Copias de seguridad', 'Backups'), React.createElement(React.Fragment, null,
            React.createElement("p", { className: "muted" }, this.t('Los datos locales pueden perderse al borrar datos del sitio, desinstalar la PWA o por gestión de almacenamiento de iOS. Guarda copias en Archivos regularmente.', 'Local data may be lost if you clear site data, remove the PWA or iOS evicts storage. Save backups to Files regularly.')),
            React.createElement("p", null,
                this.t('Última exportación', 'Last export'),
                ": ",
                s.lastBackup || '—'),
            (!s.lastBackup || Date.now() - Date.parse(s.lastBackup) > 7 * 86400000) && React.createElement("p", { className: "accent" }, this.t('Es hora de crear una copia de seguridad.', 'Time to create a backup.')),
            button(this.t('Exportar JSON completo', 'Export full JSON'), () => { const snap = clone(this.s); snap.settings.lastBackup = iso(); download('gym-log-' + dateKey() + '.json', backup(snap), 'application/json'); edit(x => x.lastBackup = snap.settings.lastBackup); }, 'primary'),
            button(this.t('Exportar entrenamientos CSV', 'Export workouts CSV'), () => { const rows = [['date', 'session', 'exercise', 'set', 'weight_kg', 'reps', 'rir', 'rpe', 'seconds', 'kind', 'done', 'notes', 'group', 'stage', 'distance_km', 'cardio_json']]; for (const x of completed(this.s))
                for (const e of x.exercises)
                    e.sets.forEach((z, i) => { rows.push([x.date, x.name, e.exercise.name, i + 1, z.weight, z.reps, z.rir, z.rpe, z.seconds, z.kind, z.done, z.notes, e.target.group || '', 0, z.cardio?.distanceKm, JSON.stringify(z.cardio || {})]); if (['drop', 'restpause'].includes(z.kind))
                        z.drops?.forEach((d, j) => rows.push([x.date, x.name, e.exercise.name, i + 1, d.weight, d.reps, d.rir, '', d.seconds, z.kind, z.done, '', e.target.group || '', j + 1, '', ''])); }); download('gym-log-workouts.csv', csv(rows), 'text/csv'); }, 'secondary full'),
            button(this.t('Exportar estadísticas CSV', 'Export statistics CSV'), () => { const rows = [['date', 'name', 'status', 'sets', 'reps', 'volume_kg', 'minutes', 'cardio_seconds', 'cardio_km']]; for (const x of completed(this.s)) {
                const a = stats(x, s.warmups);
                rows.push([x.date, x.name, x.status, a.sets, a.reps, a.volume, a.minutes, a.cardioSeconds, a.cardioKm]);
            } download('gym-log-stats.csv', csv(rows), 'text/csv'); }, 'secondary full'),
            React.createElement("label", { className: "field" },
                React.createElement("span", null, this.t('Restaurar respaldo JSON', 'Restore JSON backup')),
                React.createElement("input", { "aria-label": "Restore backup", type: "file", accept: ".json,application/json", onChange: async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f)
                        return; try {
                        if (f.size > 150 * 1024 * 1024)
                            throw Error('Backup too large');
                        const incoming = parseBackup(await f.text());
                        if (!confirm(`Restore ${incoming.sessions.length} sessions and ${incoming.programs.length} programs? This replaces all local data. Export first if needed.`))
                            return;
                        this.restoring = true;
                        await this.queue.catch(() => { });
                        await this.props.store.save(incoming);
                        this.current = incoming;
                        this.setState({ data: incoming, error: '', editId: '' });
                        this.applyTheme(incoming);
                        this.toast('Backup restored');
                    }
                    catch (err) {
                        this.toast('Restore rejected: ' + String(err));
                    }
                    finally {
                        this.restoring = false;
                    } } })),
            button(this.t('Solicitar almacenamiento persistente', 'Request persistent storage'), async () => { const ok = await navigator.storage?.persist?.(); this.toast(ok ? 'Persistent storage granted' : 'Persistence not guaranteed; keep backups'); }))),
        this.card(this.t('Instalar aplicación', 'Install app'), React.createElement(React.Fragment, null,
            React.createElement("h3", null, "iPhone / iPad"),
            React.createElement("p", null, this.t('En Safari, abre GYM LOG, pulsa Compartir → Añadir a pantalla de inicio → Abrir como app web (si aparece).', 'In Safari, open GYM LOG, tap Share → Add to Home Screen → Open as Web App (if available).')),
            React.createElement("h3", null, "Android / Google Chrome"),
            React.createElement("p", null, this.t('Abre GYM LOG en Chrome. Pulsa ⋮ → Instalar aplicación o Añadir a pantalla de inicio → Instalar. Si solo aparece Crear acceso directo, elige Instalar cuando esté disponible.', 'Open GYM LOG in Chrome. Tap ⋮ → Install app or Add to Home screen → Install. If only Create shortcut appears, choose Install when available.')),
            React.createElement("h3", null, "Samsung Internet"),
            React.createElement("p", null, this.t('Abre GYM LOG en Samsung Internet. Usa el icono de instalación de la barra de direcciones o la opción de añadir a pantalla de inicio en el menú.', 'Open GYM LOG in Samsung Internet. Use the install icon in the address bar or the Add to Home screen option in the menu.')),
            React.createElement("p", { className: "muted" }, this.t('Abre la app desde su icono con Internet antes de usarla sin conexión. El historial no se sincroniza entre dispositivos; usa exportación JSON y restauración voluntaria.', 'Open the app from its icon online before using it offline. History is not synced between devices; use JSON export and voluntary restore.')))),
        this.card(this.t('Alertas de descanso', 'Rest alerts'), React.createElement(React.Fragment, null,
            React.createElement("p", null, this.t('El temporizador interno sigue funcionando al cambiar de pestaña en GYM LOG, pero iOS y Android pueden suspender la app al bloquear el teléfono.', 'The internal timer works across GYM LOG tabs, but iOS and Android may suspend the app when the phone locks.')),
            React.createElement("h3", null, "iPhone / Shortcuts"),
            React.createElement("p", null, this.t('En Atajos, crea un atajo llamado GYM LOG Rest. Añade la acción Número, usa Entrada del atajo como valor y añade Iniciar temporizador con ese número de segundos. Guarda y prueba el atajo. Durante un descanso, pulsa Temporizador del iPhone para enviarlo a Reloj.', 'In Shortcuts, create a shortcut named GYM LOG Rest. Add the Number action, set its value to Shortcut Input, and add Start Timer using that number of seconds. Save and test it. During rest, tap iPhone timer to send it to Clock.')),
            React.createElement("p", { className: "muted" }, this.t('El temporizador de Reloj es independiente: si cambias o detienes el descanso en GYM LOG, cancela o ajusta también el de Reloj. En Android puedes usar Reloj o el asistente del dispositivo.', 'The Clock timer is independent: if you change or stop rest in GYM LOG, also cancel or adjust Clock. On Android, use Clock or your device assistant.')))),
        this.card(this.t('Actualizaciones', 'Updates'), React.createElement(React.Fragment, null,
            React.createElement("p", null,
                this.t('Versión instalada', 'Installed version'),
                ": ",
                React.createElement("strong", null, VERSION)),
            button(this.t('Buscar actualizaciones', 'Check for updates'), this.checkUpdate, 'secondary full'),
            this.state.updateReady && button(this.t('Actualizar ahora', 'Update now'), this.applyUpdate, 'primary'),
            this.state.updateStatus && React.createElement("p", { role: "status" }, this.state.updateStatus),
            React.createElement("p", { className: "muted" }, this.t('Guarda un respaldo y termina cualquier entrenamiento antes de actualizar. No borres los datos del sitio.', 'Save a backup and finish any workout before updating. Do not clear site data.')))),
        React.createElement("footer", null,
            "GYM LOG \u00B7 v",
            VERSION,
            " \u00B7 Local first")); }
    summary() { const s = this.s.sessions.find(x => x.id === this.state.summary); if (!s)
        return null; const a = stats(s, this.s.settings.warmups), prev = completed(this.s).filter(x => x.start < s.start && (x.dayId === s.dayId && s.dayId || x.name === s.name)).pop(), r = records(this.s).events.filter(x => x.sessionId === s.id); return React.createElement(React.Fragment, null,
        React.createElement("div", { className: "hero" },
            React.createElement("div", { className: "eyebrow" }, this.t('SESIÓN GUARDADA', 'WORKOUT SAVED')),
            React.createElement("h2", null, s.name),
            React.createElement("p", null,
                s.date,
                " \u00B7 ",
                s.status)),
        React.createElement("div", { className: "metrics" },
            this.metric(this.t('Minutos', 'Minutes'), a.minutes),
            this.metric(this.t('Cardio (min)', 'Cardio (min)'), fmt(a.cardioSeconds / 60)),
            this.metric(this.t('Distancia', 'Distance'), fmt(distance(a.cardioKm, this.du)), this.du),
            this.metric(this.t('Series', 'Sets'), a.sets),
            this.metric(this.t('Repeticiones', 'Reps'), a.reps),
            this.metric('Volume', fmt(display(a.volume, this.unit)), this.unit)),
        React.createElement("p", null, [...new Set(s.exercises.filter(e => e.sets.some(z => z.done)).map(e => e.exercise.muscle))].join(' · ')),
        s.exercises.filter(e => e.sets.some(z => z.done)).map(e => React.createElement("div", { className: "line-item", key: e.id },
            this.name(e.exercise),
            React.createElement("span", null,
                e.sets.filter(z => z.done).length,
                " sets"))),
        React.createElement("p", null, prev ? `Previous: ${prev.date} · ${fmt(display(a.volume - stats(prev, this.s.settings.warmups).volume, this.unit))} ${this.unit} volume change` : 'First equivalent session'),
        React.createElement("p", { className: "accent" },
            r.length,
            " record improvements"),
        button('Done', () => this.nav(0), 'primary')); }
    render() { if (!this.state.data)
        return React.createElement("main", { className: "loading" },
            React.createElement("h1", null, "GYM LOG"),
            React.createElement("p", null, this.state.error || 'Loading local database…')); const { tab, modal, error, message, saving } = this.state; return React.createElement("div", { className: "shell" },
        React.createElement("main", { className: "main" },
            error && React.createElement("div", { role: "alert", className: "error" },
                error,
                " ",
                React.createElement("button", { onClick: () => this.change(() => { }) }, "Retry")),
            React.createElement(PageGuard, { key: tab, onHome: () => this.nav(0), es: this.s.settings.language === 'es' }, () => tab === 0 ? this.dashboard() : tab === 1 ? this.train() : tab === 2 ? this.routines() : tab === 3 ? this.progressPage() : this.profile())),
        this.active && tab !== 1 && React.createElement("button", { className: "active-banner", onClick: () => this.nav(1) },
            React.createElement(Icon, { name: "dumbbell" }),
            this.active.name,
            " \u00B7 ",
            this.active.restUntil ? this.active.restUntil > this.state.now ? this.t('Descanso', 'Rest') + ' ' + time(Math.ceil((this.active.restUntil - this.state.now) / 1000) * 1000) : this.t('Descanso terminado', 'Rest complete') : time((this.active.pausedAt || this.state.now) - this.active.start - this.active.pausedMs),
            " ",
            React.createElement(Icon, { name: "chevron" })),
        React.createElement("nav", { className: "nav select-none", "aria-label": "Main navigation" }, tabs.map(([icon, es, en], i) => React.createElement("button", { key: icon, className: tab === i ? 'active' : '', "aria-current": tab === i ? 'page' : undefined, onClick: () => this.nav(i) },
            React.createElement(Icon, { name: icon }),
            React.createElement("span", null, this.t(es, en))))),
        React.createElement("div", { className: "save-status", role: "status" }, saving ? 'Saving…' : this.t('Guardado local', 'Saved locally')),
        message && React.createElement("div", { className: "toast", role: "status" }, message),
        modal && React.createElement("div", { className: "overlay", role: "dialog", "aria-label": modal, onClick: e => { if (e.target === e.currentTarget)
                this.closeModal(); } },
            React.createElement("div", { className: "sheet" },
                React.createElement("div", { className: "sheet-head" },
                    React.createElement("h2", null, modal === 'library' ? this.t('Ejercicios', 'Exercises') : modal === 'templates' ? 'Templates' : modal === 'routine-import' ? this.t('Importar rutina', 'Import routine') : this.t('Resumen', 'Summary')),
                    React.createElement("button", { className: "close-sheet", "aria-label": "Close dialog", onClick: this.closeModal },
                        this.t('Cerrar', 'Close'),
                        " ",
                        React.createElement(Icon, { name: "close" }))),
                modal === 'library' ? this.library() : modal === 'routine-import' ? this.routineImport() : modal === 'templates' ? this.s.templates.map(d => React.createElement("button", { key: d.id, className: "line-item", onClick: () => { if (confirm('Replace day with template?')) {
                        this.editDay(x => Object.assign(x, copyDay(d)));
                        this.setState({ modal: '' });
                    } } },
                    d.name || 'Template',
                    " \u00B7 ",
                    d.exercises.length,
                    React.createElement(Icon, { name: "chevron" }))) : this.summary(),
                React.createElement("button", { className: "secondary full", onClick: this.closeModal }, this.t('Volver / Cerrar', 'Back / Close'))))); }
}
