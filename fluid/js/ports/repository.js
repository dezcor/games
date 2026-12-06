/**
 * RepositoryPort — persistence interface (sandbox prefs).
 * Implemented by adapters/localStorage.js.
 */
const RepositoryPort = {
    /** @returns {object|null} saved prefs (null when none or unreadable) */
    loadPrefs() { return null; },
    /** @param {{mode: string, tool: string, count: number, radius: number, gravAngle: number, gravStrength: number, gravMouse: boolean}} prefs */
    savePrefs(prefs) {},
};