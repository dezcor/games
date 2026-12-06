/**
 * RendererPort — board drawing interface.
 * Implemented by adapters/canvas.js. Called once per frame after the domain steps.
 */
const RendererPort = {
    /** Grab the canvas and its 2d context. @param {HTMLCanvasElement} canvas */
    init(canvas) {},
    /** Resize the backing store. @param {number} width CSS px @param {number} height CSS px @param {number} dpr device pixel ratio */
    resize(width, height, dpr) {},
    /** Rebuild the sprite LUT for the material. @param {string} mode 'water' or 'sand' */
    setMode(mode) {},
    /** Draw one frame of the stage.
     * @param {FluidSim} sim read-only view of the domain state
     * @param {object} view { tool: string, mouse: object, mouseInside: boolean, accent: string }
     */
    draw(sim, view) {},
};