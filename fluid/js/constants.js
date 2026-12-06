/* ============================================================
   Fluidos — constantes compartidas
   Materiales, ajuste de la simulación y UI. El dominio las
   lee como globales (constants.js se carga antes que nada).
   ============================================================ */

// ── Materiales (doble densidad, Clavet et al. 2005) ──
const MATERIALS = {
    water: {
        k: 0.06,          // rigidez (presión)
        kNear: 0.12,      // rigidez cercana (anti-solapamiento)
        rho0: 2.6,        // densidad en reposo
        sigma: 0.12,      // viscosidad lineal
        beta: 0.02,       // viscosidad cuadrática
        tau: 0,           // fricción tangencial (el agua no la tiene)
        negativePressure: true,   // permite cohesión (gotas)
        restitution: 0.05,
        friction: 0.985,  // amortiguación tangencial en contacto
        drag: 0,          // el agua no tiene arrastre granular
    },
    sand: {
        k: 0.06,          // rigidez: cohesión + incompresibilidad
        kNear: 0.20,      // rigidez cercana (anti-solapamiento)
        rho0: 7,          // densidad de reposo alta → cohesión que sostiene el montón
        sigma: 0.30,      // viscosidad alta: peso granular
        beta: 0.05,
        tau: 1.0,         // fricción tangencial: disipa el cortante
        negativePressure: true,  // cohesión: la arena se agrupa y apila
        restitution: 0.0,
        friction: 0.82,
        drag: 0.5,        // arrastre granular: frena la dispersión y conserva el montículo
        dragParaK: 0.10,  // la caída (paralela a la gravedad) casi no se frena
    },
};

// ── Ajuste de la simulación ──
const GRAVITY_BASE = 0.10;   // px/frame² con intensidad 100%
const MAX_WALLS = 3000;      // círculos de colisión máximo
const WALL_BRUSH = 11;       // radio del pincel de muros
const PUSH_RADIUS = 90;      // radio de la herramienta empujar
const DRAW_BRUSH = 24;       // radio del chorro al dibujar
const BOUNDARY = 3;          // margen contra los bordes

// ── Mundo y valores por defecto ──
const SIM_CAPACITY = 3200;        // partículas máximo en los arrays tipados
const DEFAULT_MODE = 'water';
const DEFAULT_TOOL = 'draw';
const DEFAULT_RADIUS = 22;        // radio de interacción
const DEFAULT_MAX_PARTICLES = 1200;
const TOOLS = ['draw', 'push', 'wall'];

// ── Bucle (paso fijo con acumulador) ──
const STEP_MS = 1000 / 60;        // paso de simulación fijo
const MAX_STEPS_PER_FRAME = 3;    // descarta backlog imposible
const FRAME_DT_CLAMP_MS = 100;    // pestaña en segundo plano: no compensar

// ── UI ──
const FLUID_PREFS_KEY = 'fluid_prefs';
const HUD_UPDATE_MS = 250;        // intervalo de refresco de los chips fps/partículas
const ACCENTS = { water: '#4fc3f7', sand: '#ffb74d' };
const TOOL_HINTS = {
    draw: 'Mantén pulsado y arrastra para verter el material.',
    push: 'Arrastra sobre el fluido para barrerlo y empujarlo.',
    wall: 'Dibuja muros con los que colisionan las partículas.',
};
