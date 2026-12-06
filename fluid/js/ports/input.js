/**
 * InputPort — sandbox commands issued by the UI.
 * Implemented by adapters/dom.js (side panel) and adapters/keyboard.js (shortcuts).
 */
const InputPort = {
    /** @param {string} mode 'water' or 'sand' */
    onMode(mode) {},
    /** @param {string} tool 'draw', 'push' or 'wall' */
    onTool(tool) {},
    /** Toggle the simulation pause. */
    onTogglePause() {},
    /** Fill the stage with the slider's particle count. */
    onFill() {},
    /** Remove all particles. */
    onClear() {},
    /** Remove all drawn walls. */
    onClearWalls() {},
    /** @param {number} value new particle cap */
    onCount(value) {},
    /** @param {number} value new interaction radius */
    onRadius(value) {},
    /** @param {number} value gravity direction in degrees */
    onGravityAngle(value) {},
    /** @param {number} percent gravity intensity 0–200 */
    onGravityStrength(percent) {},
    /** @param {boolean} on gravity pulls toward the pointer */
    onGravityToMouse(on) {},
};