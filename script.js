document.addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id);
    let state = TimerState.initial();
    let room = new URLSearchParams(location.hash.slice(1)).get('session');
    let stream, connected = false, revision = -1, clockOffset = 0, dragged = null;
    let audio, lastBeep = '', lastList = '', busy = false;
    const status = $('sync-status');
    let displayMode = new URLSearchParams(location.search).get('view') === 'display';
    function setDisplay(value) {
        displayMode = value;
        document.body.classList.toggle('presentation-view', value);
        $('toggle-view').textContent = value ? 'Voltar aos controlos' : 'Modo apresentação';
        $('toggle-view').setAttribute('aria-pressed', String(value));
        const url = new URL(location.href);
        if (value) url.searchParams.set('view', 'display');
        else url.searchParams.delete('view');
        history.replaceState(null, '', url);
    }
    $('toggle-view').onclick = () => setDisplay(!displayMode);
    $('fullscreen-btn').onclick = async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else { setDisplay(true); await document.documentElement.requestFullscreen(); }
        } catch (_) { $('sync-error').textContent = 'O ecrã inteiro não está disponível neste navegador. O modo apresentação continua ativo.'; }
    };
    document.addEventListener('fullscreenchange', () => {
        $('fullscreen-btn').textContent = document.fullscreenElement ? 'Sair do ecrã inteiro' : 'Ecrã inteiro';
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !document.fullscreenElement) setDisplay(false);
    });
    setDisplay(displayMode);
    try {
        const saved = JSON.parse(localStorage.getItem('presenters') || '[]');
        if (Array.isArray(saved) && saved.every(x => typeof x === 'string')) {
            state.presenters = saved.slice(0,200); state.current = state.presenters.length ? 0 : -1;
        }
    } catch (_) { /* A lista local é opcional. */ }

    function sound(final) {
        if (!audio || audio.state !== 'running' || !$('sound-enabled').checked) return;
        const oscillator = audio.createOscillator(), gain = audio.createGain();
        oscillator.connect(gain); gain.connect(audio.destination);
        oscillator.frequency.value = final ? 600 : 1000;
        gain.gain.setValueAtTime(0.12,audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001,audio.currentTime + (final ? 1 : 0.15));
        oscillator.start(); oscillator.stop(audio.currentTime + (final ? 1 : 0.2));
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    }
    function unlockAudio() {
        try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume().catch(() => {}); } catch (_) {}
    }
    document.addEventListener('pointerdown',unlockAudio, {once:true});
    document.addEventListener('keydown',unlockAudio, {once:true});

    function render() {
        $('display-connection').classList.toggle('hidden', !room || connected);
        const seconds = TimerState.remaining(state,Date.now() + clockOffset);
        const running = state.running && seconds > 0;
        const counting = state.started;
        const finished = state.started && seconds === 0;
        const time = $('timer');
        time.textContent = `${String(Math.floor(seconds / 60)).padStart(2,'0')}:${String(seconds % 60).padStart(2,'0')}`;
        time.classList.toggle('warning',seconds > 10 && seconds <= 60);
        time.classList.toggle('alert',seconds <= 10 && running);
        time.classList.toggle('expanded',counting);
        const phase = $('phase-indicator');
        phase.textContent = state.phase === 'presentation' ? 'Apresentação' : 'Perguntas';
        phase.className = `phase-indicator ${state.phase}-phase${counting?' expanded':''}`;
        const progress = $('progress-bar');
        progress.className = `progress-bar ${state.phase}-progress`;
        progress.style.width = `${Math.max(0,Math.min(100,(1-seconds/state[state.phase])*100))}%`;
        document.querySelector('.header-section').classList.toggle('hidden',counting);
        $('presenters-section').classList.toggle('hidden',counting && running);
        $('start-btn').classList.toggle('hidden',running || finished);
        $('pause-btn').classList.toggle('hidden',!running);
        $('next-btn').classList.toggle('hidden',!counting || state.phase !== 'presentation');
        $('next-presenter-btn').classList.toggle('hidden',!counting || !state.presenters.length);
        $('start-btn').lastChild.textContent = state.started ? ' Continuar' : ' Iniciar';
        $('current-presenter-section').classList.toggle('hidden',state.current < 0);
        $('current-presenter-name').textContent = state.presenters[state.current] || 'A aguardar apresentador';
        if (displayMode) $('current-presenter-section').classList.remove('hidden');
        $('notification').classList.toggle('show',finished);
        for (const [id,value] of [['presentation-time',state.presentation / 60],['questions-time',state.questions / 60]]) {
            if (document.activeElement !== $(id)) $(id).value = value;
        }
        const listKey = JSON.stringify([state.presenters,state.current]);
        if (listKey !== lastList) {
            lastList = listKey; $('presenters-list').replaceChildren();
            state.presenters.forEach((name,index) => {
                const li = document.createElement('li'); li.draggable = true;
                const text = document.createElement('div'); text.className = 'presenter-content'; text.textContent = `${index === state.current ? '▶ ' : ''}${name}`;
                const buttons = document.createElement('div'); buttons.className = 'presenter-buttons';
                const remove = document.createElement('button'); remove.className = 'remove-presenter'; remove.textContent = '×'; remove.setAttribute('aria-label',`Remover ${name}`);
                remove.onclick = () => send({type:'remove',index});
                for (const [label,to] of [['↑',index-1],['↓',index+1]]) {
                    const move = document.createElement('button'); move.className = 'drag-handle'; move.textContent = label;
                    move.setAttribute('aria-label',`${label === '↑'?'Subir':'Descer'} ${name}`);
                    move.disabled = to < 0 || to >= state.presenters.length;
                    move.onclick = () => send({type:'reorder',from:index,to}); buttons.append(move);
                }
                buttons.append(remove); li.append(text,buttons);
                li.ondragstart = e => { dragged = index; e.dataTransfer.setData('text/plain',String(index)); li.classList.add('dragging'); };
                li.ondragover = e => e.preventDefault();
                li.ondrop = e => { e.preventDefault(); if (dragged !== null) send({type:'reorder',from:dragged,to:index}); dragged = null; };
                li.ondragend = () => { dragged = null; li.classList.remove('dragging'); };
                $('presenters-list').append(li);
            });
        }
        document.querySelectorAll('.controls button, .presenter-buttons button, #add-presenter-btn, .config-item input').forEach(el => {
            const unavailable = Boolean(room && (!connected || busy));
            el.disabled = unavailable || (el.classList.contains('drag-handle') && (el.textContent === '↑' ? el.parentNode.parentNode === $('presenters-list').firstChild : el.parentNode.parentNode === $('presenters-list').lastChild));
        });
        if (state.started && (running && seconds <= 10 || finished)) {
            const key = `${state.deadline}:${seconds}:${state.phase}:${state.current}`;
            if (key !== lastBeep) { lastBeep = key; sound(finished); }
        }
    }
    function accept(packet) {
        if (packet.revision < revision) return;
        revision = packet.revision; clockOffset = packet.now - Date.now(); state = packet.state; render();
    }
    async function send(action) {
        if (busy) return false;
        try {
            if (room) {
                if (!connected) throw Error('Sem ligação. Aguarde a reconexão antes de controlar.');
                busy = true; render();
                const response = await fetch(`/api/rooms/${room}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action),signal:AbortSignal.timeout(8000)});
                const data = await response.json(); if (!response.ok) throw Error(data.error || 'Não foi possível aplicar a alteração.'); accept(data);
            } else {
                state = TimerState.apply(state,action);
                try { localStorage.setItem('presenters',JSON.stringify(state.presenters)); } catch (_) {}
                render();
            }
            $('sync-error').textContent = ''; return true;
        } catch (error) { $('sync-error').textContent = error.message; return false; }
        finally { busy = false; render(); }
    }
    function connect() {
        connected = false; revision = -1; clockOffset = 0;
        status.textContent = 'A ligar à sessão…';
        $('session-link').value = location.href;
        $('session-share').classList.remove('hidden');
        stream = new EventSource(`/api/rooms/${room}/events`);
        stream.onmessage = event => { connected = true; status.textContent = 'Sessão ligada · alterações em tempo real'; accept(JSON.parse(event.data)); };
        stream.onerror = async () => {
            connected = false; status.textContent = 'Ligação interrompida · a tentar novamente…'; render();
            try {
                const response = await fetch(`/api/rooms/${room}/events`,{method:'HEAD'});
                if (response.status === 404) { stream.close(); status.textContent = 'Sessão expirada. Crie uma nova sessão.'; }
            } catch (_) {}
        };
        render();
    }
    $('create-session').onclick = async () => {
        $('create-session').disabled = true;
        try {
            const response = await fetch('/api/rooms',{method:'POST',signal:AbortSignal.timeout(8000)});
            const data = await response.json(); if (!response.ok) throw Error(data.error);
            // Guardar a configuração local antes de entrar na nova sessão.
            const actions = [{type:'configure',presentation:state.presentation/60,questions:state.questions/60},{type:'add',names:state.presenters.join('\n')}];
            for (const action of actions) {
                const init = await fetch(`/api/rooms/${data.id}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)});
                if (!init.ok) throw Error('Não foi possível preparar a sessão.');
            }
            location.hash = new URLSearchParams({session:data.id}).toString();
        } catch (_) { $('sync-error').textContent = 'Não foi possível criar a sessão. Abra esta página através do servidor (npm start).'; }
        finally { $('create-session').disabled = false; }
    };
    $('join-session').onclick = () => {
        try {
            const link = new URL($('join-link').value.trim(),location.href);
            const id = new URLSearchParams(link.hash.slice(1)).get('session');
            if (!/^[a-f0-9]{36}$/.test(id || '')) throw Error();
            if (link.origin !== location.origin) { location.href = link.href; return; }
            location.hash = new URLSearchParams({session:id}).toString();
        } catch (_) { $('sync-error').textContent = 'Cole uma ligação de sessão válida.'; }
    };
    $('copy-session').onclick = async () => {
        const url = new URL(location.href); url.searchParams.delete('view'); $('session-link').value = url.href;
        try { await navigator.clipboard.writeText(url.href); status.textContent = 'Ligação de controlo copiada'; }
        catch (_) { $('session-link').select(); status.textContent = 'Selecione e copie a ligação acima.'; }
    };
    $('copy-display').onclick = async () => {
        const url = new URL(location.href); url.searchParams.set('view','display');
        $('session-link').value = url.href;
        try { await navigator.clipboard.writeText(url.href); status.textContent = 'Ligação de apresentação copiada'; }
        catch (_) { $('session-link').select(); status.textContent = 'Selecione e copie a ligação acima.'; }
    };
    $('leave-session').onclick = () => { location.hash = ''; };
    window.addEventListener('hashchange',() => location.reload());
    for (const [id,type] of [['start-btn','start'],['pause-btn','pause'],['reset-btn','reset'],['next-btn','nextPhase'],['next-presenter-btn','nextPresenter']]) $(id).onclick = () => { unlockAudio(); send({type}); };
    const add = async () => { if (await send({type:'add',names:$('presenters-input').value})) $('presenters-input').value = ''; };
    $('add-presenter-btn').onclick = add;
    $('presenters-input').onkeydown = e => { if (e.ctrlKey && e.key === 'Enter') add(); };
    const configure = () => send({type:'configure',presentation:Number($('presentation-time').value),questions:Number($('questions-time').value)});
    $('presentation-time').onchange = configure; $('questions-time').onchange = configure;
    if (room) {
        if (/^[a-f0-9]{36}$/.test(room)) connect();
        else { status.textContent = 'Ligação de sessão inválida.'; $('session-share').classList.remove('hidden'); }
    } else status.textContent = 'Modo local · crie uma sessão para ligar outro dispositivo';
    render(); setInterval(render,200);
});
