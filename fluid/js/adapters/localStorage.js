/**
 * LocalStorageAdapter — implements RepositoryPort for the sandbox prefs.
 */
const LocalStorageAdapter = {
    loadPrefs() {
        try {
            return JSON.parse(localStorage.getItem(FLUID_PREFS_KEY));
        } catch {
            return null;
        }
    },

    savePrefs(prefs) {
        try {
            localStorage.setItem(FLUID_PREFS_KEY, JSON.stringify(prefs));
        } catch { /* almacenamiento no disponible */ }
    },
};