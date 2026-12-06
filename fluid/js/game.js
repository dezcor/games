/* ============================================================
   Fluidos — composition root.
   Construye el dominio (FluidSim) y conecta cada puerto con su
   adaptador: CanvasRendererAdapter (RendererPort), PointerAdapter
   (PointerPort), DomControlsAdapter + KeyboardAdapter (InputPort),
   LocalStorageAdapter (RepositoryPort) y FrameAdapter (ClockPort).
   Paso de simulación fijo a 60 Hz con acumulador; render en cada
   requestAnimationFrame.
   ============================================================ */

// ── Dominio ──
const sim = new FluidSim(SIM_CAPACITY);

// ── Estado de la UI (no es física: vive en el composition root) ──
const state = { mode: DEFAULT_MODE, tool: DEFAULT_TOOL, paused: false };

// ── Preferencias persistidas ──
function savePrefs() {
    LocalStorageAdapter.savePrefs({
        mode: state.mode,
        tool: state.tool,
        ...DomControlsAdapter.getValues(),
    });
}

// ── Comandos (InputPort sobre panel + teclado) ──
function setMode(mode) {
    state.mode = mode;
    sim.setMode(mode);
    CanvasRendererAdapter.setMode(mode);
    DomHudAdapter.setMode(mode);
    savePrefs();
}

function setTool(tool) {
    state.tool = tool;
    sim.setTool(tool);
    DomHudAdapter.setTool(tool);
    savePrefs();
}

function setPaused(paused) {
    state.paused = paused;
    DomHudAdapter.setPaused(paused);
}

const inputPort = {
    onMode: setMode,
    onTool: setTool,
    onTogglePause: () => setPaused(!state.paused),
    onFill: () => sim.fill(DomControlsAdapter.getValues().count),
    onClear: () => sim.clearFluid(),
    onClearWalls: () => sim.clearWalls(),
    onCount: (value) => { sim.setMaxParticles(value); savePrefs(); },
    onRadius: (value) => { sim.setRadius(value); savePrefs(); },
    onGravityAngle: (value) => { sim.setGravityAngle(value); savePrefs(); },
    onGravityStrength: (percent) => { sim.setGravityStrength(percent / 100); savePrefs(); },
    onGravityToMouse: (on) => { sim.setGravityToPointer(on); savePrefs(); },
};

DomControlsAdapter.attach(inputPort);
KeyboardAdapter.attach(inputPort);

// ── Puntero y renderizador ──
const canvas = document.getElementById('stage-canvas');
const pointer = PointerAdapter.state;
PointerAdapter.attach(canvas);
CanvasRendererAdapter.init(canvas);

// ── Tamaño responsive ──
const stage = document.getElementById('stage');

function resize() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    CanvasRendererAdapter.resize(w, h, dpr);
    sim.setBounds(w, h);
}
new ResizeObserver(resize).observe(stage);
resize();

// ── Bucle (paso fijo 60 Hz con acumulador) ──
let lastTime = performance.now();
let accumulator = 0;
let fpsEMA = 60;
let hudTimer = 0;

function frame(now) {
    let dt = now - lastTime;
    lastTime = now;
    if (dt > FRAME_DT_CLAMP_MS) dt = FRAME_DT_CLAMP_MS; // pestaña en segundo plano: no compensar
    fpsEMA += (1000 / Math.max(dt, 1) - fpsEMA) * 0.05;

    sim.setMouse(pointer.x, pointer.y, pointer.inside);
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
        sim.toolStep(pointer);
        if (!state.paused) sim.step(sim.pushInteraction(pointer));
        accumulator -= STEP_MS;
        steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) accumulator = 0; // descarta backlog imposible

    CanvasRendererAdapter.draw(sim, {
        tool: state.tool,
        mouse: pointer,
        mouseInside: pointer.inside,
        accent: ACCENTS[state.mode],
    });

    hudTimer += dt;
    if (hudTimer > HUD_UPDATE_MS) {
        hudTimer = 0;
        DomHudAdapter.setStats(Math.round(fpsEMA), sim.n);
    }
}
FrameAdapter.start(frame);

// ── Preferencias guardadas y arranque ──
function applyPrefs(p) {
    DomControlsAdapter.setValues(p);
    if (p.radius != null) sim.setRadius(p.radius);
    if (p.count != null) sim.setMaxParticles(p.count);
    if (p.gravAngle != null) sim.setGravityAngle(p.gravAngle);
    if (p.gravStrength != null) sim.setGravityStrength(p.gravStrength / 100);
    if (p.gravMouse) sim.setGravityToPointer(true);
    if (p.mode) setMode(p.mode);
    if (p.tool) setTool(p.tool);
}

const savedPrefs = LocalStorageAdapter.loadPrefs();
if (savedPrefs) {
    applyPrefs(savedPrefs);
} else {
    setMode(DEFAULT_MODE);
    setTool(DEFAULT_TOOL);
}
sim.fill(DomControlsAdapter.getValues().count); // presa inicial de fluido

window.game = { sim, state };