(function (root) {
    function initial() {
        return { presentation: 600, questions: 300, remaining: 600, phase: 'presentation', running: false, started: false, deadline: null, presenters: [], current: -1 };
    }
    function remaining(state, now = Date.now()) {
        return state.running ? Math.max(0, Math.ceil((state.deadline - now) / 1000)) : state.remaining;
    }
    function apply(state, action, now = Date.now()) {
        const s = structuredClone(state);
        s.remaining = remaining(s, now);
        if (s.running && !s.remaining) { s.running = false; s.deadline = null; }
        switch (action.type) {
            case 'start':
                if (s.remaining > 0) { s.running = true; s.started = true; s.deadline = now + s.remaining * 1000; }
                break;
            case 'pause': s.running = false; s.deadline = null; break;
            case 'reset':
                s.running = false; s.started = false; s.deadline = null; s.phase = 'presentation'; s.remaining = s.presentation;
                break;
            case 'nextPhase':
                if (s.phase !== 'presentation') break;
                s.phase = 'questions'; s.remaining = s.questions;
                s.deadline = s.running ? now + s.questions * 1000 : null;
                break;
            case 'configure': {
                if (s.started) break;
                const p = Number(action.presentation), q = Number(action.questions);
                if (!Number.isInteger(p) || p < 1 || p > 60 || !Number.isInteger(q) || q < 1 || q > 30) throw Error('Introduza tempos válidos.');
                s.presentation = p * 60; s.questions = q * 60; s.remaining = s[s.phase];
                break;
            }
            case 'add': {
                const names = String(action.names || '').split('\n').map(x => x.trim()).filter(Boolean);
                if (names.some(x => x.length > 200) || s.presenters.length + names.length > 200) throw Error('Limite de 200 nomes, com 200 caracteres cada.');
                s.presenters.push(...names);
                if (s.current < 0 && s.presenters.length) s.current = 0;
                break;
            }
            case 'remove': {
                const i = action.index;
                if (!Number.isInteger(i) || i < 0 || i >= s.presenters.length) throw Error('Apresentador inválido.');
                s.presenters.splice(i, 1);
                if (i < s.current) s.current--;
                s.current = s.presenters.length ? Math.min(s.current, s.presenters.length - 1) : -1;
                break;
            }
            case 'reorder': {
                const {from, to} = action;
                if (![from,to].every(i => Number.isInteger(i) && i >= 0 && i < s.presenters.length)) throw Error('Ordem inválida.');
                const indices = s.presenters.map((_,i) => i);
                indices.splice(to, 0, indices.splice(from,1)[0]);
                s.current = indices.indexOf(s.current);
                s.presenters.splice(to,0,s.presenters.splice(from,1)[0]);
                break;
            }
            case 'nextPresenter':
                if (!s.presenters.length) break;
                s.current = (s.current + 1) % s.presenters.length;
                s.phase = 'presentation'; s.remaining = s.presentation;
                s.deadline = s.running ? now + s.presentation * 1000 : null;
                break;
            default: throw Error('Comando inválido.');
        }
        return s;
    }
    const api = { initial, remaining, apply };
    if (typeof module !== 'undefined') module.exports = api;
    else root.TimerState = api;
})(globalThis);
