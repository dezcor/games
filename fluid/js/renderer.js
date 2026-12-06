/* ============================================================
   Fluidos — renderizador de canvas
   Sprites pregenerados (uno por tono del degradado de color)
   dibujados con drawImage: rápido miles de partículas por frame.
   ============================================================ */

const LUT_STEPS = 48;

// Degradados según velocidad: lento → rápido
const RAMPS = {
    water: [
        [10, 42, 85],    // azul profundo
        [22, 104, 179],  // azul
        [53, 196, 238],  // cian
        [217, 247, 255], // casi blanco
    ],
    sand: [
        [74, 44, 16],    // marrón oscuro
        [165, 105, 31],  // ocre
        [232, 179, 75],  // ámbar
        [255, 238, 194], // arena clara
    ],
};

const SPEED_REF = 5.0; // px/frame que equivale a "rápido"

class FluidRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.dpr = 1;
        this.width = 0;
        this.height = 0;
        this.mode = 'water';
        this.sprites = [];
        this._buildSprites('water');
    }

    resize(width, height, dpr) {
        this.width = width;
        this.height = height;
        this.dpr = dpr;
        this.canvas.width = Math.round(width * dpr);
        this.canvas.height = Math.round(height * dpr);
    }

    setMode(mode) {
        if (mode !== this.mode) {
            this.mode = mode;
            this._buildSprites(mode);
        }
    }

    /* ── Sprites ─────────────────────────────────────────── */

    _rampColor(ramp, t) {
        const seg = (RAMPS[ramp].length - 1) * t;
        const i = Math.min(RAMPS[ramp].length - 2, seg | 0);
        const f = seg - i;
        const a = RAMPS[ramp][i], b = RAMPS[ramp][i + 1];
        return [
            a[0] + (b[0] - a[0]) * f,
            a[1] + (b[1] - a[1]) * f,
            a[2] + (b[2] - a[2]) * f,
        ];
    }

    _buildSprites(mode) {
        this.sprites = [];
        const S = 64; // tamaño del sprite en px de dispositivo
        for (let s = 0; s < LUT_STEPS; s++) {
            const [r, g, b] = this._rampColor(mode, s / (LUT_STEPS - 1));
            const cv = document.createElement('canvas');
            cv.width = S; cv.height = S;
            const c = cv.getContext('2d');
            const grad = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
            const rgb = `${r | 0},${g | 0},${b | 0}`;
            if (mode === 'water') {
                // Blob suave: se funde con las vecinas en composición aditiva
                grad.addColorStop(0, `rgba(${rgb},0.95)`);
                grad.addColorStop(0.55, `rgba(${rgb},0.5)`);
                grad.addColorStop(1, `rgba(${rgb},0)`);
            } else {
                // Grano con luz superior izquierda y borde definido
                const hi = `rgba(${Math.min(255, r + 70) | 0},${Math.min(255, g + 60) | 0},${Math.min(255, b + 45) | 0},1)`;
                const lo = `rgba(${r * 0.55 | 0},${g * 0.55 | 0},${b * 0.55 | 0},1)`;
                grad.addColorStop(0, hi);
                grad.addColorStop(0.65, `rgba(${rgb},1)`);
                grad.addColorStop(0.92, lo);
                grad.addColorStop(1, 'rgba(0,0,0,0)');
            }
            c.fillStyle = grad;
            c.fillRect(0, 0, S, S);
            this.sprites.push(cv);
        }
    }

    /* ── Dibujo ──────────────────────────────────────────── */

    draw(sim, view) {
        const ctx = this.ctx;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.width, this.height);

        this._drawParticles(sim);
        this._drawWalls(sim);
        this._drawCursor(sim, view);
        this._drawGravityCompass(sim, view);
    }

    _drawParticles(sim) {
        const ctx = this.ctx;
        const { x, y, vx, vy, n, h } = sim;
        const water = sim.mode === 'water';
        const r = water ? Math.max(3, 0.52 * h) : Math.max(2.2, 0.30 * h);
        const size = r * 2;
        const inv = LUT_STEPS / SPEED_REF;

        ctx.globalCompositeOperation = water ? 'lighter' : 'source-over';
        const sprites = this.sprites;
        for (let i = 0; i < n; i++) {
            const sp = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
            let idx = (sp * inv) | 0;
            if (idx >= LUT_STEPS) idx = LUT_STEPS - 1;
            ctx.drawImage(sprites[idx], x[i] - r, y[i] - r, size, size);
        }
        ctx.globalCompositeOperation = 'source-over';
    }

    _drawWalls(sim) {
        const ctx = this.ctx;
        for (const stroke of sim.wallStrokes) {
            const pts = stroke.pts;
            if (pts.length < 4) {
                // Punto aislado
                ctx.beginPath();
                ctx.arc(pts[0], pts[1], stroke.r, 0, Math.PI * 2);
                ctx.fillStyle = '#8fa3bd';
                ctx.fill();
                continue;
            }
            ctx.beginPath();
            ctx.moveTo(pts[0], pts[1]);
            for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#5c6b82';
            ctx.lineWidth = stroke.r * 2;
            ctx.stroke();
            ctx.strokeStyle = '#aebdd2';
            ctx.lineWidth = Math.max(1, stroke.r * 2 - 5);
            ctx.stroke();
        }
    }

    _drawCursor(sim, view) {
        if (!view.mouseInside || view.pointerType === 'touch') return;
        const ctx = this.ctx;
        const { x, y } = view.mouse;
        let r = null, color = 'rgba(255,255,255,0.35)';
        if (view.tool === 'draw') r = 24;
        else if (view.tool === 'push') { r = 90; color = 'rgba(140,200,255,0.25)'; }
        else if (view.tool === 'wall') { r = 11; color = 'rgba(174,189,210,0.6)'; }
        if (r === null) return;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = color.replace(/[\d.]+\)$/, '0.06)');
        ctx.fill();
    }

    _drawGravityCompass(sim, view) {
        const ctx = this.ctx;
        const cx = this.width - 40, cy = this.height - 40, R = 22;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(10,14,26,0.55)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();

        let ax, ay;
        const g = sim.gravity;
        if (g.towardMouse && view.mouseInside) {
            const dx = view.mouse.x - cx, dy = view.mouse.y - cy;
            const d = Math.hypot(dx, dy) || 1;
            ax = dx / d; ay = dy / d;
        } else if (g.strength === 0) {
            ax = 0; ay = 0;
        } else {
            const rad = g.angle * Math.PI / 180;
            ax = Math.cos(rad); ay = Math.sin(rad);
        }
        if (ax === 0 && ay === 0) {
            ctx.beginPath();
            ctx.arc(cx, cy, 3, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.fill();
            return;
        }
        // Flecha: eje + cabeza triangular
        const tipX = cx + ax * (R - 5), tipY = cy + ay * (R - 5);
        const baseX = tipX - ax * 7, baseY = tipY - ay * 7;
        const px = -ay, py = ax; // perpendicular
        ctx.beginPath();
        ctx.moveTo(cx - ax * 4, cy - ay * 4);
        ctx.lineTo(baseX, baseY);
        ctx.strokeStyle = view.accent;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(baseX + px * 4.5, baseY + py * 4.5);
        ctx.lineTo(baseX - px * 4.5, baseY - py * 4.5);
        ctx.closePath();
        ctx.fillStyle = view.accent;
        ctx.fill();
    }
}