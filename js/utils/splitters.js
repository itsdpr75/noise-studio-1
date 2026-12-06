/* Splitters accesibles mediante Pointer Events, con captura y soporte táctil. */
(function (root) {
    'use strict';

    const SplitterSystem = {
        active: null,

        init() {
            this.setupSplitter('splitter-main', {
                direction: 'horizontal', minSize: 250, maxSize: 800,
                panelSelector: '.panel-left', containerSelector: '.main-container', settingKey: 'left'
            });
            this.setupSplitter('splitter-left', {
                direction: 'vertical', minSize: 150, maxSize: 500,
                panelSelector: '#sidebar-panel', containerSelector: '.panel-left', settingKey: 'sidebarHeight'
            });
            this.setupSplitter('splitter-right', {
                direction: 'vertical', minSize: 200, maxSize: 700,
                panelSelector: '#preview-panel', containerSelector: '.panel-right', settingKey: 'previewHeight'
            });
            this.applySavedSizes();
        },

        setupSplitter(id, options) {
            const splitter = document.getElementById(id);
            const panel = document.querySelector(options.panelSelector);
            const container = document.querySelector(options.containerSelector);
            if (!splitter || !panel || !container) return;
            const config = { ...options, splitter, panel, container };
            splitter.addEventListener('pointerdown', event => {
                if (event.button !== 0) return;
                event.preventDefault();
                const direction = id === 'splitter-main' && window.innerWidth <= 768
                    ? 'vertical'
                    : config.direction;
                const rect = panel.getBoundingClientRect();
                this.active = {
                    ...config,
                    direction,
                    pointerId: event.pointerId,
                    startPosition: direction === 'horizontal' ? event.clientX : event.clientY,
                    startSize: direction === 'horizontal' ? rect.width : rect.height
                };
                splitter.setPointerCapture(event.pointerId);
                splitter.classList.add('dragging');
                document.body.style.cursor = direction === 'horizontal' ? 'col-resize' : 'row-resize';
                document.body.style.userSelect = 'none';
            });
            splitter.addEventListener('pointermove', event => {
                if (!this.active || this.active.pointerId !== event.pointerId) return;
                this.updateSize(event);
            });
            const finish = event => {
                if (!this.active || this.active.pointerId !== event.pointerId) return;
                this.saveSize();
                this.cleanup();
            };
            splitter.addEventListener('pointerup', finish);
            splitter.addEventListener('pointercancel', finish);
            splitter.addEventListener('lostpointercapture', event => {
                if (this.active?.pointerId === event.pointerId) this.cleanup();
            });
        },

        updateSize(event) {
            const active = this.active;
            const position = active.direction === 'horizontal' ? event.clientX : event.clientY;
            const containerRect = active.container.getBoundingClientRect();
            const containerSize = active.direction === 'horizontal' ? containerRect.width : containerRect.height;
            const maximum = Math.min(active.maxSize, Math.max(active.minSize, containerSize - 100));
            const size = Math.max(active.minSize, Math.min(maximum,
                active.startSize + position - active.startPosition));
            if (active.direction === 'horizontal') {
                active.panel.style.width = `${size}px`;
            } else {
                active.panel.style.height = `${size}px`;
            }
            active.panel.style.flex = '0 0 auto';
            active.panel.style.minWidth = active.direction === 'horizontal' ? '0' : '';
            active.panel.style.minHeight = active.direction === 'vertical' ? '0' : '';
        },

        saveSize() {
            if (!this.active?.settingKey) return;
            const active = this.active;
            const panelRect = active.panel.getBoundingClientRect();
            const containerRect = active.container.getBoundingClientRect();
            const size = active.direction === 'horizontal' ? panelRect.width : panelRect.height;
            const total = active.direction === 'horizontal' ? containerRect.width : containerRect.height;
            const percentage = Math.max(5, Math.min(95, size / total * 100));
            AppConfig.setMultiple({
                panelSizes: { ...AppConfig.get('panelSizes'), [active.settingKey]: percentage }
            });
        },

        applySavedSizes() {
            const sizes = AppConfig.get('panelSizes');
            if (!sizes) return;
            if (window.innerWidth > 768) {
                document.querySelector('.panel-left').style.width = `${sizes.left}%`;
            }
            document.getElementById('sidebar-panel').style.height = `${sizes.sidebarHeight}%`;
            document.getElementById('preview-panel').style.height = `${sizes.previewHeight}%`;
        },

        cleanup() {
            if (this.active) this.active.splitter.classList.remove('dragging');
            this.active = null;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        }
    };

    document.addEventListener('DOMContentLoaded', () => SplitterSystem.init());
    window.addEventListener('blur', () => SplitterSystem.cleanup());
    root.SplitterSystem = SplitterSystem;
})(globalThis);
