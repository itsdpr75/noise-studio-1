/**
 * Sistema de splitters para paneles ajustables
 * Permite redimensionar paneles arrastrando
 */

const SplitterSystem = {
    // Estado de los splitters
    isDragging: false,
    activeSplitter: null,
    startPos: 0,
    startSize: 0,
    container: null,
    direction: 'horizontal', // 'horizontal' (left-right) o 'vertical' (arriba-abajo)

    /**
     * Inicializa todos los splitters
     */
    init() {
        // Splitter principal vertical (entre panel izquierdo y derecho)
        this.setupSplitter('splitter-main', {
            direction: 'horizontal',
            minSize: 250,
            maxSize: 800,
            panelSelector: '.panel-left',
            containerSelector: '.main-container'
        });

        // Splitter horizontal izquierdo (entre sidebar y opciones)
        this.setupSplitter('splitter-left', {
            direction: 'vertical',
            minSize: 150,
            maxSize: 500,
            panelSelector: '#sidebar-panel',
            containerSelector: '.panel-left'
        });

        // Splitter horizontal derecho (entre preview y export)
        this.setupSplitter('splitter-right', {
            direction: 'vertical',
            minSize: 200,
            maxSize: 700,
            panelSelector: '#preview-panel',
            containerSelector: '.panel-right'
        });

        // Eventos globales
        document.addEventListener('mousemove', (e) => this.onMouseMove(e));
        document.addEventListener('mouseup', () => this.onMouseUp());
    },

    /**
     * Configura un splitter individual
     */
    setupSplitter(id, options) {
        const splitter = document.getElementById(id);
        if (!splitter) return;

        const panel = document.querySelector(options.panelSelector);
        const container = document.querySelector(options.containerSelector);
        if (!panel || !container) return;

        splitter.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.startDrag(e, {
                splitter,
                panel,
                container,
                direction: options.direction,
                minSize: options.minSize,
                maxSize: options.maxSize
            });
        });

        // Touch support
        splitter.addEventListener('touchstart', (e) => {
            const touch = e.touches[0];
            this.startDrag({
                clientX: touch.clientX,
                clientY: touch.clientY,
                preventDefault: () => e.preventDefault()
            }, {
                splitter,
                panel,
                container,
                direction: options.direction,
                minSize: options.minSize,
                maxSize: options.maxSize
            });
        });
    },

    /**
     * Inicia el arrastre
     */
    startDrag(e, config) {
        this.isDragging = true;
        this.activeSplitter = config;
        this.direction = config.direction;
        this.container = config.container;
        this.splitter = config.splitter;

        config.splitter.classList.add('dragging');

        // Obtener tamaño actual del panel
        const rect = config.panel.getBoundingClientRect();
        this.startSize = config.direction === 'horizontal' ? rect.width : rect.height;

        // Posición inicial del mouse
        this.startPos = config.direction === 'horizontal' ? e.clientX : e.clientY;

        document.body.style.cursor = config.direction === 'horizontal' ? 'col-resize' : 'row-resize';
        document.body.style.userSelect = 'none';
        document.body.style.pointerEvents = 'none';
    },

    /**
     * Maneja el movimiento del mouse
     */
    onMouseMove(e) {
        if (!this.isDragging || !this.activeSplitter) return;
        e.preventDefault();
        this.updateSize(e.clientX, e.clientY);
    },

    /**
     * Actualiza el tamaño del panel
     */
    updateSize(clientX, clientY) {
        const config = this.activeSplitter;
        const currentPos = this.direction === 'horizontal' ? clientX : clientY;
        const delta = currentPos - this.startPos;
        let newSize = this.startSize + delta;

        // Limitar tamaño
        newSize = Math.max(config.minSize, Math.min(config.maxSize, newSize));

        // Aplicar nuevo tamaño
        if (this.direction === 'horizontal') {
            config.panel.style.width = `${newSize}px`;
            config.panel.style.flex = '0 0 auto';
            config.panel.style.minWidth = 'unset';
        } else {
            config.panel.style.height = `${newSize}px`;
            config.panel.style.flex = '0 0 auto';
            config.panel.style.minHeight = 'unset';
        }

        // Disparar evento de resize para actualizar canvas
        window.dispatchEvent(new Event('resize'));
    },

    /**
     * Finaliza el arrastre
     */
    onMouseUp() {
        if (!this.isDragging) return;

        if (this.activeSplitter && this.activeSplitter.splitter) {
            this.activeSplitter.splitter.classList.remove('dragging');
        }

        this.isDragging = false;
        this.activeSplitter = null;

        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        document.body.style.pointerEvents = '';
    }
};

// Inicializar al cargar
document.addEventListener('DOMContentLoaded', () => {
    SplitterSystem.init();
});
