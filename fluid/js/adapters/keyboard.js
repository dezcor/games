/**
 * KeyboardAdapter — implements InputPort over the global shortcuts.
 * Ignora la pulsación cuando el foco está en un control de formulario.
 */
const KeyboardAdapter = {
    attach(input) {
        window.addEventListener('keydown', (e) => {
            if (e.target.matches('input, select, textarea, button')) return;
            switch (e.key) {
                case ' ': e.preventDefault(); input.onTogglePause(); break;
                case 'c': case 'C': input.onClear(); break;
                case 'f': case 'F': input.onFill(); break;
                case '1': input.onMode('water'); break;
                case '2': input.onMode('sand'); break;
                case 'd': case 'D': input.onTool('draw'); break;
                case 'e': case 'E': input.onTool('push'); break;
                case 'm': case 'M': input.onTool('wall'); break;
            }
        });
    },
};