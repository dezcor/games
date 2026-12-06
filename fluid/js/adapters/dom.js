/**
 * DomHudAdapter — implements HudPort.
 * Escribe los chips de estadísticas, la pista de la herramienta y
 * los estados activos de los controles segmentados.
 */
const DomHudAdapter = {
    setStats(fps, count) {
        document.getElementById('stat-fps').textContent = `${fps} fps`;
        document.getElementById('stat-count').textContent = `${count} partículas`;
    },

    setPaused(paused) {
        const btn = document.getElementById('btn-pause');
        btn.textContent = paused ? '▶ Reanudar' : '⏸ Pausa';
        btn.classList.toggle('active', paused);
    },

    setMode(mode) {
        document.body.classList.toggle('mode-sand', mode === 'sand');
        document.body.classList.toggle('mode-water', mode === 'water');
        for (const b of document.querySelectorAll('#mode-seg button')) {
            b.classList.toggle('active', b.dataset.mode === mode);
            b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
        }
    },

    setTool(tool) {
        document.getElementById('tool-hint').textContent = TOOL_HINTS[tool];
        for (const b of document.querySelectorAll('#tool-seg button')) {
            b.classList.toggle('active', b.dataset.tool === tool);
            b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
        }
    },
};

/**
 * DomControlsAdapter — implements InputPort over the side panel.
 * También sincroniza los valores de los sliders y sus etiquetas
 * (se usa al cargar las preferencias guardadas).
 */
const DomControlsAdapter = {
    attach(input) {
        document.getElementById('mode-seg').addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (b) input.onMode(b.dataset.mode);
        });
        document.getElementById('tool-seg').addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (b) input.onTool(b.dataset.tool);
        });

        document.getElementById('btn-pause').addEventListener('click', () => input.onTogglePause());
        document.getElementById('btn-fill').addEventListener('click', () => input.onFill());
        document.getElementById('btn-clear').addEventListener('click', () => input.onClear());
        document.getElementById('btn-clear-walls').addEventListener('click', () => input.onClearWalls());

        const count = document.getElementById('count');
        count.addEventListener('input', () => {
            document.getElementById('count-out').textContent = count.value;
            input.onCount(count.valueAsNumber);
        });

        const radius = document.getElementById('radius');
        radius.addEventListener('input', () => {
            document.getElementById('radius-out').textContent = radius.value;
            input.onRadius(radius.valueAsNumber);
        });

        const gravAngle = document.getElementById('grav-angle');
        gravAngle.addEventListener('input', () => {
            document.getElementById('grav-angle-out').textContent = `${gravAngle.value}°`;
            input.onGravityAngle(gravAngle.valueAsNumber);
        });

        const gravStrength = document.getElementById('grav-strength');
        gravStrength.addEventListener('input', () => {
            document.getElementById('grav-strength-out').textContent = `${gravStrength.value}%`;
            input.onGravityStrength(gravStrength.valueAsNumber);
        });

        const gravMouse = document.getElementById('grav-mouse');
        gravMouse.addEventListener('change', () => input.onGravityToMouse(gravMouse.checked));
    },

    /** @returns {{count: number, radius: number, gravAngle: number, gravStrength: number, gravMouse: boolean}} valores actuales de los controles */
    getValues() {
        return {
            count: document.getElementById('count').valueAsNumber,
            radius: document.getElementById('radius').valueAsNumber,
            gravAngle: document.getElementById('grav-angle').valueAsNumber,
            gravStrength: document.getElementById('grav-strength').valueAsNumber,
            gravMouse: document.getElementById('grav-mouse').checked,
        };
    },

    /** Fija los valores de los sliders y sus etiquetas sin disparar eventos. @param {object} p subconjunto de prefs */
    setValues(p) {
        const set = (id, value, format) => {
            const el = document.getElementById(id);
            el.value = value;
            document.getElementById(`${id}-out`).textContent = format ? format(el.value) : el.value;
        };
        if (p.count != null) set('count', p.count);
        if (p.radius != null) set('radius', p.radius);
        if (p.gravAngle != null) set('grav-angle', p.gravAngle, (v) => `${v}°`);
        if (p.gravStrength != null) set('grav-strength', p.gravStrength, (v) => `${v}%`);
        if (p.gravMouse != null) document.getElementById('grav-mouse').checked = p.gravMouse;
    },
};