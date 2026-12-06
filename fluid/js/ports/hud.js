/**
 * HudPort — DOM output interface (stats chips, tool hint, pause and segmented controls).
 * Implemented by adapters/dom.js.
 */
const HudPort = {
    /** @param {number} fps frames per second (rounded) @param {number} count particle count */
    setStats(fps, count) {},
    /** Reflect the pause state on the pause button. @param {boolean} paused */
    setPaused(paused) {},
    /** Highlight the material segment and swap the body accent class. @param {string} mode 'water' or 'sand' */
    setMode(mode) {},
    /** Highlight the tool segment and update the hint text. @param {string} tool 'draw', 'push' or 'wall' */
    setTool(tool) {},
};