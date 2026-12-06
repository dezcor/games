/* ============================================================
   Fluidos — aplicación: entrada, controles y bucle principal.
   Paso de simulación fijo a 60 Hz con acumulador; render en
   cada requestAnimationFrame.
   ============================================================ */

(() => {
    const canvas = document.getElementById('stage-canvas');
    const stage = document.getElementById('stage');
    const sim = new FluidSim(3200);
    const renderer = new FluidRenderer(canvas);

    const ACCENTS = { water: '#4fc3f7', sand: '#ffb74d' };
    const TOOL_HINTS = {
        draw: 'Mantén pulsado y arrastra para verter el material.',
        push: 'Arrastra sobre el fluido para barrerlo y empujarlo.',
        wall: 'Dibuja muros con los que colisionan las partículas.',
    };
    const PREFS_KEY = 'fluid_prefs';

    const state = {
        mode: 'water',
        tool: 'draw',
        paused: false,
        accent: ACCENTS.water,
    };

    /* ── Puntero (ratón y táctil unificados) ─────────────── */

    const pointer = {
        id: null,
        x: 0, y: 0,
        pvx: 0, pvy: 0,        // velocidad suavizada (px/frame)
        inside: false,
        down: false,
        button: 0,             // 0 izquierdo, 2 derecho
        alt: false,
        lastStepX: 0, lastStepY: 0,
    };

    function canvasPos(e) {
        const rect = canvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (pointer.id !== null) return; // un solo puntero
        pointer.id = e.pointerId;
        canvas.setPointerCapture(e.pointerId);
        const p = canvasPos(e);
        pointer.x = p.x; pointer.y = p.y;
        pointer.lastStepX = p.x; pointer.lastStepY = p.y;
        pointer.down = true;
        pointer.button = e.button;
        pointer.alt = e.altKey;
        pointer.inside = true;
        pointer.needsNewStroke = true;
        pointer.pvx = 0; pointer.pvy = 0;
    });

    canvas.addEventListener('pointermove', (e) => {
        const p = canvasPos(e);
        // Velocidad del puntero suavizada, en px/frame (@60 Hz)
        const dx = p.x - pointer.x, dy = p.y - pointer.y;
        pointer.pvx = pointer.pvx * 0.55 + dx * 0.45;
        pointer.pvy = pointer.pvy * 0.55 + dy * 0.45;
        pointer.x = p.x; pointer.y = p.y;
        pointer.inside = true;
        if (pointer.id === e.pointerId) pointer.alt = e.altKey;
    });

    function endPointer(e) {
        if (e.pointerId !== pointer.id) return;
        pointer.id = null;
        pointer.down = false;
        pointer.button = 0;
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('pointerleave', () => {
        if (!pointer.down) pointer.inside = false;
    });
    canvas.addEventListener('pointerenter', () => { pointer.inside = true; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    /* ── Interacción por paso de simulación ──────────────── */

    function pushing() {
        return pointer.down && (pointer.button === 2 || state.tool === 'push');
    }

    function applyInteraction() {
        // Empujar: se aplica en cada paso mientras el botón está pulsado
        if (pushing()) {
            return { pushX: pointer.x, pushY: pointer.y, pvx: pointer.pvx, pvy: pointer.pvy };
        }
        return null;
    }

    function applyContinuousTools() {
        // Decaimiento de la velocidad del puntero si deja de moverse
        pointer.pvx *= 0.7;
        pointer.pvy *= 0.7;
        if (!pointer.down) return;
        const rightClick = pointer.button === 2;
        const erase = (pointer.alt || pointer.button === 1) && !rightClick;
        if (state.tool === 'wall' && !rightClick && !erase) {
            sim.drawWalls(pointer.lastStepX, pointer.lastStepY, pointer.x, pointer.y,
                          pointer.needsNewStroke);
            pointer.needsNewStroke = false;
        } else if (erase) {
            sim.eraseWalls(pointer.x, pointer.y);
        }
        if (state.tool === 'draw' && !rightClick) {
            sim.spawnStream(pointer.lastStepX, pointer.lastStepY, pointer.x, pointer.y,
                            pointer.pvx, pointer.pvy);
        }
        pointer.lastStepX = pointer.x;
        pointer.lastStepY = pointer.y;
    }

    /* ── Bucle principal (paso fijo 60 Hz) ───────────────── */

    const STEP_MS = 1000 / 60;
    let lastTime = performance.now();
    let accumulator = 0;
    let fpsEMA = 60;
    let hudTimer = 0;

    function frame(now) {
        requestAnimationFrame(frame);
        let dt = now - lastTime;
        lastTime = now;
        if (dt > 100) dt = 100; // pestaña en segundo plano: no compensar
        fpsEMA += (1000 / Math.max(dt, 1) - fpsEMA) * 0.05;

        sim.setMouse(pointer.x, pointer.y, pointer.inside);
        accumulator += dt;
        let steps = 0;
        while (accumulator >= STEP_MS && steps < 3) {
            applyContinuousTools();
            if (!state.paused) sim.step(applyInteraction());
            accumulator -= STEP_MS;
            steps++;
        }
        if (steps === 3) accumulator = 0; // descarta backlog imposible

        renderer.draw(sim, {
            tool: state.tool,
            mouse: pointer,
            mouseInside: pointer.inside,
            pointerType: 'mouse',
            accent: state.accent,
        });

        hudTimer += dt;
        if (hudTimer > 250) {
            hudTimer = 0;
            statFps.textContent = `${Math.round(fpsEMA)} fps`;
            statCount.textContent = `${sim.n} partículas`;
        }
    }

    /* ── Tamaño responsive ───────────────────────────────── */

    function resize() {
        const rect = stage.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(200, Math.floor(rect.width));
        const h = Math.max(200, Math.floor(rect.height));
        renderer.resize(w, h, dpr);
        sim.setBounds(w, h);
    }
    new ResizeObserver(resize).observe(stage);
    resize();

    /* ── Controles de la interfaz ────────────────────────── */

    const statFps = document.getElementById('stat-fps');
    const statCount = document.getElementById('stat-count');
    const toolHint = document.getElementById('tool-hint');
    const btnPause = document.getElementById('btn-pause');

    function setMode(mode) {
        state.mode = mode;
        sim.setMode(mode);
        renderer.setMode(mode);
        state.accent = ACCENTS[mode];
        document.body.classList.toggle('mode-sand', mode === 'sand');
        document.body.classList.toggle('mode-water', mode === 'water');
        for (const b of document.querySelectorAll('#mode-seg button')) {
            b.classList.toggle('active', b.dataset.mode === mode);
            b.setAttribute('aria-pressed', b.dataset.mode === mode);
        }
        savePrefs();
    }

    function setTool(tool) {
        state.tool = tool;
        toolHint.textContent = TOOL_HINTS[tool];
        for (const b of document.querySelectorAll('#tool-seg button')) {
            b.classList.toggle('active', b.dataset.tool === tool);
            b.setAttribute('aria-pressed', b.dataset.tool === tool);
        }
        savePrefs();
    }

    function setPaused(paused) {
        state.paused = paused;
        btnPause.textContent = paused ? '▶ Reanudar' : '⏸ Pausa';
        btnPause.classList.toggle('active', paused);
    }

    document.getElementById('mode-seg').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b) setMode(b.dataset.mode);
    });
    document.getElementById('tool-seg').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b) setTool(b.dataset.tool);
    });

    btnPause.addEventListener('click', () => setPaused(!state.paused));
    document.getElementById('btn-fill').addEventListener('click', () => {
        sim.fill(countSlider.valueAsNumber);
    });
    document.getElementById('btn-clear').addEventListener('click', () => sim.clearFluid());
    document.getElementById('btn-clear-walls').addEventListener('click', () => sim.clearWalls());

    const countSlider = document.getElementById('count');
    const radiusSlider = document.getElementById('radius');
    const gravAngle = document.getElementById('grav-angle');
    const gravStrength = document.getElementById('grav-strength');
    const gravMouse = document.getElementById('grav-mouse');

    countSlider.addEventListener('input', () => {
        document.getElementById('count-out').textContent = countSlider.value;
        sim.setMaxParticles(countSlider.valueAsNumber);
        savePrefs();
    });
    radiusSlider.addEventListener('input', () => {
        document.getElementById('radius-out').textContent = radiusSlider.value;
        sim.setRadius(radiusSlider.valueAsNumber);
        savePrefs();
    });
    gravAngle.addEventListener('input', () => {
        document.getElementById('grav-angle-out').textContent = `${gravAngle.value}°`;
        sim.gravity.angle = gravAngle.valueAsNumber;
        savePrefs();
    });
    gravStrength.addEventListener('input', () => {
        document.getElementById('grav-strength-out').textContent = `${gravStrength.value}%`;
        sim.gravity.strength = gravStrength.valueAsNumber / 100;
        savePrefs();
    });
    gravMouse.addEventListener('change', () => {
        sim.gravity.towardMouse = gravMouse.checked;
        savePrefs();
    });

    /* ── Atajos de teclado ───────────────────────────────── */

    window.addEventListener('keydown', (e) => {
        if (e.target.matches('input, select, textarea, button')) return;
        switch (e.key) {
            case ' ': e.preventDefault(); setPaused(!state.paused); break;
            case 'c': case 'C': sim.clearFluid(); break;
            case 'f': case 'F': sim.fill(countSlider.valueAsNumber); break;
            case '1': setMode('water'); break;
            case '2': setMode('sand'); break;
            case 'd': case 'D': setTool('draw'); break;
            case 'e': case 'E': setTool('push'); break;
            case 'm': case 'M': setTool('wall'); break;
        }
    });

    /* ── Preferencias persistidas ────────────────────────── */

    function savePrefs() {
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify({
                mode: state.mode,
                tool: state.tool,
                count: countSlider.valueAsNumber,
                radius: radiusSlider.valueAsNumber,
                gravAngle: gravAngle.valueAsNumber,
                gravStrength: gravStrength.valueAsNumber,
                gravMouse: gravMouse.checked,
            }));
        } catch { /* almacenamiento no disponible */ }
    }

    function loadPrefs() {
        let p = null;
        try { p = JSON.parse(localStorage.getItem(PREFS_KEY)); } catch { /* ignore */ }
        if (!p) return;
        if (p.mode) { countSlider.value = p.count ?? countSlider.value; setMode(p.mode); }
        if (p.tool) setTool(p.tool);
        if (p.radius) {
            radiusSlider.value = p.radius;
            document.getElementById('radius-out').textContent = radiusSlider.value;
            sim.setRadius(radiusSlider.valueAsNumber);
        }
        if (p.count) {
            countSlider.value = p.count;
            document.getElementById('count-out').textContent = countSlider.value;
            sim.setMaxParticles(countSlider.valueAsNumber);
        }
        if (p.gravAngle != null) {
            gravAngle.value = p.gravAngle;
            document.getElementById('grav-angle-out').textContent = `${gravAngle.value}°`;
            sim.gravity.angle = gravAngle.valueAsNumber;
        }
        if (p.gravStrength != null) {
            gravStrength.value = p.gravStrength;
            document.getElementById('grav-strength-out').textContent = `${gravStrength.value}%`;
            sim.gravity.strength = gravStrength.valueAsNumber / 100;
        }
        if (p.gravMouse) {
            gravMouse.checked = true;
            sim.gravity.towardMouse = true;
        }
    }

    /* ── Arranque ────────────────────────────────────────── */

    loadPrefs();
    setMode(state.mode);
    setTool(state.tool);
    sim.fill(countSlider.valueAsNumber); // presa inicial de fluido
    requestAnimationFrame(frame);
})();