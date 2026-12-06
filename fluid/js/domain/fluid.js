/* ============================================================
   Fluidos — dominio puro: simulación de partículas y reglas
   del sandbox. Método de doble densidad (Clavet et al. 2005)
   con rejilla espacial hashing. Unidades: píxeles y "frames"
   (dt = 1 por paso de 1/60 s). Sin DOM, sin localStorage.
   Las constantes (MATERIALS, radios, bordes…) viven en
   js/constants.js.
   ============================================================ */

class FluidSim {
    constructor(capacity = SIM_CAPACITY) {
        this.capacity = capacity;
        this.n = 0;

        // Estado de partículas (SoA, typed arrays)
        this.x = new Float32Array(capacity);
        this.y = new Float32Array(capacity);
        this.vx = new Float32Array(capacity);
        this.vy = new Float32Array(capacity);
        this.ox = new Float32Array(capacity);   // posición anterior
        this.oy = new Float32Array(capacity);
        this.rho = new Float32Array(capacity);  // densidad
        this.rhoN = new Float32Array(capacity); // densidad cercana
        this.pr = new Float32Array(capacity);   // presión
        this.prN = new Float32Array(capacity);  // presión cercana
        this._dxAcc = new Float32Array(capacity); // desplazamientos acumulados
        this._dyAcc = new Float32Array(capacity);

        // Mundo
        this.width = 800;
        this.height = 600;
        this.h = DEFAULT_RADIUS;     // radio de interacción
        this.mode = DEFAULT_MODE;
        this.tool = DEFAULT_TOOL;
        this.gravity = { angle: 90, strength: 1, towardMouse: false };
        this.maxParticles = DEFAULT_MAX_PARTICLES;

        // Muros: trazos = puntos-círculo de colisión + render
        this.wallStrokes = [];       // [{ r, pts: [x,y,...] }]
        this.wallCount = 0;
        this._wallDirty = true;

        // Rejilla espacial de partículas (counting sort)
        this._sorted = new Int32Array(capacity);
        this._cellOf = new Int32Array(capacity);
        this._cellStart = new Int32Array(1);
        this._cellCount = new Int32Array(1);
        this._cellCursor = new Int32Array(1);
        this.cols = 1;
        this.rows = 1;
        this._resizeGrid();
    }

    /* ── Configuración del mundo ─────────────────────────── */

    setBounds(width, height) {
        this.width = width;
        this.height = height;
        this._resizeGrid();
        // Mantener las partículas dentro si el lienzo se encoge
        for (let i = 0; i < this.n; i++) {
            if (this.x[i] > width - BOUNDARY) this.x[i] = width - BOUNDARY;
            if (this.y[i] > height - BOUNDARY) this.y[i] = height - BOUNDARY;
        }
    }

    setRadius(h) {
        this.h = h;
        this._resizeGrid();
    }

    setMode(mode) {
        if (MATERIALS[mode]) this.mode = mode;
    }

    setTool(tool) {
        if (TOOLS.includes(tool)) this.tool = tool;
    }

    setMaxParticles(count) {
        this.maxParticles = count;
        if (this.n > count) this.n = count; // recorta el exceso
    }

    setGravityAngle(angle) {
        this.gravity.angle = angle;
    }

    /** @param {number} strength multiplicador (1 = 100%) */
    setGravityStrength(strength) {
        this.gravity.strength = strength;
    }

    setGravityToPointer(enabled) {
        this.gravity.towardMouse = enabled;
    }

    _resizeGrid() {
        this.cols = Math.max(1, Math.ceil(this.width / this.h));
        this.rows = Math.max(1, Math.ceil(this.height / this.h));
        const cells = this.cols * this.rows;
        if (this._cellStart.length < cells + 1) {
            this._cellStart = new Int32Array(cells + 1);
            this._cellCount = new Int32Array(cells);
            this._cellCursor = new Int32Array(cells);
        }
    }

    /* ── Partículas ──────────────────────────────────────── */

    clearFluid() {
        this.n = 0;
    }

    /** Rellena un bloque de `count` partículas apoyado a la izquierda. */
    fill(count) {
        this.n = 0;
        count = Math.min(count, this.capacity);
        const W = this.width, H = this.height;
        const areaW = W * 0.42, areaH = H * 0.75;
        let s = Math.min(0.5 * this.h, Math.sqrt((areaW * areaH) / count));
        // Ajusta el espaciado hasta que el quepa en ancho y alto
        for (let it = 0; it < 3; it++) {
            const cols = Math.max(1, Math.floor(areaW / s));
            const rows = Math.ceil(count / cols);
            if (rows * s <= areaH) break;
            s = (areaH / rows) * 0.98;
        }
        s = Math.max(s, 3);
        const cols = Math.max(1, Math.floor(areaW / s));
        const x0 = BOUNDARY + 12, y0 = H - BOUNDARY - 12;
        for (let k = 0; k < count; k++) {
            const cx = k % cols, cy = (k / cols) | 0;
            const px = x0 + cx * s + (Math.random() - 0.5) * s * 0.4;
            const py = y0 - cy * s + (Math.random() - 0.5) * s * 0.4;
            this._spawn(
                Math.min(Math.max(px, BOUNDARY), W - BOUNDARY),
                Math.min(Math.max(py, BOUNDARY), H - BOUNDARY),
                0, 0
            );
        }
    }

    _spawn(x, y, vx, vy) {
        if (this.n >= this.capacity) return false;
        const i = this.n++;
        this.x[i] = x; this.y[i] = y;
        this.vx[i] = vx; this.vy[i] = vy;
        this.ox[i] = x; this.oy[i] = y;
        return true;
    }

    /** Chorro de partículas a lo largo del segmento (pincel al dibujar). */
    spawnStream(x0, y0, x1, y1, pvx, pvy) {
        const dx = x1 - x0, dy = y1 - y0;
        const dist = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(dist / 6));
        let spawned = 0;
        for (let s = 0; s < steps; s++) {
            const t = steps === 1 ? 1 : s / (steps - 1);
            const cx = x0 + dx * t, cy = y0 + dy * t;
            for (let k = 0; k < 4; k++) {
                if (this.n >= this.maxParticles) return spawned;
                const a = Math.random() * Math.PI * 2;
                const r = Math.sqrt(Math.random()) * DRAW_BRUSH;
                const px = cx + Math.cos(a) * r;
                const py = cy + Math.sin(a) * r;
                if (this._pointInsideWall(px, py, 2)) continue;
                if (!this._spawn(px, py, pvx * 0.6 + (Math.random() - 0.5),
                                     pvy * 0.6 + (Math.random() - 0.5))) return spawned;
                spawned++;
            }
        }
        return spawned;
    }

    /* ── Muros ───────────────────────────────────────────── */

    /** Añade muros interpolando desde la última posición del trazo. */
    drawWalls(x0, y0, x1, y1, newStroke) {
        if (newStroke) {
            this.wallStrokes.push({ r: WALL_BRUSH, pts: [x0, y0] });
            this.wallCount++;
            this._wallDirty = true;
            return;
        }
        const stroke = this.wallStrokes[this.wallStrokes.length - 1];
        if (!stroke) return;
        // Interpolación lineal desde el último punto hasta (x1, y1)
        const startX = stroke.pts[stroke.pts.length - 2];
        const startY = stroke.pts[stroke.pts.length - 1];
        const dx = x1 - startX;
        const dy = y1 - startY;
        const dist = Math.hypot(dx, dy);
        const spacing = stroke.r * 0.6;
        const steps = Math.ceil(dist / spacing);
        for (let s = 1; s <= steps; s++) {
            if (this.wallCount >= MAX_WALLS) return;
            const t = s / steps;
            stroke.pts.push(startX + dx * t, startY + dy * t);
            this.wallCount++;
            this._wallDirty = true;
        }
    }

    eraseWalls(x, y, radius = 26) {
        let removed = false;
        const r2 = radius * radius;
        for (const stroke of this.wallStrokes) {
            const pts = stroke.pts;
            let w = 0;
            for (let i = 0; i < pts.length; i += 2) {
                const dx = pts[i] - x, dy = pts[i + 1] - y;
                if (dx * dx + dy * dy <= r2) { removed = true; continue; }
                pts[w++] = pts[i]; pts[w++] = pts[i + 1];
            }
            pts.length = w;
        }
        if (removed) {
            this.wallStrokes = this.wallStrokes.filter(s => s.pts.length >= 2);
            this._recountWalls();
            this._wallDirty = true;
        }
        return removed;
    }

    clearWalls() {
        this.wallStrokes = [];
        this.wallCount = 0;
        this._wallDirty = true;
    }

    _recountWalls() {
        let c = 0;
        for (const s of this.wallStrokes) c += s.pts.length / 2;
        this.wallCount = c;
    }

    _buildWallGrid() {
        // Rejilla simple celda → índices de muros (los muros son estáticos)
        const cs = 48;
        this._wallCell = cs;
        this._wallCols = Math.max(1, Math.ceil(this.width / cs));
        this._wallRows = Math.max(1, Math.ceil(this.height / cs));
        this._wallGrid = new Map();
        let idx = 0;
        for (const stroke of this.wallStrokes) {
            const pts = stroke.pts;
            for (let i = 0; i < pts.length; i += 2) {
                const cx = Math.min(this._wallCols - 1, Math.max(0, (pts[i] / cs) | 0));
                const cy = Math.min(this._wallRows - 1, Math.max(0, (pts[i + 1] / cs) | 0));
                const key = cy * this._wallCols + cx;
                let bucket = this._wallGrid.get(key);
                if (!bucket) { bucket = []; this._wallGrid.set(key, bucket); }
                bucket.push(idx);
                idx++;
            }
        }
        this._wallList = [];
        for (const stroke of this.wallStrokes) {
            const pts = stroke.pts;
            for (let i = 0; i < pts.length; i += 2) {
                this._wallList.push(pts[i], pts[i + 1], stroke.r);
            }
        }
        this._wallDirty = false;
    }

    _pointInsideWall(x, y, pad) {
        if (this._wallDirty) this._buildWallGrid();
        const cs = this._wallCell;
        const cx = (x / cs) | 0, cy = (y / cs) | 0;
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
            for (let gx = cx - 1; gx <= cx + 1; gx++) {
                const bucket = this._wallGrid.get(gy * this._wallCols + gx);
                if (!bucket) continue;
                for (const wi of bucket) {
                    const wx = this._wallList[wi * 3];
                    const wy = this._wallList[wi * 3 + 1];
                    const rr = this._wallList[wi * 3 + 2] + pad;
                    const dx = x - wx, dy = y - wy;
                    if (dx * dx + dy * dy < rr * rr) return true;
                }
            }
        }
        return false;
    }

    /* ── Rejilla espacial de partículas ──────────────────── */

    _buildGrid() {
        const cs = this.h, cols = this.cols, rows = this.rows;
        const cells = cols * rows;
        const cellStart = this._cellStart, cellCount = this._cellCount;
        const cursor = this._cellCursor, sorted = this._sorted, cellOf = this._cellOf;
        cellCount.fill(0, 0, cells);

        const n = this.n, x = this.x, y = this.y;
        for (let i = 0; i < n; i++) {
            let cx = (x[i] / cs) | 0; if (cx < 0) cx = 0; else if (cx >= cols) cx = cols - 1;
            let cy = (y[i] / cs) | 0; if (cy < 0) cy = 0; else if (cy >= rows) cy = rows - 1;
            const c = cy * cols + cx;
            cellOf[i] = c;
            cellCount[c]++;
        }
        let acc = 0;
        for (let c = 0; c < cells; c++) {
            cellStart[c] = acc;
            cursor[c] = acc;
            acc += cellCount[c];
        }
        cellStart[cells] = acc;
        for (let i = 0; i < n; i++) sorted[cursor[cellOf[i]]++] = i;
    }

    /* ── Paso de simulación ──────────────────────────────── */

    /**
     * @param {object|null} interaction { pushX, pushY, pvx, pvy } — puntero empujando
     */
    step(interaction = null) {
        const M = MATERIALS[this.mode];
        const n = this.n;
        if (n === 0) return;
        const { x, y, vx, vy, ox, oy } = this;
        const h = this.h;

        // 1) Gravedad (+ atracción hacia el puntero)
        this._applyGravity();

        // 2) Herramienta empujar (impulso al puntero)
        if (interaction) this._applyPush(interaction);

        // 3) Integración (avance de posiciones)
        const vmax = 0.5 * h;
        for (let i = 0; i < n; i++) {
            let ux = vx[i], uy = vy[i];
            const sp2 = ux * ux + uy * uy;
            if (sp2 > vmax * vmax) {
                const s = vmax / Math.sqrt(sp2);
                ux *= s; uy *= s;
                vx[i] = ux; vy[i] = uy;
            }
            ox[i] = x[i]; oy[i] = y[i];
            x[i] += ux; y[i] += uy;
        }

        // 4) Rejilla + densidades + presiones
        this._buildGrid();
        this._computeDensity();
        this._computePressure(M);

        // 5) Relajación de doble densidad (desplazamientos)
        this._relax(M);

        // 6) Colisiones + velocidades derivadas de la posición
        this._collideAndDerive(M);

        // 7) Viscosidad (impulsos sobre las velocidades ya derivadas)
        this._viscosity(M);

        // 8) Arrastre granular (arena): frena la componente de la velocidad
        // perpendicular a la gravedad (la que aplana el montón) y deja la
        // paralela (la caída) casi libre. Así la arena cae rápido pero conserva
        // el montículo en vez de nivelar, con cualquier dirección de gravedad.
        if (M.drag) {
            const g = this.gravity;
            if (g.towardMouse && this.mouseInside) {
                // La masa converge al cursor: no hay "caída" definida → freno isotrópico suave.
                const k = 1 - M.drag * 0.5;
                for (let i = 0; i < n; i++) { vx[i] *= k; vy[i] *= k; }
            } else {
                const rad = g.angle * Math.PI / 180;
                const gx = Math.cos(rad), gy = Math.sin(rad); // eje de la gravedad
                const px = -gy, py = gx;                      // perpendicular
                const kPerp = 1 - M.drag;
                const kPara = 1 - M.drag * M.dragParaK;
                for (let i = 0; i < n; i++) {
                    const vPerp = vx[i] * px + vy[i] * py;
                    const vPara = vx[i] * gx + vy[i] * gy;
                    vx[i] = px * vPerp * kPerp + gx * vPara * kPara;
                    vy[i] = py * vPerp * kPerp + gy * vPara * kPara;
                }
            }
        }
    }

    _applyGravity() {
        const { x, y, vx, vy, n, gravity } = this;
        const g = GRAVITY_BASE * gravity.strength;
        if (g === 0) return;
        if (gravity.towardMouse && this.mouseInside) {
            const mx = this.mouseX, my = this.mouseY;
            for (let i = 0; i < n; i++) {
                const dx = mx - x[i], dy = my - y[i];
                const d = Math.hypot(dx, dy);
                if (d > 1) {
                    vx[i] += g * dx / d;
                    vy[i] += g * dy / d;
                }
            }
            // Amortiguación suave: la masa converge y reposa en el cursor
            // en vez de orbitar durante minutos.
            for (let i = 0; i < n; i++) { vx[i] *= 0.99; vy[i] *= 0.99; }
        } else {
            const rad = gravity.angle * Math.PI / 180;
            const gx = g * Math.cos(rad), gy = g * Math.sin(rad);
            for (let i = 0; i < n; i++) { vx[i] += gx; vy[i] += gy; }
        }
    }

    _applyPush({ pushX, pushY, pvx, pvy }) {
        const { x, y, vx, vy, n } = this;
        const R = PUSH_RADIUS, R2 = R * R;
        for (let i = 0; i < n; i++) {
            const dx = x[i] - pushX, dy = y[i] - pushY;
            const d2 = dx * dx + dy * dy;
            if (d2 >= R2) continue;
            const d = Math.sqrt(d2) || 0.001;
            const f = 1 - d / R;
            const s = f * f * (3 - 2 * f) / d; // smoothstep / distancia
            // Barrido: arrastre con el movimiento del puntero + separación radial
            vx[i] += (pvx * 0.22 + dx * s * 0.55) * f;
            vy[i] += (pvy * 0.22 + dy * s * 0.55) * f;
        }
    }

    _computeDensity() {
        const { x, y, rho, rhoN, n, h, cols, rows } = this;
        const cellStart = this._cellStart, sorted = this._sorted;
        rho.fill(0, 0, n);
        rhoN.fill(0, 0, n);
        const h2 = h * h;
        for (let i = 0; i < n; i++) {
            const xi = x[i], yi = y[i];
            let cx = (xi / h) | 0; if (cx < 0) cx = 0; else if (cx >= cols) cx = cols - 1;
            let cy = (yi / h) | 0; if (cy < 0) cy = 0; else if (cy >= rows) cy = rows - 1;
            let sum = 0, sumN = 0;
            const gy0 = Math.max(0, cy - 1), gy1 = Math.min(rows - 1, cy + 1);
            const gx0 = Math.max(0, cx - 1), gx1 = Math.min(cols - 1, cx + 1);
            for (let gy = gy0; gy <= gy1; gy++) {
                const rowOff = gy * cols;
                for (let gx = gx0; gx <= gx1; gx++) {
                    const c = rowOff + gx;
                    const e = cellStart[c + 1];
                    for (let s = cellStart[c]; s < e; s++) {
                        const j = sorted[s];
                        if (j === i) continue;
                        const dx = xi - x[j], dy = yi - y[j];
                        const r2 = dx * dx + dy * dy;
                        if (r2 >= h2 || r2 === 0) continue;
                        const q = 1 - Math.sqrt(r2) / h;
                        sum += q * q;
                        sumN += q * q * q;
                    }
                }
            }
            rho[i] = sum;
            rhoN[i] = sumN;
        }
    }

    _computePressure(M) {
        const { rho, rhoN, pr, prN, n } = this;
        for (let i = 0; i < n; i++) {
            let p = M.k * (rho[i] - M.rho0);
            if (!M.negativePressure && p < 0) p = 0; // arena: sin cohesión
            pr[i] = p;
            prN[i] = M.kNear * rhoN[i];
        }
    }

    _relax(M) {
        const { x, y, pr, prN, n, h, cols, rows } = this;
        const cellStart = this._cellStart, sorted = this._sorted;
        const h2 = h * h;
        const dMax = 0.25 * h, dMin = -0.1 * h;
        const dxAcc = this._dxAcc, dyAcc = this._dyAcc;
        dxAcc.fill(0, 0, n);
        dyAcc.fill(0, 0, n);
        for (let i = 0; i < n; i++) {
            const xi = x[i], yi = y[i];
            let cx = (xi / h) | 0; if (cx < 0) cx = 0; else if (cx >= cols) cx = cols - 1;
            let cy = (yi / h) | 0; if (cy < 0) cy = 0; else if (cy >= rows) cy = rows - 1;
            const gy0 = Math.max(0, cy - 1), gy1 = Math.min(rows - 1, cy + 1);
            const gx0 = Math.max(0, cx - 1), gx1 = Math.min(cols - 1, cx + 1);
            for (let gy = gy0; gy <= gy1; gy++) {
                const rowOff = gy * cols;
                for (let gx = gx0; gx <= gx1; gx++) {
                    const c = rowOff + gx;
                    const e = cellStart[c + 1];
                    for (let s = cellStart[c]; s < e; s++) {
                        const j = sorted[s];
                        if (j <= i) continue; // cada par una sola vez
                        const dx = x[j] - x[i], dy = y[j] - y[i];
                        const r2 = dx * dx + dy * dy;
                        if (r2 >= h2 || r2 < 1e-12) continue;
                        const r = Math.sqrt(r2);
                        const q = 1 - r / h;
                        let d = ((pr[i] + pr[j]) * q + (prN[i] + prN[j]) * q * q) * 0.5;
                        if (d > dMax) d = dMax; else if (d < dMin) d = dMin;
                        const ux = dx / r, uy = dy / r;
                        dxAcc[i] -= d * ux; dyAcc[i] -= d * uy;
                        dxAcc[j] += d * ux; dyAcc[j] += d * uy;
                    }
                }
            }
        }
        // Aplica el desplazamiento con tope por partícula: evita que la
        // presión "teleporte" partículas a través de muros finos.
        const dTot = 0.12 * h, dTot2 = dTot * dTot;
        for (let i = 0; i < n; i++) {
            const ax = dxAcc[i], ay = dyAcc[i];
            const a2 = ax * ax + ay * ay;
            if (a2 <= dTot2 || a2 === 0) {
                x[i] += ax; y[i] += ay;
            } else {
                const s = dTot / Math.sqrt(a2);
                x[i] += ax * s; y[i] += ay * s;
            }
        }
    }

    _collideAndDerive(M) {
        const { x, y, vx, vy, ox, oy, n, width, height } = this;
        if (this._wallDirty) this._buildWallGrid();
        const cs = this._wallCell, wcols = this._wallCols;
        const wgrid = this._wallGrid, wlist = this._wallList;
        const prad = 3; // radio de colisión de la partícula
        const vmax = 0.5 * this.h;

        for (let i = 0; i < n; i++) {
            let ux = x[i] - ox[i], uy = y[i] - oy[i];

            // Bordes de la pantalla
            if (x[i] < BOUNDARY) { x[i] = BOUNDARY; if (ux < 0) { ux = -ux * M.restitution; uy *= M.friction; } }
            else if (x[i] > width - BOUNDARY) { x[i] = width - BOUNDARY; if (ux > 0) { ux = -ux * M.restitution; uy *= M.friction; } }
            if (y[i] < BOUNDARY) { y[i] = BOUNDARY; if (uy < 0) { uy = -uy * M.restitution; ux *= M.friction; } }
            else if (y[i] > height - BOUNDARY) { y[i] = height - BOUNDARY; if (uy > 0) { uy = -uy * M.restitution; ux *= M.friction; } }

            // Muros dibujados: test de barrido segmento→círculo para que
            // ninguna velocidad atraviese el muro en un solo paso.
            const cx = (x[i] / cs) | 0, cy = (y[i] / cs) | 0;
            for (let gy = cy - 1; gy <= cy + 1; gy++) {
                if (gy < 0 || gy >= this._wallRows) continue;
                for (let gx = cx - 1; gx <= cx + 1; gx++) {
                    if (gx < 0 || gx >= wcols) continue;
                    const bucket = wgrid.get(gy * wcols + gx);
                    if (!bucket) continue;
                    for (let b = 0; b < bucket.length; b++) {
                        const wi = bucket[b];
                        const wx = wlist[wi * 3], wy = wlist[wi * 3 + 1];
                        const rr = wlist[wi * 3 + 2] + prad;
                        const dx = x[i] - wx, dy = y[i] - wy;
                        const d2 = dx * dx + dy * dy;

                        if (d2 < rr * rr) {
                            // Dentro del círculo: expulsar radialmente
                            if (d2 === 0) continue;
                            const d = Math.sqrt(d2);
                            const nx = dx / d, ny = dy / d;
                            x[i] = wx + nx * rr;
                            y[i] = wy + ny * rr;
                            const vn = ux * nx + uy * ny;
                            if (vn < 0) {
                                ux -= vn * nx * (1 + M.restitution);
                                uy -= vn * ny * (1 + M.restitution);
                                ux *= M.friction; uy *= M.friction;
                            }
                            continue;
                        }

                        // Fuera: ¿el segmento ox→x cruza el círculo?
                        const sx = ox[i], sy = oy[i];
                        const ex = x[i] - sx, ey = y[i] - sy;
                        const aa = ex * ex + ey * ey;
                        if (aa < 1e-9) continue;
                        const fx = sx - wx, fy = sy - wy;
                        const bb = 2 * (fx * ex + fy * ey);
                        const cc = fx * fx + fy * fy - rr * rr;
                        if (cc < 0) continue; // el inicio ya estaba dentro
                        const disc = bb * bb - 4 * aa * cc;
                        if (disc < 0) continue;
                        const t = (-bb - Math.sqrt(disc)) / (2 * aa);
                        if (t < 0 || t > 1) continue; // no impacta este paso
                        // Coloca la partícula en la superficie de entrada y
                        // elimina la componente normal de la velocidad.
                        const px = sx + ex * t, py = sy + ey * t;
                        let nx = px - wx, ny = py - wy;
                        const nd = Math.hypot(nx, ny) || 1;
                        nx /= nd; ny /= nd;
                        x[i] = wx + nx * rr;
                        y[i] = wy + ny * rr;
                        const vn = ux * nx + uy * ny;
                        if (vn < 0) {
                            ux -= vn * nx * (1 + M.restitution);
                            uy -= vn * ny * (1 + M.restitution);
                            ux *= M.friction; uy *= M.friction;
                        }
                    }
                }
            }

            // Tope de velocidad global
            const sp2 = ux * ux + uy * uy;
            if (sp2 > vmax * vmax) {
                const s = vmax / Math.sqrt(sp2);
                ux *= s; uy *= s;
            }
            vx[i] = ux; vy[i] = uy;
        }
    }

    _viscosity(M) {
        const { x, y, vx, vy, n, h, cols, rows } = this;
        const cellStart = this._cellStart, sorted = this._sorted;
        const h2 = h * h;
        const vmax = 0.5 * h, vmax2 = vmax * vmax;
        for (let i = 0; i < n; i++) {
            const xi = x[i], yi = y[i];
            let cx = (xi / h) | 0; if (cx < 0) cx = 0; else if (cx >= cols) cx = cols - 1;
            let cy = (yi / h) | 0; if (cy < 0) cy = 0; else if (cy >= rows) cy = rows - 1;
            const gy0 = Math.max(0, cy - 1), gy1 = Math.min(rows - 1, cy + 1);
            const gx0 = Math.max(0, cx - 1), gx1 = Math.min(cols - 1, cx + 1);
            for (let gy = gy0; gy <= gy1; gy++) {
                const rowOff = gy * cols;
                for (let gx = gx0; gx <= gx1; gx++) {
                    const c = rowOff + gx;
                    const e = cellStart[c + 1];
                    for (let s = cellStart[c]; s < e; s++) {
                        const j = sorted[s];
                        if (j <= i) continue;
                        const dx = x[i] - x[j], dy = y[i] - y[j];
                        const r2 = dx * dx + dy * dy;
                        if (r2 >= h2 || r2 < 1e-12) continue;
                        const r = Math.sqrt(r2);
                        const ux = dx / r, uy = dy / r;
                        const rvx = vx[i] - vx[j], rvy = vy[i] - vy[j];
                        // Velocidad relativa de aproximación (normal al par)
                        const u = rvx * ux + rvy * uy;
                        const q = 1 - r / h;
                        if (u > 0) {
                            let imp = q * (M.sigma * u + M.beta * u * u);
                            if (imp > u) imp = u; // sin invertir velocidades
                            imp *= 0.5;
                            vx[i] -= imp * ux; vy[i] -= imp * uy;
                            vx[j] += imp * ux; vy[j] += imp * uy;
                        }
                        // Fricción tangencial dinámica (arena): disipa el
                        // cizallamiento. El agarre estático del montón lo
                        // pone el arrastre granular del paso 8.
                        if (M.tau) {
                            const tx = rvx - u * ux, ty = rvy - u * uy;
                            const cTau = Math.min(0.5, M.tau * q * 0.5);
                            vx[i] -= cTau * tx; vy[i] -= cTau * ty;
                            vx[j] += cTau * tx; vy[j] += cTau * ty;
                        }
                    }
                }
            }
        }
        // El impulso viscoso puede aumentar algo la velocidad individual:
        // reajusta el tope para que el clamp global siga siendo cierto.
        for (let i = 0; i < n; i++) {
            const sp2 = vx[i] * vx[i] + vy[i] * vy[i];
            if (sp2 > vmax2) {
                const s = vmax / Math.sqrt(sp2);
                vx[i] *= s; vy[i] *= s;
            }
        }
    }

    /* ── Herramientas y puntero ──────────────────────────── */

    /**
     * Aplica la herramienta activa durante un paso de simulación.
     * `pointer` es el snapshot vivo del PointerAdapter; el dominio
     * consume su marca de paso (`needsNewStroke`, `lastStepX/Y`) y
     * decae la velocidad suavizada cuando el puntero deja de moverse.
     * @param {object} pointer
     */
    toolStep(pointer) {
        // Decaimiento de la velocidad del puntero si deja de moverse
        pointer.pvx *= 0.7;
        pointer.pvy *= 0.7;
        if (!pointer.down) return;
        const rightClick = pointer.button === 2;
        const erase = (pointer.alt || pointer.button === 1) && !rightClick;
        if (this.tool === 'wall' && !rightClick && !erase) {
            this.drawWalls(pointer.lastStepX, pointer.lastStepY, pointer.x, pointer.y,
                          pointer.needsNewStroke);
            pointer.needsNewStroke = false;
        } else if (erase) {
            this.eraseWalls(pointer.x, pointer.y);
        }
        if (this.tool === 'draw' && !rightClick) {
            this.spawnStream(pointer.lastStepX, pointer.lastStepY, pointer.x, pointer.y,
                            pointer.pvx, pointer.pvy);
        }
        pointer.lastStepX = pointer.x;
        pointer.lastStepY = pointer.y;
    }

    /**
     * Impulso de empujar para este paso: el botón derecho o la
     * herramienta "push" barrren el fluido con el movimiento del
     * puntero. @returns {object|null} { pushX, pushY, pvx, pvy }
     */
    pushInteraction(pointer) {
        const pushing = pointer.down && (pointer.button === 2 || this.tool === 'push');
        if (!pushing) return null;
        return { pushX: pointer.x, pushY: pointer.y, pvx: pointer.pvx, pvy: pointer.pvy };
    }

    /* ── Utilidades para el puntero ──────────────────────── */

    setMouse(x, y, inside) {
        this.mouseX = x;
        this.mouseY = y;
        this.mouseInside = inside;
    }

    /** Velocidad media (px/frame) para el degradado de color. */
    meanSpeed() {
        const { vx, vy, n } = this;
        let s = 0;
        for (let i = 0; i < n; i++) s += Math.abs(vx[i]) + Math.abs(vy[i]);
        return n ? s / n : 0;
    }
}
