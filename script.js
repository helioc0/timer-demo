document.addEventListener('DOMContentLoaded', function() {
    // Elementos DOM
    const presentationTimeInput = document.getElementById('presentation-time');
    const questionsTimeInput = document.getElementById('questions-time');
    const timerDisplay = document.getElementById('timer');
    const progressBar = document.getElementById('progress-bar');
    const phaseIndicator = document.getElementById('phase-indicator');
    const startBtn = document.getElementById('start-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const resetBtn = document.getElementById('reset-btn');
    const nextBtn = document.getElementById('next-btn');
    const nextPresenterBtn = document.getElementById('next-presenter-btn');
    const notification = document.getElementById('notification');
    const headerSection = document.querySelector('.header-section');
    const timerSection = document.querySelector('.timer-section');
    const progressContainer = document.querySelector('.progress-container');
    const controls = document.querySelector('.controls');
    const presentersSection = document.getElementById('presenters-section');
    
    // Elementos da lista de apresentadores
    const presentersInput = document.getElementById('presenters-input');
    const addPresenterBtn = document.getElementById('add-presenter-btn');
    const presentersList = document.getElementById('presenters-list');
    const currentPresenterSection = document.getElementById('current-presenter-section');
    const currentPresenterName = document.getElementById('current-presenter-name');
    
    // Variáveis de estado
    let presentationTime = parseInt(presentationTimeInput.value) * 60; // em segundos
    let questionsTime = parseInt(questionsTimeInput.value) * 60; // em segundos
    let currentTime = presentationTime;
    let currentPhase = 'presentation'; // 'presentation' ou 'questions'
    let timerInterval;
    let alertInterval; // Novo intervalo para os alertas sonoros
    let isRunning = false;
    let isPaused = false;
    let presenters = [];
    let currentPresenterIndex = -1;
    let alertPlayed = false; // Controla se o alerta dos 10s já foi iniciado
    let draggedItem = null;
    
    // Inicializar a lista de apresentadores
    function initPresenters() {
        // Carregar apresentadores do localStorage, se existirem
        const savedPresenters = localStorage.getItem('presenters');
        if (savedPresenters) {
            presenters = JSON.parse(savedPresenters);
            updatePresentersList();
        }
        
        // Verificar se há apresentadores e mostrar o primeiro
        if (presenters.length > 0) {
            currentPresenterIndex = 0;
            showCurrentPresenter();
        }
    }
    
    // Atualizar a lista de apresentadores na UI
    function updatePresentersList() {
        presentersList.innerHTML = '';
        
        presenters.forEach((presenter, index) => {
            const li = createPresenterListItem(presenter, index);
            presentersList.appendChild(li);
        });
        
        // Salvar no localStorage
        localStorage.setItem('presenters', JSON.stringify(presenters));
    }
    
    // Criar um item da lista de apresentadores
    function createPresenterListItem(presenter, index) {
        const li = document.createElement('li');
        li.draggable = true;
        li.dataset.index = index;
        
        // Conteúdo do item
        const contentDiv = document.createElement('div');
        contentDiv.className = 'presenter-content';
        contentDiv.textContent = presenter;
        
        // Container dos botões
        const buttonsDiv = document.createElement('div');
        buttonsDiv.className = 'presenter-buttons';
        
        // Botão de arrastar
        const dragBtn = document.createElement('button');
        dragBtn.innerHTML = '⋮⋮';
        dragBtn.className = 'drag-handle';
        dragBtn.title = 'Arrastar para reordenar';
        
        // Botão de remover
        const removeBtn = document.createElement('button');
        removeBtn.innerHTML = '&times;';
        removeBtn.className = 'remove-presenter';
        removeBtn.title = 'Remover apresentador';
        
        // Event listeners para drag and drop
        li.addEventListener('dragstart', handleDragStart);
        li.addEventListener('dragover', handleDragOver);
        li.addEventListener('dragenter', handleDragEnter);
        li.addEventListener('dragleave', handleDragLeave);
        li.addEventListener('drop', handleDrop);
        li.addEventListener('dragend', handleDragEnd);
        
        // Event listener para remover
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            removePresenter(index);
        });
        
        // Montar a estrutura
        buttonsDiv.appendChild(dragBtn);
        buttonsDiv.appendChild(removeBtn);
        li.appendChild(contentDiv);
        li.appendChild(buttonsDiv);
        
        return li;
    }
    
    // Handlers para drag and drop
    function handleDragStart(e) {
        draggedItem = this;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', this.innerHTML);
        this.classList.add('dragging');
    }
    
    function handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        return false;
    }
    
    function handleDragEnter(e) {
        this.classList.add('drag-over');
    }
    
    function handleDragLeave(e) {
        this.classList.remove('drag-over');
    }
    
    function handleDrop(e) {
        e.stopPropagation();
        e.preventDefault();
        
        if (draggedItem !== this) {
            const fromIndex = parseInt(draggedItem.dataset.index);
            const toIndex = parseInt(this.dataset.index);
            
            // Reordenar o array
            const [movedItem] = presenters.splice(fromIndex, 1);
            presenters.splice(toIndex, 0, movedItem);
            
            // Atualizar a lista
            updatePresentersList();
            
            // Atualizar o índice do apresentador atual se necessário
            if (currentPresenterIndex === fromIndex) {
                currentPresenterIndex = toIndex;
            } else if (currentPresenterIndex === toIndex && fromIndex > toIndex) {
                currentPresenterIndex++;
            } else if (currentPresenterIndex === toIndex && fromIndex < toIndex) {
                currentPresenterIndex--;
            } else if (currentPresenterIndex > fromIndex && currentPresenterIndex <= toIndex) {
                currentPresenterIndex--;
            } else if (currentPresenterIndex < fromIndex && currentPresenterIndex >= toIndex) {
                currentPresenterIndex++;
            }
            
            showCurrentPresenter();
        }
        
        this.classList.remove('drag-over');
        return false;
    }
    
    function handleDragEnd(e) {
        this.classList.remove('dragging');
        document.querySelectorAll('#presenters-list li').forEach(item => {
            item.classList.remove('drag-over');
        });
        draggedItem = null;
    }
    
    // Adicionar apresentadores a partir da área de texto
    function addPresenters() {
        const namesText = presentersInput.value.trim();
        if (!namesText) return;
        
        const names = namesText.split('\n')
            .map(name => name.trim())
            .filter(name => name !== '');
        
        presenters = [...presenters, ...names];
        presentersInput.value = '';
        
        updatePresentersList();
        
        // Se é o primeiro apresentador, definir como atual
        if (presenters.length > 0 && currentPresenterIndex === -1) {
            currentPresenterIndex = 0;
            showCurrentPresenter();
        }
    }
    
    // Remover um apresentador
    function removePresenter(index) {
        presenters.splice(index, 1);
        
        // Ajustar o índice do apresentador atual se necessário
        if (currentPresenterIndex === index) {
            currentPresenterIndex = presenters.length > 0 ? 0 : -1;
            showCurrentPresenter();
        } else if (currentPresenterIndex > index) {
            currentPresenterIndex--;
        }
        
        updatePresentersList();
    }
    
    // Mostrar o apresentador atual
    function showCurrentPresenter() {
        if (currentPresenterIndex >= 0 && currentPresenterIndex < presenters.length) {
            currentPresenterName.textContent = presenters[currentPresenterIndex];
            currentPresenterSection.classList.remove('hidden');
        } else {
            currentPresenterSection.classList.add('hidden');
        }
    }
    
    // Avançar para o próximo apresentador
    function nextPresenter() {
        if (presenters.length === 0) return;
        
        currentPresenterIndex++;
        if (currentPresenterIndex >= presenters.length) {
            currentPresenterIndex = 0; // Voltar ao primeiro (loop)
        }
        
        showCurrentPresenter();
        resetTimer();
    }
    
    // Atualizar o display do temporizador
    function updateTimerDisplay() {
        const minutes = Math.floor(currentTime / 60);
        const seconds = currentTime % 60;
        timerDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        // Atualizar a barra de progresso
        updateProgressBar();
        
        // Verificar se faltam 10 segundos para iniciar os alertas contínuos
        if (currentTime <= 10 && !alertPlayed) {
            startContinuousAlert();
            alertPlayed = true;
            timerDisplay.classList.add('alert');
        }
        
        // Adicionar efeito de aviso quando faltar 1 minuto
        if (currentTime <= 60) {
            timerDisplay.classList.add('warning');
        } else {
            timerDisplay.classList.remove('warning');
        }
    }
    
    // Atualizar a barra de progresso
    function updateProgressBar() {
        let totalTime, progress;
        
        if (currentPhase === 'presentation') {
            totalTime = presentationTime;
            progress = ((totalTime - currentTime) / totalTime) * 100;
            progressBar.className = 'progress-bar presentation-progress';
            phaseIndicator.textContent = 'Apresentação';
            phaseIndicator.className = 'phase-indicator presentation-phase';
        } else {
            totalTime = questionsTime;
            progress = ((totalTime - currentTime) / totalTime) * 100;
            progressBar.className = 'progress-bar questions-progress';
            phaseIndicator.textContent = 'Perguntas';
            phaseIndicator.className = 'phase-indicator questions-phase';
        }
        
        progressBar.style.width = `${progress}%`;
    }
    
    // Expandir elementos do temporizador quando iniciado
    function expandTimerElements() {
        timerDisplay.classList.add('expanded');
        phaseIndicator.classList.add('expanded');
        progressContainer.classList.add('expanded');
        controls.classList.add('expanded');
    }
    
    // Recolher elementos do temporizador quando resetado
    function collapseTimerElements() {
        timerDisplay.classList.remove('expanded');
        phaseIndicator.classList.remove('expanded');
        progressContainer.classList.remove('expanded');
        controls.classList.remove('expanded');
    }
    
    // Iniciar alerta sonoro contínuo
    function startContinuousAlert() {
        // Tocar o primeiro alerta imediatamente
        playAlertSound(true); // true = alerta contínuo
        
        // Configurar intervalo para tocar a cada segundo
        alertInterval = setInterval(() => {
            if (currentTime > 0 && currentTime <= 10) {
                playAlertSound(true); // true = alerta contínuo
            } else {
                // Parar os alertas quando o tempo acabar ou voltar acima de 10 segundos
                stopContinuousAlert();
            }
        }, 1000);
    }
    
    // Parar alerta sonoro contínuo
    function stopContinuousAlert() {
        if (alertInterval) {
            clearInterval(alertInterval);
            alertInterval = null;
        }
        alertPlayed = false;
        timerDisplay.classList.remove('alert');
    }
    
    // Iniciar o temporizador
    function startTimer() {
        if (isRunning) return;
        
        isRunning = true;
        isPaused = false;
        alertPlayed = false; // Resetar o controle do alerta
        startBtn.classList.add('hidden');
        pauseBtn.classList.remove('hidden');
        
        // Ocultar cabeçalho e seção de configuração
        headerSection.classList.add('hidden');
        
        // Ocultar seção de apresentadores durante a apresentação
        presentersSection.classList.add('hidden');
        
        // Mostrar botão do próximo apresentador se houver lista
        if (presenters.length > 0) {
            nextPresenterBtn.classList.remove('hidden');
        }
        
        // Expandir elementos do temporizador
        expandTimerElements();
        
        timerInterval = setInterval(() => {
            if (currentTime > 0) {
                currentTime--;
                updateTimerDisplay();
            } else {
                clearInterval(timerInterval);
                isRunning = false;
                showNotification();
                playAlertSound(false); // Tocar alerta final (false = final)
                
                // Parar alertas contínuos
                stopContinuousAlert();
                
                // Mostrar botão para próxima fase
                if (currentPhase === 'presentation') {
                    nextBtn.classList.remove('hidden');
                }
                
                // Mostrar novamente a seção de apresentadores quando o tempo acabar
                presentersSection.classList.remove('hidden');
            }
        }, 1000);
    }
    
    // Pausar o temporizador
    function pauseTimer() {
        if (!isRunning) return;
        
        clearInterval(timerInterval);
        isRunning = false;
        isPaused = true;
        pauseBtn.classList.add('hidden');
        startBtn.classList.remove('hidden');
        
        // Parar alertas contínuos quando pausado
        stopContinuousAlert();
    }
    
    // Reiniciar o temporizador
    function resetTimer() {
        clearInterval(timerInterval);
        stopContinuousAlert(); // Parar alertas contínuos
        isRunning = false;
        isPaused = false;
        alertPlayed = false; // Resetar o controle do alerta
        
        // Recarregar os valores dos inputs
        presentationTime = parseInt(presentationTimeInput.value) * 60;
        questionsTime = parseInt(questionsTimeInput.value) * 60;
        
        // Voltar para a fase de apresentação
        currentPhase = 'presentation';
        currentTime = presentationTime;
        
        // Mostrar cabeçalho e seção de configuração novamente
        headerSection.classList.remove('hidden');
        
        // Mostrar seção de apresentadores novamente
        presentersSection.classList.remove('hidden');
        
        // Ocultar botão do próximo apresentador
        nextPresenterBtn.classList.add('hidden');
        
        // Recolher elementos do temporizador
        collapseTimerElements();
        
        // Atualizar a interface
        updateTimerDisplay();
        startBtn.classList.remove('hidden');
        pauseBtn.classList.add('hidden');
        nextBtn.classList.add('hidden');
        timerDisplay.classList.remove('warning');
        timerDisplay.classList.remove('alert');
    }
    
    // Avançar para a próxima fase
    function nextPhase() {
        if (currentPhase === 'presentation') {
            currentPhase = 'questions';
            currentTime = questionsTime;
            alertPlayed = false; // Resetar o controle do alerta para a fase de perguntas
            nextBtn.classList.add('hidden');
            startBtn.classList.remove('hidden');
            timerDisplay.classList.remove('alert');
            updateTimerDisplay();
        }
    }
    
    // Mostrar notificação
    function showNotification() {
        notification.classList.add('show');
        setTimeout(() => {
            notification.classList.remove('show');
        }, 5000);
    }
    
    // Tocar som de alerta
    function playAlertSound(isContinuous = false) {
        // Criar um som de alerta simples usando Web Audio API
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            if (currentTime === 0) {
                // Alerta final - mais intenso e longo
                oscillator.type = 'sawtooth';
                oscillator.frequency.value = 600;
                gainNode.gain.value = 0.4;
                
                oscillator.start();
                setTimeout(() => {
                    oscillator.stop();
                }, 1500);
            } else if (isContinuous) {
                // Alerta contínuo (últimos 10 segundos) - mais curto e agudo
                oscillator.type = 'square';
                oscillator.frequency.value = 1000;
                gainNode.gain.value = 0.2;
                
                oscillator.start();
                setTimeout(() => {
                    oscillator.stop();
                }, 300); // Som mais curto para alertas contínuos
            } else {
                // Alerta único (não usado atualmente, mas mantido para compatibilidade)
                oscillator.type = 'sine';
                oscillator.frequency.value = 800;
                gainNode.gain.value = 0.3;
                
                oscillator.start();
                setTimeout(() => {
                    oscillator.stop();
                }, 800);
            }
        } catch (e) {
            console.log('Web Audio API não suportada neste navegador');
        }
    }
    
    // Event Listeners
    startBtn.addEventListener('click', startTimer);
    pauseBtn.addEventListener('click', pauseTimer);
    resetBtn.addEventListener('click', resetTimer);
    nextBtn.addEventListener('click', nextPhase);
    nextPresenterBtn.addEventListener('click', nextPresenter);
    addPresenterBtn.addEventListener('click', addPresenters);
    
    // Atualizar os tempos quando os inputs mudarem
    presentationTimeInput.addEventListener('change', function() {
        if (!isRunning && !isPaused) {
            presentationTime = parseInt(this.value) * 60;
            if (currentPhase === 'presentation') {
                currentTime = presentationTime;
                updateTimerDisplay();
            }
        }
    });
    
    questionsTimeInput.addEventListener('change', function() {
        if (!isRunning && !isPaused) {
            questionsTime = parseInt(this.value) * 60;
            if (currentPhase === 'questions') {
                currentTime = questionsTime;
                updateTimerDisplay();
            }
        }
    });
    
    // Permitir adicionar apresentadores com Ctrl+Enter
    presentersInput.addEventListener('keydown', function(e) {
        if (e.ctrlKey && e.key === 'Enter') {
            addPresenters();
        }
    });
    
    // Inicializar
    updateTimerDisplay();
    initPresenters();
});