/**
 * PointerAdapter — implements PointerPort.
 * Unifica ratón y táctil en un único estado de puntero que el dominio
 * consume en cada paso de simulación (herramientas, empujar y
 * gravedad hacia el puntero).
 */
const PointerAdapter = {
    state: {
        x: 0, y: 0, pvx: 0, pvy: 0,
        inside: false, down: false, button: 0, alt: false,
        lastStepX: 0, lastStepY: 0, needsNewStroke: false,
    },

    _id: null,     // pointerId activo (un solo puntero)
    _canvas: null,

    attach(canvas) {
        this._canvas = canvas;
        const p = this.state;

        const pos = (e) => {
            const rect = canvas.getBoundingClientRect();
            return { x: e.clientX - rect.left, y: e.clientY - rect.top };
        };

        canvas.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (this._id !== null) return; // un solo puntero
            this._id = e.pointerId;
            canvas.setPointerCapture(e.pointerId);
            const c = pos(e);
            p.x = c.x; p.y = c.y;
            p.lastStepX = c.x; p.lastStepY = c.y;
            p.down = true;
            p.button = e.button;
            p.alt = e.altKey;
            p.inside = true;
            p.needsNewStroke = true;
            p.pvx = 0; p.pvy = 0;
        });

        canvas.addEventListener('pointermove', (e) => {
            const c = pos(e);
            // Velocidad del puntero suavizada, en px/frame (@60 Hz)
            const dx = c.x - p.x, dy = c.y - p.y;
            p.pvx = p.pvx * 0.55 + dx * 0.45;
            p.pvy = p.pvy * 0.55 + dy * 0.45;
            p.x = c.x; p.y = c.y;
            p.inside = true;
            if (this._id === e.pointerId) p.alt = e.altKey;
        });

        const endPointer = (e) => {
            if (e.pointerId !== this._id) return;
            this._id = null;
            p.down = false;
            p.button = 0;
        };
        canvas.addEventListener('pointerup', endPointer);
        canvas.addEventListener('pointercancel', endPointer);
        canvas.addEventListener('pointerleave', () => {
            if (!p.down) p.inside = false;
        });
        canvas.addEventListener('pointerenter', () => { p.inside = true; });
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    },
};