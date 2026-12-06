/**
 * PointerPort — live pointer state (mouse and touch unified).
 * The domain reads this state each simulation step (tools, push, gravity-to-pointer).
 * Implemented by adapters/pointer.js.
 */
const PointerPort = {
    /** Attach pointer listeners to the canvas and feed `state`. @param {HTMLCanvasElement} canvas */
    attach(canvas) {},
    /** Live state:
     * { x, y, pvx, pvy, inside, down, button, alt, lastStepX, lastStepY, needsNewStroke }
     * Coordinates are canvas-relative px; velocities are smoothed px/frame (@60 Hz).
     */
    state: {
        x: 0, y: 0, pvx: 0, pvy: 0,
        inside: false, down: false, button: 0, alt: false,
        lastStepX: 0, lastStepY: 0, needsNewStroke: false,
    },
};