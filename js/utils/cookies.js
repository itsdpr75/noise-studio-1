/**
 * Utilidades para manejo de cookies
 * Almacenamiento local de configuración sin terceros
 */

const Cookies = {
    /**
     * Establece una cookie
     * @param {string} name - Nombre de la cookie
     * @param {string} value - Valor a guardar
     * @param {number} days - Días de expiración (default: 365)
     */
    set(name, value, days = 365) {
        const date = new Date();
        date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
        const expires = `expires=${date.toUTCString()}`;
        document.cookie = `${name}=${encodeURIComponent(value)};${expires};path=/;SameSite=Strict`;
    },

    /**
     * Obtiene el valor de una cookie
     * @param {string} name - Nombre de la cookie
     * @returns {string|null} - Valor de la cookie o null
     */
    get(name) {
        const nameEQ = `${name}=`;
        const ca = document.cookie.split(';');
        for (let i = 0; i < ca.length; i++) {
            let c = ca[i].trim();
            if (c.indexOf(nameEQ) === 0) {
                return decodeURIComponent(c.substring(nameEQ.length));
            }
        }
        return null;
    },

    /**
     * Elimina una cookie
     * @param {string} name - Nombre de la cookie
     */
    delete(name) {
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`;
    },

    /**
     * Guarda un objeto como JSON en una cookie
     * @param {string} name - Nombre de la cookie
     * @param {object} obj - Objeto a guardar
     * @param {number} days - Días de expiración
     */
    setObject(name, obj, days = 365) {
        this.set(name, JSON.stringify(obj), days);
    },

    /**
     * Obtiene un objeto desde una cookie
     * @param {string} name - Nombre de la cookie
     * @returns {object|null} - Objeto parseado o null
     */
    getObject(name) {
        const value = this.get(name);
        if (value) {
            try {
                return JSON.parse(value);
            } catch (e) {
                console.error('Error parsing cookie:', e);
                return null;
            }
        }
        return null;
    }
};

/**
 * Configuración de la aplicación
 * Maneja todas las preferencias del usuario
 */
const AppConfig = {
    // Valores por defecto
    defaults: {
        previewResolution: 512,
        realtimeResolution: 256,
        updateInterval: 200,
        accentColor: '#9b59b6',
        panelSizes: {
            left: 35,
            sidebarHeight: 45,
            previewHeight: 60
        }
    },

    // Configuración actual
    current: {},

    /**
     * Carga la configuración desde cookies
     */
    load() {
        const saved = Cookies.getObject('png_config');
        this.current = { ...this.defaults, ...saved };
        this.apply();
        return this.current;
    },

    /**
     * Guarda la configuración actual en cookies
     */
    save() {
        Cookies.setObject('png_config', this.current);
    },

    /**
     * Obtiene un valor de configuración
     * @param {string} key - Clave de configuración
     * @returns {*} - Valor
     */
    get(key) {
        return this.current[key] !== undefined ? this.current[key] : this.defaults[key];
    },

    /**
     * Establece un valor de configuración
     * @param {string} key - Clave de configuración
     * @param {*} value - Valor
     */
    set(key, value) {
        this.current[key] = value;
        this.save();
    },

    /**
     * Establece múltiples valores
     * @param {object} settings - Objeto con configuraciones
     */
    setMultiple(settings) {
        this.current = { ...this.current, ...settings };
        this.save();
    },

    /**
     * Restablece a valores por defecto
     */
    reset() {
        this.current = { ...this.defaults };
        this.save();
        this.apply();
    },

    /**
     * Aplica la configuración a la UI
     */
    apply() {
        // Aplicar color de acento
        const root = document.documentElement;
        root.style.setProperty('--accent-color', this.current.accentColor);
        
        // Calcular color hover (más oscuro)
        const hex = this.current.accentColor.replace('#', '');
        const r = Math.max(0, parseInt(hex.substr(0, 2), 16) - 30);
        const g = Math.max(0, parseInt(hex.substr(2, 2), 16) - 30);
        const b = Math.max(0, parseInt(hex.substr(4, 2), 16) - 30);
        const hoverColor = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
        root.style.setProperty('--accent-hover', hoverColor);

        // Calcular color claro (más brillante)
        const rl = Math.min(255, parseInt(hex.substr(0, 2), 16) + 60);
        const gl = Math.min(255, parseInt(hex.substr(2, 2), 16) + 60);
        const bl = Math.min(255, parseInt(hex.substr(4, 2), 16) + 60);
        const lightColor = `#${rl.toString(16).padStart(2, '0')}${gl.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
        root.style.setProperty('--accent-light', lightColor);
    },

    /**
     * Exporta la configuración a un objeto JSON
     * @returns {object} - Configuración completa
     */
    export() {
        return {
            config: this.current,
            generator: window.NoiseAPI ? window.NoiseAPI.getCurrentConfig() : null,
            timestamp: new Date().toISOString()
        };
    },

    /**
     * Importa configuración desde un objeto
     * @param {object} data - Datos a importar
     */
    import(data) {
        if (data.config) {
            this.current = { ...this.defaults, ...data.config };
            this.save();
            this.apply();
        }
        return data.generator || null;
    }
};

// Inicializar al cargar
document.addEventListener('DOMContentLoaded', () => {
    AppConfig.load();
});
