/* Persistencia local y validación transaccional de configuración. */
(function (root) {
    'use strict';

    const Cookies = {
        set(name, value, days = 365) {
            const date = new Date(Date.now() + days * 86400000);
            document.cookie = `${name}=${encodeURIComponent(value)};expires=${date.toUTCString()};path=/;SameSite=Strict`;
        },
        get(name) {
            const prefix = `${name}=`;
            for (const entry of document.cookie.split(';')) {
                const cookie = entry.trim();
                if (cookie.startsWith(prefix)) {
                    try {
                        return decodeURIComponent(cookie.slice(prefix.length));
                    } catch (error) {
                        console.warn('Cookie mal codificada descartada:', name);
                        return null;
                    }
                }
            }
            return null;
        },
        delete(name) {
            document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;SameSite=Strict`;
        },
        setObject(name, object, days = 365) {
            this.set(name, JSON.stringify(object), days);
        },
        getObject(name) {
            const value = this.get(name);
            if (!value) return null;
            try {
                return JSON.parse(value);
            } catch (error) {
                console.warn('JSON de configuración local inválido:', error);
                return null;
            }
        }
    };

    const DEFAULTS = {
        previewResolution: 512,
        realtimeResolution: 256,
        updateInterval: 50,
        accentColor: '#9b59b6',
        panelSizes: { left: 35, sidebarHeight: 45, previewHeight: 60 }
    };
    const RESOLUTIONS = {
        previewResolution: [256, 512, 1024],
        realtimeResolution: [128, 256, 512]
    };
    const STORAGE_KEY = 'noise_studio_config';
    const LEGACY_STORAGE_KEY = 'png_config';
    const CONFIG_VERSION = 2;

    function cloneDefaults() {
        return JSON.parse(JSON.stringify(DEFAULTS));
    }

    function sanitizeSettings(input, strict = false) {
        const result = cloneDefaults();
        if (!input || typeof input !== 'object' || Array.isArray(input)) return result;
        for (const [key, allowed] of Object.entries(RESOLUTIONS)) {
            if (input[key] === undefined) continue;
            if (allowed.includes(input[key])) result[key] = input[key];
            else if (strict) throw new Error(`Valor inválido para ${key}`);
        }
        if (input.updateInterval !== undefined) {
            const valid = Number.isSafeInteger(input.updateInterval) && input.updateInterval >= 5 && input.updateInterval <= 1000;
            if (valid) result.updateInterval = input.updateInterval;
            else if (strict) throw new Error('Intervalo de actualización inválido');
        }
        if (input.accentColor !== undefined) {
            if (typeof input.accentColor === 'string' && /^#[0-9a-f]{6}$/i.test(input.accentColor)) {
                result.accentColor = input.accentColor;
            } else if (strict) throw new Error('Color de acento inválido');
        }
        if (input.panelSizes && typeof input.panelSizes === 'object') {
            for (const key of Object.keys(result.panelSizes)) {
                const value = input.panelSizes[key];
                if (typeof value === 'number' && Number.isFinite(value) && value >= 5 && value <= 95) {
                    result.panelSizes[key] = value;
                }
            }
        }
        return result;
    }

    function sanitizeExport(input) {
        if (!input || typeof input !== 'object') return null;
        const { width, height, format, channels } = input;
        if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 ||
            width > 22000 || height > 22000) {
            throw new Error('Resolución de exportación inválida');
        }
        if (!['png', 'jpg', 'bmp', 'webp', 'tga'].includes(format)) throw new Error('Formato de exportación inválido');
        if (!channels || ![channels.r, channels.g, channels.b].every(value => typeof value === 'boolean') ||
            (!channels.r && !channels.g && !channels.b)) {
            throw new Error('Canales de exportación inválidos');
        }
        return { width, height, format, channels: { r: channels.r, g: channels.g, b: channels.b } };
    }

    const AppConfig = {
        defaults: DEFAULTS,
        current: cloneDefaults(),

        load() {
            const stored = Cookies.getObject(STORAGE_KEY);
            let settings = stored?.version === CONFIG_VERSION ? stored.settings : null;
            if (!settings) {
                // Migración desde el formato antiguo. El intervalo de 200 ms era
                // el valor por defecto anterior, no una elección del usuario.
                const legacy = Cookies.getObject(LEGACY_STORAGE_KEY);
                if (legacy) {
                    settings = { ...legacy };
                    if (settings.updateInterval === 200) delete settings.updateInterval;
                    Cookies.delete(LEGACY_STORAGE_KEY);
                }
            }
            this.current = sanitizeSettings(settings);
            this.save();
            this.apply();
            return this.current;
        },
        save() {
            try {
                Cookies.setObject(STORAGE_KEY, { version: CONFIG_VERSION, settings: this.current });
                return true;
            } catch (error) {
                console.warn('No se pudo guardar la configuración local:', error);
                return false;
            }
        },
        get(key) {
            return this.current[key] !== undefined ? this.current[key] : this.defaults[key];
        },
        set(key, value) {
            this.current = sanitizeSettings({ ...this.current, [key]: value }, true);
            this.save();
        },
        setMultiple(settings) {
            this.current = sanitizeSettings({ ...this.current, ...settings }, true);
            this.save();
        },
        reset() {
            this.current = cloneDefaults();
            this.save();
            this.apply();
        },
        apply() {
            const color = this.current.accentColor;
            const rootStyle = document.documentElement.style;
            rootStyle.setProperty('--accent-color', color);
            const channels = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16));
            const darker = channels.map(value => Math.max(0, value - 30));
            const lighter = channels.map(value => Math.min(255, value + 60));
            const hex = values => `#${values.map(value => value.toString(16).padStart(2, '0')).join('')}`;
            rootStyle.setProperty('--accent-hover', hex(darker));
            rootStyle.setProperty('--accent-light', hex(lighter));
        },
        export(exportSettings = null) {
            return {
                version: 1,
                config: JSON.parse(JSON.stringify(this.current)),
                generator: root.NoiseAPI?.getCurrentConfig() || null,
                export: exportSettings,
                timestamp: new Date().toISOString()
            };
        },
        import(data) {
            if (!data || typeof data !== 'object' || Array.isArray(data)) {
                throw new Error('El archivo no contiene una configuración válida');
            }
            const settings = sanitizeSettings(data.config, true);
            const exportSettings = sanitizeExport(data.export);
            let generatorConfig = null;
            if (data.generator !== null && data.generator !== undefined) {
                const { type, options } = data.generator;
                const generator = typeof type === 'string' ? root.NoiseAPI?.getGenerator(type) : null;
                if (!generator || !options || typeof options !== 'object' || Array.isArray(options)) {
                    throw new Error('Generador de la configuración desconocido o inválido');
                }
                generatorConfig = {
                    type,
                    options: NoiseCore.validateGroups(generator.getParameterGroups(), options)
                };
            }
            this.current = settings;
            this.save();
            this.apply();
            return { generator: generatorConfig, export: exportSettings };
        }
    };

    root.Cookies = Cookies;
    root.AppConfig = AppConfig;
    document.addEventListener('DOMContentLoaded', () => AppConfig.load());
})(globalThis);
