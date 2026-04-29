document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const algorithmSelect = document.getElementById('algorithm');
    const numThreadsInput = document.getElementById('num-threads');
    const threadCountVal = document.getElementById('thread-count-val');
    const speedInput = document.getElementById('speed');
    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    const btnReset = document.getElementById('btn-reset');
    const explanationText = document.getElementById('explanation-text');
    
    const waitingQueue = document.getElementById('waiting-queue');
    const criticalSection = document.getElementById('critical-section');
    const completedQueue = document.getElementById('completed-queue');
    const logContainer = document.getElementById('log-container');

    // State
    let simulationEvents = [];
    let currentEventIndex = 0;
    let isPlaying = false;
    let animationTimeout = null;
    let threadsMap = new Map(); // Store thread elements

    const explanations = {
        'mutex': '<strong>Mutex Lock:</strong> Ensures only one thread can access the critical section at a time. Other threads must wait until the lock is released.',
        'semaphore': '<strong>Semaphore (Capacity 2):</strong> Allows up to 2 threads to enter the critical section simultaneously. Others must wait until a slot frees up.',
        'monitor': '<strong>Monitor:</strong> Uses a condition variable to ensure mutual exclusion. Threads wait on a condition and are notified when they can proceed.'
    };

    // Event Listeners
    algorithmSelect.addEventListener('change', (e) => {
        explanationText.innerHTML = explanations[e.target.value];
    });

    numThreadsInput.addEventListener('input', (e) => {
        threadCountVal.textContent = e.target.value;
    });

    btnStart.addEventListener('click', startSimulation);
    btnPause.addEventListener('click', togglePause);
    btnReset.addEventListener('click', resetSimulation);

    // Initialization
    function initThreads(count) {
        waitingQueue.innerHTML = '';
        criticalSection.innerHTML = '';
        completedQueue.innerHTML = '';
        threadsMap.clear();

        for (let i = 1; i <= count; i++) {
            const threadEl = document.createElement('div');
            threadEl.className = 'thread waiting';
            threadEl.textContent = `T${i}`;
            threadEl.id = `thread-${i}`;
            waitingQueue.appendChild(threadEl);
            threadsMap.set(i, threadEl);
        }
    }

    async function startSimulation() {
        if (isPlaying || currentEventIndex > 0) return; // Already running or finished

        const algorithm = algorithmSelect.value;
        const numThreads = parseInt(numThreadsInput.value);

        btnStart.disabled = true;
        algorithmSelect.disabled = true;
        numThreadsInput.disabled = true;
        
        resetUI();
        initThreads(numThreads);
        logMsg('System', 'Simulation requested...', '');

        try {
            const response = await fetch('/api/simulate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ algorithm, threads: numThreads })
            });

            if (!response.ok) throw new Error('Network response was not ok');
            
            const data = await response.json();
            simulationEvents = data.events;
            
            logMsg('System', `Received ${simulationEvents.length} events. Starting playback...`, '');
            
            isPlaying = true;
            btnPause.disabled = false;
            playNextEvent();

        } catch (error) {
            console.error('Error starting simulation:', error);
            logMsg('System', 'Error starting simulation.', 'exiting');
            resetControls();
        }
    }

    function playNextEvent() {
        if (!isPlaying) return;
        
        if (currentEventIndex >= simulationEvents.length) {
            finishSimulation();
            return;
        }

        const event = simulationEvents[currentEventIndex];
        processEvent(event);
        
        currentEventIndex++;
        
        // Calculate delay based on speed (1 to 10)
        // Speed 1: 1500ms, Speed 10: 150ms
        const speedVal = parseInt(speedInput.value);
        const delay = 1500 - (speedVal - 1) * 150;
        
        animationTimeout = setTimeout(playNextEvent, delay);
    }

    function processEvent(event) {
        const { thread_id, action } = event;
        const threadEl = threadsMap.get(thread_id);
        
        if (!threadEl) return;

        let actionText = '';
        let actionClass = '';

        if (action === 'waiting') {
            actionText = `Thread ${thread_id} is waiting for lock`;
            actionClass = 'waiting';
            // It's already in the waiting queue
        } else if (action === 'entered') {
            actionText = `Thread ${thread_id} entered critical section`;
            actionClass = 'entered';
            threadEl.className = 'thread running';
            criticalSection.appendChild(threadEl);
        } else if (action === 'exiting') {
            actionText = `Thread ${thread_id} exited critical section`;
            actionClass = 'exiting';
            threadEl.className = 'thread completed';
            completedQueue.appendChild(threadEl);
        }

        logMsg(`T${thread_id}`, actionText, actionClass);
    }

    function togglePause() {
        if (currentEventIndex >= simulationEvents.length) return;

        isPlaying = !isPlaying;
        if (isPlaying) {
            btnPause.textContent = 'Pause';
            btnPause.className = 'btn warning';
            playNextEvent();
        } else {
            btnPause.textContent = 'Resume';
            btnPause.className = 'btn primary';
            clearTimeout(animationTimeout);
        }
    }

    function finishSimulation() {
        isPlaying = false;
        btnPause.disabled = true;
        logMsg('System', 'Simulation completed.', '');
        resetControls();
    }

    function resetSimulation() {
        clearTimeout(animationTimeout);
        isPlaying = false;
        simulationEvents = [];
        currentEventIndex = 0;
        
        resetUI();
        resetControls();
    }

    function resetUI() {
        waitingQueue.innerHTML = '';
        criticalSection.innerHTML = '';
        completedQueue.innerHTML = '';
        logContainer.innerHTML = '';
        threadsMap.clear();
    }

    function resetControls() {
        btnStart.disabled = false;
        btnPause.disabled = true;
        btnPause.textContent = 'Pause';
        btnPause.className = 'btn warning';
        algorithmSelect.disabled = false;
        numThreadsInput.disabled = false;
    }

    function logMsg(source, text, type) {
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        
        const time = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit', fractionalSecondDigits: 2 });
        
        entry.innerHTML = `<span class="log-time">[${time}]</span> <strong>${source}:</strong> ${text}`;
        logContainer.appendChild(entry);
        
        // Auto scroll to bottom
        logContainer.scrollTop = logContainer.scrollHeight;
    }
});
