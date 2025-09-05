var gridApp = (function () {
    'use strict';

    let ElementData$5 = class ElementData {
        constructor(element) {
            this._element = element;
        }
        has(key) {
            return this._element.hasAttribute(`data-${key}`);
        }
        get(key) {
            return this._element.getAttribute(`data-${key}`);
        }
        set(key, value = '') {
            this._element.setAttribute(`data-${key}`, value);
        }
        remove(key) {
            this._element.removeAttribute(`data-${key}`);
        }
        toggle(key, value) {
            if (value) {
                this.set(key);
            }
            else {
                this.remove(key);
            }
        }
    };

    let GridAppGrid$2 = class GridAppGrid {
        constructor(app, config) {
            this._app = app;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._gridElementConstructors = config.elements;
            this._zoomConfig = config.zoom;
            const appRect = app.element.getBoundingClientRect();
            this._initialOffset = {
                x: appRect.width / 2,
                y: appRect.height / 2,
            };
            this._currentElementId = 1;
            this.element.classList.add('app-grid');
            this.element.style.setProperty('--gridapp-grid-size', config.size.toString());
            this.element.style.setProperty('--gridapp-offset-x', this._initialOffset.x.toString());
            this.element.style.setProperty('--gridapp-offset-y', this._initialOffset.y.toString());
            this.element.style.setProperty('--gridapp-zoom', config.zoom.default.toString());
            this._focusedComponent = null;
            this._pointerInteractingElement = null;
            this._modules = new Map();
            for (const [moduleName, module] of Object.entries(config.modules)) {
                const moduleObj = new module.constructor(this, module.config);
                this._modules.set(moduleName, moduleObj);
            }
            this._data = new ElementData$5(this._element);
            this.setActiveTool('grab');
        }
        get app() {
            return this._app;
        }
        get element() {
            return this._element;
        }
        get data() {
            return this._data;
        }
        get gridElementConstructors() {
            return this._gridElementConstructors;
        }
        get initialOffset() {
            return this._initialOffset;
        }
        get pointerInteractingElement() {
            return this._pointerInteractingElement;
        }
        get focusedComponent() {
            return this._focusedComponent;
        }
        get zoom() {
            return Number(this.element.style.getPropertyValue('--gridapp-zoom'));
        }
        get offset() {
            return {
                x: Number(this.element.style.getPropertyValue('--gridapp-offset-x')),
                y: Number(this.element.style.getPropertyValue('--gridapp-offset-y')),
            };
        }
        get isGridMoving() {
            return this.data.get('moving') === 'grid';
        }
        get gridElements() {
            return Array.from(this.element.querySelectorAll('.app-element')).map((el) => el.gridAppInstance);
        }
        get activeTool() {
            let activeTool = this.data.get('active-tool');
            if (!activeTool) {
                activeTool = 'grab';
                this._data.set('active-tool', activeTool);
            }
            return activeTool;
        }
        append(...elements) {
            for (const element of elements) {
                this._element.append(element.element);
            }
        }
        setMoving(value) {
            this._data.set('moving', value);
        }
        stopMoving() {
            this._data.remove('moving');
        }
        getNextGridElementId() {
            return this._currentElementId++;
        }
        createElement(type, label) {
            const GridElementConstructor = this._gridElementConstructors.find((c) => c.type === type && c.label === label)?.constructor;
            if (!GridElementConstructor) {
                throw new Error(`No component type registered for type "${type}" and id "${label}".`);
            }
            const component = new GridElementConstructor(this);
            component.setId(this.getNextGridElementId());
            return component;
        }
        calculateMovePosition(viewPortMouseCoords, position) {
            const zoom = this.zoom;
            const delta = {
                x: (this.app.lastMousePosition.x - viewPortMouseCoords.x) / zoom,
                y: (this.app.lastMousePosition.y - viewPortMouseCoords.y) / zoom,
            };
            return {
                x: position.x - delta.x,
                y: position.y - delta.y,
            };
        }
        setZoom(zoom) {
            this.element.style.setProperty('--gridapp-zoom', zoom.toString());
        }
        updateZoom(moveDelta) {
            const zoom = moveDelta * this._zoomConfig.step;
            const currentZoom = this.zoom;
            const newZoom = Math.min(this._zoomConfig.max, Math.max(this._zoomConfig.min, currentZoom + zoom));
            this.setZoom(newZoom);
        }
        setOffset(offset) {
            this.element.style.setProperty('--gridapp-offset-x', offset.x.toString());
            this.element.style.setProperty('--gridapp-offset-y', offset.y.toString());
        }
        updateOffset(move) {
            const offset = this.offset;
            this.setOffset({
                x: offset.x - move.x,
                y: offset.y - move.y,
            });
        }
        setPointerInteractingElement(element) {
            this._pointerInteractingElement = element;
        }
        setFocusedComponent(component) {
            if (this._focusedComponent) {
                this._focusedComponent.toggleFocused(false);
            }
            this._focusedComponent = component;
            if (this._focusedComponent) {
                this._focusedComponent.toggleFocused(true);
                let currentElement = this._focusedComponent.element;
                while (currentElement.parentElement && currentElement.parentElement.closest('.app-grid')) {
                    currentElement.parentElement.append(currentElement);
                    currentElement = currentElement.parentElement;
                }
            }
        }
        setActiveTool(tool) {
            this.data.set('active-tool', tool);
        }
        onMouseDown(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            // fix for mouse up outside window
            if (this._pointerInteractingElement) {
                this._pointerInteractingElement.gridAppInstance.toggleMoving(false);
                this._pointerInteractingElement = null;
            }
            for (const module of this._modules.values()) {
                module.onMouseDown(e);
            }
            if (this.activeTool === 'grab' && this.pointerInteractingElement === null) {
                this.setMoving('grid');
                this.setFocusedComponent(null);
            }
        }
        onMouseMove(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            if (!this.app.mouseDown)
                return;
            for (const module of this._modules.values()) {
                module.onMouseMove(e);
            }
            if (this.isGridMoving) {
                const zoom = this.zoom;
                this.updateOffset({
                    x: (this.app.lastMousePosition.x - e.clientX) / zoom,
                    y: (this.app.lastMousePosition.y - e.clientY) / zoom,
                });
            }
        }
        onMouseUp(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            if (!this.app.mouseDown)
                return;
            for (const module of this._modules.values()) {
                module.onMouseUp(e);
            }
            if (this.isGridMoving) {
                this.stopMoving();
            }
            this.setPointerInteractingElement(null);
        }
        onClick(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            for (const module of this._modules.values()) {
                module.onClick(e);
            }
        }
        onWheelMove(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            this.updateZoom(e.deltaY < 0 ? 1 : -1);
        }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
        onContextMenu(_e) { }
        import(data) {
            this._currentElementId = data.currentElementId;
            this.setZoom(data.zoom);
            this.setOffset(data.offset);
            for (const elementData of data.elements) {
                const component = this.createElement(elementData.type, elementData.label);
                component.import(elementData);
                this.element.append(component.element);
            }
        }
        export() {
            const currentElementId = this._currentElementId;
            const zoom = this.zoom;
            const offset = this.offset;
            const elementsData = this.gridElements.map((component) => component.export());
            const modulesData = {};
            for (const [name, module] of this._modules.entries()) {
                modulesData[name] = module.export();
            }
            return {
                currentElementId: currentElementId,
                zoom: zoom,
                offset: offset,
                elements: elementsData,
                modules: modulesData,
            };
        }
    };

    const isWithinRadius = (pos1, pos2, radius) => {
        const dx = pos1.x - pos2.x;
        const dy = pos1.y - pos2.y;
        const distanceSquared = dx * dx + dy * dy;
        return distanceSquared <= radius * radius;
    };

    class GridApp {
        constructor(appContainer, config) {
            this._element = this._getAppContainerElement(appContainer);
            this._element.classList.add('app-container');
            this._events = new Map();
            this._mouseDown = false;
            this._lastMousePosition = { x: 0, y: 0 };
            this._clickEventElement = null;
            this._clickEventPosition = { x: 0, y: 0 };
            this._grid = new GridAppGrid$2(this, config.grid);
            this._element.append(this._grid.element);
            this._modules = new Map();
            for (const [moduleName, module] of Object.entries(config.modules)) {
                const moduleObj = new module.constructor(this, module.config);
                this._element.append(moduleObj.element);
                this._modules.set(moduleName, moduleObj);
            }
            this._registerWindowEventListeners();
        }
        get element() {
            return this._element;
        }
        get mouseDown() {
            return this._mouseDown;
        }
        get lastMousePosition() {
            return this._lastMousePosition;
        }
        get modules() {
            return this._modules;
        }
        get events() {
            return this._events;
        }
        get grid() {
            return this._grid;
        }
        _getAppContainerElement(appContainer) {
            if (typeof appContainer === 'string') {
                appContainer = document.querySelector(appContainer);
                if (!appContainer) {
                    throw new Error(`Element with selector "${appContainer}" not found.`);
                }
            }
            return appContainer;
        }
        _registerWindowEventListeners() {
            window.addEventListener('pointerdown', (e) => {
                const target = e.target;
                if (!target.closest('.app-container'))
                    return;
                e.preventDefault();
                this._grid.onMouseDown(e);
                for (const module of this._modules.values()) {
                    module.onMouseDown(e);
                }
                this.setMouseDown();
                this.setLastMousePosition({ x: e.clientX, y: e.clientY });
                this._clickEventElement = target;
                this._clickEventPosition = { x: e.clientX, y: e.clientY };
            });
            window.addEventListener('pointermove', (e) => {
                const target = e.target;
                if (!target.closest('.app-container'))
                    return;
                e.preventDefault();
                this._grid.onMouseMove(e);
                for (const module of this._modules.values()) {
                    module.onMouseMove(e);
                }
                this.setLastMousePosition({ x: e.clientX, y: e.clientY });
                if (this.grid.data.get('moving')) {
                    this._clickEventElement = null;
                }
            });
            window.addEventListener('pointerup', (e) => {
                const target = e.target;
                e.preventDefault();
                this._grid.onMouseUp(e);
                for (const module of this._modules.values()) {
                    module.onMouseUp(e);
                }
                this.setMouseUp();
                if (this._clickEventElement === target &&
                    isWithinRadius(this._clickEventPosition, { x: e.clientX, y: e.clientY }, 5)) {
                    this._grid.onClick(e);
                    for (const module of this._modules.values()) {
                        module.onClick(e);
                    }
                }
            });
            window.addEventListener('wheel', (e) => {
                const target = e.target;
                if (!target.closest('.app-container'))
                    return;
                e.preventDefault();
                this._grid.onWheelMove(e);
                for (const module of this._modules.values()) {
                    module.onWheelMove(e);
                }
            }, { passive: false });
            window.addEventListener('keydown', (e) => {
                const target = e.target;
                if (!target.closest('.app-container'))
                    return;
                e.preventDefault();
                this._grid.onKeyDown(e);
                for (const module of this._modules.values()) {
                    module.onKeyDown(e);
                }
            });
            window.addEventListener('keyup', (e) => {
                const target = e.target;
                if (!target.closest('.app-container'))
                    return;
                e.preventDefault();
                this._grid.onKeyUp(e);
                for (const module of this._modules.values()) {
                    module.onKeyUp(e);
                }
            });
            window.addEventListener('contextmenu', (e) => {
                const target = e.target;
                if (!target.closest('.app-container'))
                    return;
                e.preventDefault();
                this._grid.onContextMenu(e);
                for (const module of this._modules.values()) {
                    module.onContextMenu(e);
                }
            });
        }
        setMouseDown() {
            this._mouseDown = true;
        }
        setLastMousePosition(position) {
            this._lastMousePosition = position;
        }
        setMouseUp() {
            this._mouseDown = false;
        }
        import(data) {
            for (const [moduleName, moduleData] of Object.entries(data.modules)) {
                const module = this._modules.get(moduleName);
                if (!module) {
                    throw new Error(`Module "${moduleName}" is not registered.`);
                }
                module.import(moduleData);
            }
        }
        export() {
            const modulesData = {};
            for (const [moduleName, module] of this._modules.entries()) {
                modulesData[moduleName] = module.export();
            }
            return {
                grid: this._grid.export(),
                modules: modulesData,
            };
        }
    }

    let GridAppGridElement$2 = class GridAppGridElement {
        constructor(grid, config) {
            this._grid = grid;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._data = new ElementData$5(this._element);
            this._data.set('type', config.type);
            this._data.set('label', config.label);
            this.setPosition({ x: 0, y: 0 });
            this.setMinSize({ w: 0, h: 0 });
            this.setSize({ w: 0, h: 0 });
            this.setBackgroundColor(config.defaultBackgroundColor);
            this.setTextColor(config.defaultTextColor);
        }
        get element() {
            return this._element;
        }
        get parentElement() {
            const parentElement = this._element.parentElement;
            if (!parentElement) {
                throw new Error('Element has no parent element.');
            }
            return parentElement;
        }
        get parent() {
            if (this.parentElement.gridAppInstance instanceof GridAppGrid$2) {
                return this.parentElement.gridAppInstance;
            }
            return this.parentElement.gridAppInstance.component;
        }
        get data() {
            return this._data;
        }
        get type() {
            const type = this._data.get('type');
            if (!type) {
                throw new Error('Element type is not set.');
            }
            return type;
        }
        get label() {
            const label = this._data.get('label');
            if (!label) {
                throw new Error('Element label is not set.');
            }
            return label;
        }
        get id() {
            const id = this._data.get('id');
            if (!id) {
                throw new Error('Element id is not set.');
            }
            return Number(id);
        }
        get grid() {
            return this._grid;
        }
        get position() {
            return {
                x: Number(this._element.style.getPropertyValue('--gridapp-element-x')),
                y: Number(this._element.style.getPropertyValue('--gridapp-element-y')),
            };
        }
        get minSize() {
            return {
                w: Number(this._element.style.getPropertyValue('--gridapp-element-min-w')),
                h: Number(this._element.style.getPropertyValue('--gridapp-element-min-h')),
            };
        }
        get size() {
            return {
                w: Number(this._element.style.getPropertyValue('--gridapp-element-w')),
                h: Number(this._element.style.getPropertyValue('--gridapp-element-h')),
            };
        }
        get isMoving() {
            return this._data.has('moving');
        }
        get backgroundColor() {
            const bgColor = this._element.style.getPropertyValue('--gridapp-element-bg-color');
            return bgColor.split(',').map(Number);
        }
        get textColor() {
            const textColor = this._element.style.getPropertyValue('--gridapp-element-text-color');
            return textColor.split(',').map(Number);
        }
        toggleMoving(value) {
            this._data.toggle('moving', value);
        }
        setMinSize(size) {
            this._element.style.setProperty('--gridapp-element-min-w', size.w.toString());
            this._element.style.setProperty('--gridapp-element-min-h', size.h.toString());
        }
        setSize(size) {
            this._element.style.setProperty('--gridapp-element-w', size.w.toString());
            this._element.style.setProperty('--gridapp-element-h', size.h.toString());
        }
        setId(value) {
            this._data.set('id', value.toString());
        }
        setPosition(position) {
            this._element.style.setProperty('--gridapp-element-x', position.x.toString());
            this._element.style.setProperty('--gridapp-element-y', position.y.toString());
        }
        setBackgroundColor(color) {
            this._element.style.setProperty('--gridapp-element-bg-color', color.join(', '));
        }
        setTextColor(color) {
            this._element.style.setProperty('--gridapp-element-text-color', color.join(', '));
        }
    };

    class GridAppGridModule {
        constructor(grid, config) {
            this._grid = grid;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this.element.classList.add('app-module');
            this.element.dataset['label'] = config.label;
        }
        get grid() {
            return this._grid;
        }
        get element() {
            return this._element;
        }
        get label() {
            const label = this._element.dataset['label'];
            if (!label) {
                throw new Error('Module label is not set.');
            }
            return label;
        }
        calculateMovePosition(viewPortMouseCoords, position) {
            const zoom = this.grid.zoom;
            const delta = {
                x: (this.grid.app.lastMousePosition.x - viewPortMouseCoords.x) / zoom,
                y: (this.grid.app.lastMousePosition.y - viewPortMouseCoords.y) / zoom,
            };
            return {
                x: position.x - delta.x,
                y: position.y - delta.y,
            };
        }
    }

    class GridAppGridComponents extends GridAppGridModule {
        constructor(grid, config) {
            super(grid, config);
            this._collisionConfig = config.collision || {};
        }
        _getCollisionComponents(component) {
            const id = component.id;
            const label = component.label;
            return this.grid.gridElements.filter((c) => c.type === 'component' &&
                c.id !== id &&
                this._collisionConfig[label] &&
                (this._collisionConfig[label].length === 0 || this._collisionConfig[label].includes(c.label)));
        }
        _getPositionsOverlap(position1, size1, position2, size2) {
            if (position1.x < position2.x + size2.w &&
                position1.x + size1.w > position2.x &&
                position1.y < position2.y + size2.h &&
                position1.y + size1.h > position2.y) {
                return true;
            }
            return false;
        }
        _detectCollision(component, movePosition) {
            const componentSize = component.size;
            const componentPosition = component.position;
            const collisionComponents = this._getCollisionComponents(component);
            for (const collisionComponent of collisionComponents) {
                const collisionComponentPosition = collisionComponent.position;
                const collisionComponentSize = collisionComponent.size;
                if (this._getPositionsOverlap(movePosition, componentSize, collisionComponentPosition, collisionComponentSize) &&
                    !this._getPositionsOverlap(componentPosition, componentSize, collisionComponentPosition, collisionComponentSize)) {
                    return true;
                }
            }
            return false;
        }
        onMouseDown(e) {
            const target = e.target;
            const componentElement = target.closest('[data-type="component"]');
            if (componentElement) {
                componentElement.gridAppInstance.onMouseDown(e);
                this.grid.setFocusedComponent(componentElement.gridAppInstance);
            }
        }
        onMouseMove(e) {
            const element = this.grid.pointerInteractingElement;
            if (element === null)
                return;
            if (element.dataset['type'] !== 'component')
                return;
            const componentElement = element;
            const viewPortMouseCoords = {
                x: e.clientX,
                y: e.clientY,
            };
            const componentPosition = componentElement.gridAppInstance.position;
            const movePosition = this.calculateMovePosition(viewPortMouseCoords, componentPosition);
            if (!this._detectCollision(componentElement.gridAppInstance, movePosition)) {
                componentElement.gridAppInstance.onMouseMove(e);
            }
        }
        onMouseUp(e) {
            const element = this.grid.pointerInteractingElement;
            if (element === null)
                return;
            if (element.dataset['type'] !== 'component')
                return;
            const componentElement = element;
            componentElement.gridAppInstance.onMouseUp(e);
        }
        onClick(_e) { }
        onWheelMove(_e) { }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
        import(_data) { }
        export() {
            return {};
        }
    }

    class GridAppGridConnections extends GridAppGridModule {
        constructor(grid, config) {
            super(grid, config);
            const connectionTypes = Object.keys(this.grid.gridElementConstructors.filter((c) => c.type === 'connection'));
            if (connectionTypes.length === 0) {
                throw new Error('No connection types registered.');
            }
            this._currentConnectionType = connectionTypes[0];
        }
        get currentConnectionType() {
            return this._currentConnectionType;
        }
        onMouseDown(e) {
            const target = e.target;
            const connectionElement = target.closest('[data-type="connection"]');
            if (connectionElement) {
                connectionElement.gridAppInstance.onMouseDown(e);
                return;
            }
            const componentConnectorElement = target.closest('.app-component-connector[data-connector-type="output"]');
            if (componentConnectorElement) {
                componentConnectorElement.gridAppInstance.onMouseDown(e);
            }
        }
        onMouseMove(e) {
            const element = this.grid.pointerInteractingElement;
            if (element === null)
                return;
            if (element.dataset['type'] !== 'connection')
                return;
            const connectionElement = element;
            connectionElement.gridAppInstance.onMouseMove(e);
        }
        onMouseUp(e) {
            const element = this.grid.pointerInteractingElement;
            if (element === null)
                return;
            if (element.dataset['type'] !== 'connection')
                return;
            const connectionElement = element;
            connectionElement.gridAppInstance.onMouseUp(e);
        }
        onClick(_e) { }
        onWheelMove(_e) { }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
        import(_data) { }
        export() {
            return {};
        }
    }

    var CONNECTOR_TYPES$5;
    (function (CONNECTOR_TYPES) {
        CONNECTOR_TYPES["INPUT"] = "input";
        CONNECTOR_TYPES["OUTPUT"] = "output";
    })(CONNECTOR_TYPES$5 || (CONNECTOR_TYPES$5 = {}));
    var RESIZE_TYPES$5;
    (function (RESIZE_TYPES) {
        RESIZE_TYPES["LEFT"] = "left";
        RESIZE_TYPES["RIGHT"] = "right";
        RESIZE_TYPES["TOP"] = "top";
        RESIZE_TYPES["BOTTOM"] = "bottom";
    })(RESIZE_TYPES$5 || (RESIZE_TYPES$5 = {}));

    class GridAppConnection extends GridAppGridElement$2 {
        constructor(grid, config) {
            super(grid, config);
            this.element.classList.add('app-element');
            this.element.dataset['startAnchorId'] = '0';
            this.element.dataset['endAnchorId'] = '0';
            this.element.style.setProperty('--x2', '0');
            this.element.style.setProperty('--y2', '0');
            this.element.style.setProperty('--deg', '0');
        }
        get startAnchorId() {
            return Number(this.element.dataset['startAnchorId']);
        }
        get endAnchorId() {
            return Number(this.element.dataset['endAnchorId']);
        }
        get distance() {
            return Number(this.element.style.getPropertyValue('--dist'));
        }
        get endPosition() {
            return {
                x: Number(this.element.style.getPropertyValue('--x2')),
                y: Number(this.element.style.getPropertyValue('--y2')),
            };
        }
        setDegree(deg) {
            this.element.style.setProperty('--deg', deg.toString());
        }
        getDegree() {
            return Number(this.element.style.getPropertyValue('--deg'));
        }
        setDistance(distance) {
            this.element.style.setProperty('--dist', distance.toString());
        }
        setEndPosition(position) {
            this.element.style.setProperty('--x2', position.x.toString());
            this.element.style.setProperty('--y2', position.y.toString());
        }
        setStartAnchorId(id) {
            this.element.dataset['startAnchorId'] = id.toString();
        }
        setEndAnchorId(id) {
            this.element.dataset['endAnchorId'] = id.toString();
        }
        onMouseDown(e) {
            const zoom = this.grid.zoom;
            const offset = this.grid.offset;
            const initialOffset = this.grid.initialOffset;
            this.setEndAnchorId(0);
            this.generateConnectionPath({
                x: (e.clientX - initialOffset.x) / zoom + initialOffset.x - offset.x,
                y: (e.clientY - initialOffset.y) / zoom + initialOffset.y - offset.y,
            });
            this.grid.setPointerInteractingElement(this.element);
            this.toggleMoving(true);
        }
        onMouseMove(e) {
            const zoom = this.grid.zoom;
            const offset = this.grid.offset;
            const initialOffset = this.grid.initialOffset;
            this.generateConnectionPath({
                x: (e.clientX - initialOffset.x) / zoom + initialOffset.x - offset.x,
                y: (e.clientY - initialOffset.y) / zoom + initialOffset.y - offset.y,
            });
        }
        onMouseUp(e) {
            const target = e.target;
            const pointedElement = target.closest('.app-component-connector[data-connector-type="input"]');
            if (pointedElement && pointedElement.gridAppInstance.component.id !== this.startAnchorId) {
                const zoom = this.grid.zoom;
                const offset = this.grid.offset;
                const initialOffset = this.grid.initialOffset;
                this.generateConnectionPath({
                    x: (e.clientX - initialOffset.x) / zoom + initialOffset.x - offset.x,
                    y: (e.clientY - initialOffset.y) / zoom + initialOffset.y - offset.y,
                });
                this.setEndAnchorId(pointedElement.gridAppInstance.component.id);
                this.toggleMoving(false);
            }
            else {
                this.element.parentElement.removeChild(this.element);
            }
        }
        onClick(_e) { }
        onWheelMove(_e) { }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
    }

    let GridAppComponentConnector$1 = class GridAppComponentConnector {
        constructor(grid, config) {
            this._grid = grid;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._element.classList.add(`app-component-connector`);
            this._element.dataset['label'] = config.label;
            this._element.dataset['connectorType'] = config.connectorType;
        }
        get element() {
            return this._element;
        }
        get grid() {
            return this._grid;
        }
        get component() {
            const gridComponentElement = this._element.closest('.app-element[data-type="component"]');
            if (!gridComponentElement) {
                throw new Error('No grid component found for connector.');
            }
            return gridComponentElement.gridAppInstance;
        }
        get label() {
            const label = this._element.dataset['label'];
            if (!label) {
                throw new Error('Connector label is not set.');
            }
            return label;
        }
        get connectorType() {
            const type = this._element.dataset['connectorType'];
            if (!type) {
                throw new Error('Connector type is not set.');
            }
            return type;
        }
        onMouseDown(e) {
            const zoom = this.grid.zoom;
            const offset = this.grid.offset;
            const connection = this.grid.createElement('connection', 'line');
            connection.setStartAnchorId(this.component.id);
            this.grid.append(connection);
            connection.setPosition({
                x: (e.clientX - this.grid.initialOffset.x) / zoom + this.grid.initialOffset.x - offset.x,
                y: (e.clientY - this.grid.initialOffset.y) / zoom + this.grid.initialOffset.y - offset.y,
            });
            this.grid.setPointerInteractingElement(connection.element);
            connection.toggleMoving(true);
            return true;
        }
        onConnectionStart() {
            // Implement connection start logic if needed
            console.log(`Connection started for connector: ${this.label}`);
        }
        onConnectionEnd() {
            // Implement connection end logic if needed
            console.log(`Connection ended for connector: ${this.label}`);
        }
    };

    class GridAppLineConnection extends GridAppConnection {
        constructor(grid) {
            super(grid, {
                type: 'connection',
                label: 'line',
                defaultBackgroundColor: [255, 0, 0],
                defaultTextColor: [0, 0, 0],
            });
        }
        generateConnectionPath(endPosition) {
            this.setEndPosition(endPosition);
            const startPosition = this.position;
            const deg = this._calcRotateDeg(startPosition, endPosition);
            const distance = this._calcDistance(startPosition, endPosition);
            this.setDegree(deg);
            this.setDistance(distance);
        }
        _calcRotateDeg(pos1, pos2) {
            const x = pos2.x - pos1.x;
            const y = pos2.y - pos1.y;
            const angle = Math.atan2(x, y);
            const deg = -angle * (180 / Math.PI);
            return deg;
        }
        _calcDistance(pos1, pos2) {
            const x = (pos2.x - pos1.x) ** 2;
            const y = (pos2.y - pos1.y) ** 2;
            return Math.sqrt(x + y);
        }
        import(data) {
            this.setPosition(data.position);
            this.setEndPosition(data.endPosition);
            this.setDegree(this._calcRotateDeg(data.position, data.endPosition));
            this.setStartAnchorId(data.startAnchorId);
            this.setEndAnchorId(data.endAnchorId);
            this.setBackgroundColor(data.backgroundColor);
            this.setTextColor(data.textColor);
        }
        export() {
            const id = this.id;
            const type = this.type;
            const label = this.label;
            const startAnchorId = this.startAnchorId;
            const endAnchorId = this.endAnchorId;
            const position = this.position;
            const endPosition = this.endPosition;
            const size = this.size;
            const backgroundColor = this.backgroundColor;
            const textColor = this.textColor;
            return {
                id: id,
                type: type,
                label: label,
                startAnchorId: startAnchorId,
                endAnchorId: endAnchorId,
                position: { x: position.x, y: position.y },
                endPosition: { x: endPosition.x, y: endPosition.y },
                size: size,
                backgroundColor: backgroundColor,
                textColor: textColor,
            };
        }
    }

    let ElementData$4 = class ElementData {
        constructor(element) {
            this._element = element;
        }
        has(key) {
            return this._element.hasAttribute(`data-${key}`);
        }
        get(key) {
            return this._element.getAttribute(`data-${key}`);
        }
        set(key, value = '') {
            this._element.setAttribute(`data-${key}`, value);
        }
        remove(key) {
            this._element.removeAttribute(`data-${key}`);
        }
        toggle(key, value) {
            if (value) {
                this.set(key);
            }
            else {
                this.remove(key);
            }
        }
    };

    let GridAppGrid$1 = class GridAppGrid {
        constructor(app, config) {
            this._app = app;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._gridElementConstructors = config.elements;
            this._zoomConfig = config.zoom;
            const appRect = app.element.getBoundingClientRect();
            this._initialOffset = {
                x: appRect.width / 2,
                y: appRect.height / 2,
            };
            this._currentElementId = 1;
            this.element.classList.add('app-grid');
            this.element.style.setProperty('--gridapp-grid-size', config.size.toString());
            this.element.style.setProperty('--gridapp-offset-x', this._initialOffset.x.toString());
            this.element.style.setProperty('--gridapp-offset-y', this._initialOffset.y.toString());
            this.element.style.setProperty('--gridapp-zoom', config.zoom.default.toString());
            this._focusedComponent = null;
            this._pointerInteractingElement = null;
            this._modules = new Map();
            for (const [moduleName, module] of Object.entries(config.modules)) {
                const moduleObj = new module.constructor(this, module.config);
                this._modules.set(moduleName, moduleObj);
            }
            this._data = new ElementData$4(this._element);
            this.setActiveTool('grab');
        }
        get app() {
            return this._app;
        }
        get element() {
            return this._element;
        }
        get data() {
            return this._data;
        }
        get gridElementConstructors() {
            return this._gridElementConstructors;
        }
        get initialOffset() {
            return this._initialOffset;
        }
        get pointerInteractingElement() {
            return this._pointerInteractingElement;
        }
        get focusedComponent() {
            return this._focusedComponent;
        }
        get zoom() {
            return Number(this.element.style.getPropertyValue('--gridapp-zoom'));
        }
        get offset() {
            return {
                x: Number(this.element.style.getPropertyValue('--gridapp-offset-x')),
                y: Number(this.element.style.getPropertyValue('--gridapp-offset-y')),
            };
        }
        get isGridMoving() {
            return this.data.get('moving') === 'grid';
        }
        get gridElements() {
            return Array.from(this.element.querySelectorAll('.app-element')).map((el) => el.gridAppInstance);
        }
        get activeTool() {
            let activeTool = this.data.get('active-tool');
            if (!activeTool) {
                activeTool = 'grab';
                this._data.set('active-tool', activeTool);
            }
            return activeTool;
        }
        append(...elements) {
            for (const element of elements) {
                this._element.append(element.element);
            }
        }
        setMoving(value) {
            this._data.set('moving', value);
        }
        stopMoving() {
            this._data.remove('moving');
        }
        getNextGridElementId() {
            return this._currentElementId++;
        }
        createElement(type, label) {
            const GridElementConstructor = this._gridElementConstructors.find((c) => c.type === type && c.label === label)?.constructor;
            if (!GridElementConstructor) {
                throw new Error(`No component type registered for type "${type}" and id "${label}".`);
            }
            const component = new GridElementConstructor(this);
            component.setId(this.getNextGridElementId());
            return component;
        }
        calculateMovePosition(viewPortMouseCoords, position) {
            const zoom = this.zoom;
            const delta = {
                x: (this.app.lastMousePosition.x - viewPortMouseCoords.x) / zoom,
                y: (this.app.lastMousePosition.y - viewPortMouseCoords.y) / zoom,
            };
            return {
                x: position.x - delta.x,
                y: position.y - delta.y,
            };
        }
        setZoom(zoom) {
            this.element.style.setProperty('--gridapp-zoom', zoom.toString());
        }
        updateZoom(moveDelta) {
            const zoom = moveDelta * this._zoomConfig.step;
            const currentZoom = this.zoom;
            const newZoom = Math.min(this._zoomConfig.max, Math.max(this._zoomConfig.min, currentZoom + zoom));
            this.setZoom(newZoom);
        }
        setOffset(offset) {
            this.element.style.setProperty('--gridapp-offset-x', offset.x.toString());
            this.element.style.setProperty('--gridapp-offset-y', offset.y.toString());
        }
        updateOffset(move) {
            const offset = this.offset;
            this.setOffset({
                x: offset.x - move.x,
                y: offset.y - move.y,
            });
        }
        setPointerInteractingElement(element) {
            this._pointerInteractingElement = element;
        }
        setFocusedComponent(component) {
            if (this._focusedComponent) {
                this._focusedComponent.toggleFocused(false);
            }
            this._focusedComponent = component;
            if (this._focusedComponent) {
                this._focusedComponent.toggleFocused(true);
                let currentElement = this._focusedComponent.element;
                while (currentElement.parentElement && currentElement.parentElement.closest('.app-grid')) {
                    currentElement.parentElement.append(currentElement);
                    currentElement = currentElement.parentElement;
                }
            }
        }
        setActiveTool(tool) {
            this.data.set('active-tool', tool);
        }
        onMouseDown(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            // fix for mouse up outside window
            if (this._pointerInteractingElement) {
                this._pointerInteractingElement.gridAppInstance.toggleMoving(false);
                this._pointerInteractingElement = null;
            }
            for (const module of this._modules.values()) {
                module.onMouseDown(e);
            }
            if (this.activeTool === 'grab' && this.pointerInteractingElement === null) {
                this.setMoving('grid');
                this.setFocusedComponent(null);
            }
        }
        onMouseMove(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            if (!this.app.mouseDown)
                return;
            for (const module of this._modules.values()) {
                module.onMouseMove(e);
            }
            if (this.isGridMoving) {
                const zoom = this.zoom;
                this.updateOffset({
                    x: (this.app.lastMousePosition.x - e.clientX) / zoom,
                    y: (this.app.lastMousePosition.y - e.clientY) / zoom,
                });
            }
        }
        onMouseUp(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            if (!this.app.mouseDown)
                return;
            for (const module of this._modules.values()) {
                module.onMouseUp(e);
            }
            if (this.isGridMoving) {
                this.stopMoving();
            }
            this.setPointerInteractingElement(null);
        }
        onClick(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            for (const module of this._modules.values()) {
                module.onClick(e);
            }
        }
        onWheelMove(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            this.updateZoom(e.deltaY < 0 ? 1 : -1);
        }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
        onContextMenu(_e) { }
        import(data) {
            this._currentElementId = data.currentElementId;
            this.setZoom(data.zoom);
            this.setOffset(data.offset);
            for (const elementData of data.elements) {
                const component = this.createElement(elementData.type, elementData.label);
                component.import(elementData);
                this.element.append(component.element);
            }
        }
        export() {
            const currentElementId = this._currentElementId;
            const zoom = this.zoom;
            const offset = this.offset;
            const elementsData = this.gridElements.map((component) => component.export());
            const modulesData = {};
            for (const [name, module] of this._modules.entries()) {
                modulesData[name] = module.export();
            }
            return {
                currentElementId: currentElementId,
                zoom: zoom,
                offset: offset,
                elements: elementsData,
                modules: modulesData,
            };
        }
    };

    let GridAppGridElement$1 = class GridAppGridElement {
        constructor(grid, config) {
            this._grid = grid;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._data = new ElementData$4(this._element);
            this._data.set('type', config.type);
            this._data.set('label', config.label);
            this.setPosition({ x: 0, y: 0 });
            this.setMinSize({ w: 0, h: 0 });
            this.setSize({ w: 0, h: 0 });
            this.setBackgroundColor(config.defaultBackgroundColor);
            this.setTextColor(config.defaultTextColor);
        }
        get element() {
            return this._element;
        }
        get parentElement() {
            const parentElement = this._element.parentElement;
            if (!parentElement) {
                throw new Error('Element has no parent element.');
            }
            return parentElement;
        }
        get parent() {
            if (this.parentElement.gridAppInstance instanceof GridAppGrid$1) {
                return this.parentElement.gridAppInstance;
            }
            return this.parentElement.gridAppInstance.component;
        }
        get data() {
            return this._data;
        }
        get type() {
            const type = this._data.get('type');
            if (!type) {
                throw new Error('Element type is not set.');
            }
            return type;
        }
        get label() {
            const label = this._data.get('label');
            if (!label) {
                throw new Error('Element label is not set.');
            }
            return label;
        }
        get id() {
            const id = this._data.get('id');
            if (!id) {
                throw new Error('Element id is not set.');
            }
            return Number(id);
        }
        get grid() {
            return this._grid;
        }
        get position() {
            return {
                x: Number(this._element.style.getPropertyValue('--gridapp-element-x')),
                y: Number(this._element.style.getPropertyValue('--gridapp-element-y')),
            };
        }
        get minSize() {
            return {
                w: Number(this._element.style.getPropertyValue('--gridapp-element-min-w')),
                h: Number(this._element.style.getPropertyValue('--gridapp-element-min-h')),
            };
        }
        get size() {
            return {
                w: Number(this._element.style.getPropertyValue('--gridapp-element-w')),
                h: Number(this._element.style.getPropertyValue('--gridapp-element-h')),
            };
        }
        get isMoving() {
            return this._data.has('moving');
        }
        get backgroundColor() {
            const bgColor = this._element.style.getPropertyValue('--gridapp-element-bg-color');
            return bgColor.split(',').map(Number);
        }
        get textColor() {
            const textColor = this._element.style.getPropertyValue('--gridapp-element-text-color');
            return textColor.split(',').map(Number);
        }
        toggleMoving(value) {
            this._data.toggle('moving', value);
        }
        setMinSize(size) {
            this._element.style.setProperty('--gridapp-element-min-w', size.w.toString());
            this._element.style.setProperty('--gridapp-element-min-h', size.h.toString());
        }
        setSize(size) {
            this._element.style.setProperty('--gridapp-element-w', size.w.toString());
            this._element.style.setProperty('--gridapp-element-h', size.h.toString());
        }
        setId(value) {
            this._data.set('id', value.toString());
        }
        setPosition(position) {
            this._element.style.setProperty('--gridapp-element-x', position.x.toString());
            this._element.style.setProperty('--gridapp-element-y', position.y.toString());
        }
        setBackgroundColor(color) {
            this._element.style.setProperty('--gridapp-element-bg-color', color.join(', '));
        }
        setTextColor(color) {
            this._element.style.setProperty('--gridapp-element-text-color', color.join(', '));
        }
    };

    var CONNECTOR_TYPES$4;
    (function (CONNECTOR_TYPES) {
        CONNECTOR_TYPES["INPUT"] = "input";
        CONNECTOR_TYPES["OUTPUT"] = "output";
    })(CONNECTOR_TYPES$4 || (CONNECTOR_TYPES$4 = {}));
    var RESIZE_TYPES$4;
    (function (RESIZE_TYPES) {
        RESIZE_TYPES["LEFT"] = "left";
        RESIZE_TYPES["RIGHT"] = "right";
        RESIZE_TYPES["TOP"] = "top";
        RESIZE_TYPES["BOTTOM"] = "bottom";
    })(RESIZE_TYPES$4 || (RESIZE_TYPES$4 = {}));

    let GridAppComponentContainer$1 = class GridAppComponentContainer {
        constructor(grid, _config) {
            this._grid = grid;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._element.classList.add(`app-component-container`);
        }
        get element() {
            return this._element;
        }
        get grid() {
            return this._grid;
        }
        get component() {
            const componentElement = this._element.closest('.app-element[data-type="component"]');
            if (!componentElement) {
                throw new Error('No grid component found for connector.');
            }
            return componentElement.gridAppInstance;
        }
    };

    let GridAppComponent$1 = class GridAppComponent extends GridAppGridElement$1 {
        constructor(grid, config) {
            super(grid, config);
            this.element.classList.add('app-element');
            this.setMinSize(config.minSize);
            this.setSize(config.size);
            if (config.resize.length > 0) {
                const resizeElements = this._generateResizeElements(config.resize);
                this.element.append(...resizeElements);
            }
            if (config.container) {
                const container = new GridAppComponentContainer$1(this.grid, {});
                this.element.append(container.element);
            }
        }
        get isResizing() {
            return this.data.has('resizing');
        }
        get isFocused() {
            return this.data.has('focused');
        }
        get resizingType() {
            const resizingType = this.data.get('resizing');
            if (!resizingType) {
                throw new Error('Resizing type is not set.');
            }
            return resizingType;
        }
        get containerElement() {
            return this.element.querySelector('.app-component-container');
        }
        get container() {
            const containerElement = this.containerElement;
            if (!containerElement) {
                return null;
            }
            return containerElement.gridAppInstance;
        }
        _generateResizeElements(resizeConfig) {
            const resizeElements = [];
            for (const resizeType of resizeConfig) {
                const resizeElement = document.createElement('div');
                resizeElement.classList.add('app-component-resize');
                resizeElement.dataset['resizeType'] = resizeType;
                resizeElements.push(resizeElement);
            }
            return resizeElements;
        }
        _checkPositionInContainerBounds(position) {
            const parent = this.parent;
            console.log(parent);
            if (!(parent instanceof GridAppComponent)) {
                return true;
            }
            const container = parent.container;
            console.log(container);
            if (!container) {
                return true;
            }
            const componentSize = this.size;
            const containerRect = container.element.getBoundingClientRect();
            console.log('Container Rect:', containerRect);
            console.log('Position to check:', position);
            return (position.x >= 0 &&
                position.x + componentSize.w <= containerRect.width &&
                position.y >= 0 &&
                position.y + componentSize.h <= containerRect.height);
        }
        toggleFocused(value) {
            this.data.toggle('focused', value);
        }
        setResizing(value) {
            this.data.set('resizing', value);
        }
        stopResizing() {
            this.data.remove('resizing');
        }
        moveConnectionElements(delta) {
            const id = this.id;
            const startConnectionElements = this.grid.element.querySelectorAll(`[data-type="connection"][data-start-anchor-id="${id}"]`);
            for (const connectionElement of startConnectionElements) {
                const gridAppConnection = connectionElement.gridAppInstance;
                const connectionStartPosition = gridAppConnection.position;
                const connectionEndPosition = gridAppConnection.endPosition;
                gridAppConnection.setPosition({
                    x: connectionStartPosition.x - delta.x,
                    y: connectionStartPosition.y - delta.y,
                });
                gridAppConnection.generateConnectionPath(connectionEndPosition);
            }
            const endConnectionElements = this.grid.element.querySelectorAll(`[data-type="connection"][data-end-anchor-id="${id}"]`);
            for (const connectionElement of endConnectionElements) {
                const gridAppConnection = connectionElement.gridAppInstance;
                const connectionEndPosition = gridAppConnection.endPosition;
                gridAppConnection.generateConnectionPath({
                    x: connectionEndPosition.x - delta.x,
                    y: connectionEndPosition.y - delta.y,
                });
            }
        }
        move(e) {
            const zoom = this.grid.zoom;
            const position = this.position;
            const delta = {
                x: (this.grid.app.lastMousePosition.x - e.clientX) / zoom,
                y: (this.grid.app.lastMousePosition.y - e.clientY) / zoom,
            };
            const newPosition = {
                x: position.x - delta.x,
                y: position.y - delta.y,
            };
            if (this._checkPositionInContainerBounds(newPosition)) {
                this.setPosition(newPosition);
                this.moveConnectionElements(delta);
            }
        }
        resize(e) {
            const zoom = this.grid.zoom;
            const position = this.position;
            const resizingType = this.resizingType;
            const size = this.size;
            const minSize = this.minSize;
            const delta = {
                x: (this.grid.app.lastMousePosition.x - e.clientX) / zoom,
                y: (this.grid.app.lastMousePosition.y - e.clientY) / zoom,
            };
            switch (resizingType) {
                case RESIZE_TYPES$4.LEFT:
                    if (size.w + delta.x < minSize.w) {
                        delta.x = minSize.w - size.w;
                    }
                    this.setSize({ w: size.w + delta.x, h: size.h });
                    this.setPosition({ x: position.x - delta.x, y: position.y });
                    break;
                case RESIZE_TYPES$4.RIGHT:
                    this.setSize({ w: size.w - delta.x, h: size.h });
                    break;
                case RESIZE_TYPES$4.TOP:
                    if (size.h + delta.y < minSize.h) {
                        delta.y = minSize.h - size.h;
                    }
                    this.setSize({ w: size.w, h: size.h + delta.y });
                    this.setPosition({ x: position.x, y: position.y - delta.y });
                    break;
                case RESIZE_TYPES$4.BOTTOM:
                    this.setSize({ w: size.w, h: size.h - delta.y });
                    break;
                default:
                    throw new Error(`Invalid resize type: ${resizingType}`);
            }
            this.moveConnectionElements(delta);
        }
        onMouseDown(e) {
            const target = e.target;
            switch (this.grid.activeTool) {
                case 'grab': {
                    this.grid.setPointerInteractingElement(this.element);
                    this.toggleMoving(true);
                    this.grid.setMoving('element');
                    break;
                }
                case 'resize': {
                    if (target.classList.contains('app-component-resize')) {
                        const resizeType = target.dataset['resizeType'];
                        if (!resizeType) {
                            throw new Error('Resize type is not set.');
                        }
                        this.grid.setPointerInteractingElement(this.element);
                        this.setResizing(resizeType);
                    }
                    break;
                }
            }
        }
        onMouseMove(e) {
            if (this.isMoving) {
                this.move(e);
            }
            else if (this.isResizing) {
                this.resize(e);
            }
        }
        onMouseUp(e) {
            const target = e.target;
            const targetComponentContainerElement = target.closest('.app-element[data-type="component"] > .app-component-container');
            if (targetComponentContainerElement) {
                const componentElement = targetComponentContainerElement.closest('.app-element[data-type="component"]');
                if (!componentElement) {
                    throw new Error('Component element not found.');
                }
                if (this.parentElement !== targetComponentContainerElement) {
                    const component = componentElement.gridAppInstance;
                    if (confirm(`Place ${this.type} component inside this ${component.type} component container?`)) {
                        targetComponentContainerElement.append(this.element);
                        this.setPosition({ x: 0, y: 0 });
                    }
                }
            }
            this.toggleMoving(false);
            this.grid.stopMoving();
            this.stopResizing();
        }
        onClick(_e) { }
        onWheelMove(_e) { }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
    };

    class GridAppComponentConnector {
        constructor(grid, config) {
            this._grid = grid;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._element.classList.add(`app-component-connector`);
            this._element.dataset['label'] = config.label;
            this._element.dataset['connectorType'] = config.connectorType;
        }
        get element() {
            return this._element;
        }
        get grid() {
            return this._grid;
        }
        get component() {
            const gridComponentElement = this._element.closest('.app-element[data-type="component"]');
            if (!gridComponentElement) {
                throw new Error('No grid component found for connector.');
            }
            return gridComponentElement.gridAppInstance;
        }
        get label() {
            const label = this._element.dataset['label'];
            if (!label) {
                throw new Error('Connector label is not set.');
            }
            return label;
        }
        get connectorType() {
            const type = this._element.dataset['connectorType'];
            if (!type) {
                throw new Error('Connector type is not set.');
            }
            return type;
        }
        onMouseDown(e) {
            const zoom = this.grid.zoom;
            const offset = this.grid.offset;
            const connection = this.grid.createElement('connection', 'line');
            connection.setStartAnchorId(this.component.id);
            this.grid.append(connection);
            connection.setPosition({
                x: (e.clientX - this.grid.initialOffset.x) / zoom + this.grid.initialOffset.x - offset.x,
                y: (e.clientY - this.grid.initialOffset.y) / zoom + this.grid.initialOffset.y - offset.y,
            });
            this.grid.setPointerInteractingElement(connection.element);
            connection.toggleMoving(true);
            return true;
        }
        onConnectionStart() {
            // Implement connection start logic if needed
            console.log(`Connection started for connector: ${this.label}`);
        }
        onConnectionEnd() {
            // Implement connection end logic if needed
            console.log(`Connection ended for connector: ${this.label}`);
        }
    }

    class GridAppBlockComponent extends GridAppComponent$1 {
        constructor(grid) {
            super(grid, {
                type: 'component',
                label: 'block',
                defaultBackgroundColor: [40, 46, 48],
                defaultTextColor: [167, 178, 184],
                size: { w: 50, h: 50 },
                minSize: { w: 50, h: 50 },
                resize: [],
                container: false,
            });
            const componentHeadElement = document.createElement('div');
            componentHeadElement.classList.add(`component-head`);
            componentHeadElement.innerText = 'Block Title';
            this.element.append(componentHeadElement);
            const componentBodyElement = document.createElement('div');
            componentBodyElement.classList.add(`component-body`);
            componentBodyElement.innerText = 'Content goes here...';
            this.element.append(componentBodyElement);
            this._createConnector('left', CONNECTOR_TYPES$4.INPUT);
            this._createConnector('right', CONNECTOR_TYPES$4.OUTPUT);
        }
        get headElement() {
            return this.element.querySelector(`.component-head`);
        }
        get bodyElement() {
            return this.element.querySelector(`.component-body`);
        }
        get title() {
            return this.headElement.innerText;
        }
        get body() {
            return this.bodyElement.innerText;
        }
        _createConnector(label, connectorType) {
            const connector = new GridAppComponentConnector(this.grid, {
                label: label,
                connectorType: connectorType,
            });
            this.element.append(connector.element);
        }
        setTitle(value) {
            this.headElement.innerText = value;
        }
        setBody(value) {
            this.bodyElement.innerText = value;
        }
        copy() {
            const newComponent = this.grid.createElement(this.type, this.label);
            newComponent.setPosition(this.position);
            newComponent.setBackgroundColor(this.backgroundColor);
            newComponent.setTextColor(this.textColor);
            newComponent.setTitle(this.title);
            newComponent.setBody(this.body);
            return newComponent;
        }
        import(data) {
            this.setId(data.id);
            this.setPosition(data.position);
            this.setSize(data.size);
            this.setBackgroundColor(data.backgroundColor);
            this.setTextColor(data.textColor);
            this.setTitle(data.title);
            this.setBody(data.body);
            for (const connectorData of data.connectors) {
                this._createConnector(connectorData.label, connectorData.connectorType);
            }
        }
        export() {
            const id = this.id;
            const type = this.type;
            const label = this.label;
            const position = this.position;
            const size = this.size;
            const backgroundColor = this.backgroundColor;
            const textColor = this.textColor;
            const title = this.title;
            const body = this.body;
            const connectors = [];
            const connectorElements = this.element.querySelectorAll('.app-component-connector');
            for (const connectorElement of connectorElements) {
                const connector = connectorElement.gridAppInstance;
                connectors.push({
                    label: connector.label,
                    connectorType: connector.connectorType,
                });
            }
            return {
                id: id,
                type: type,
                label: label,
                position: { x: position.x, y: position.y },
                size: { w: size.w, h: size.h },
                backgroundColor: backgroundColor,
                textColor: textColor,
                title: title,
                body: body,
                connectors: connectors,
            };
        }
    }

    let ElementData$3 = class ElementData {
        constructor(element) {
            this._element = element;
        }
        has(key) {
            return this._element.hasAttribute(`data-${key}`);
        }
        get(key) {
            return this._element.getAttribute(`data-${key}`);
        }
        set(key, value = '') {
            this._element.setAttribute(`data-${key}`, value);
        }
        remove(key) {
            this._element.removeAttribute(`data-${key}`);
        }
        toggle(key, value) {
            if (value) {
                this.set(key);
            }
            else {
                this.remove(key);
            }
        }
    };

    class GridAppGrid {
        constructor(app, config) {
            this._app = app;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._gridElementConstructors = config.elements;
            this._zoomConfig = config.zoom;
            const appRect = app.element.getBoundingClientRect();
            this._initialOffset = {
                x: appRect.width / 2,
                y: appRect.height / 2,
            };
            this._currentElementId = 1;
            this.element.classList.add('app-grid');
            this.element.style.setProperty('--gridapp-grid-size', config.size.toString());
            this.element.style.setProperty('--gridapp-offset-x', this._initialOffset.x.toString());
            this.element.style.setProperty('--gridapp-offset-y', this._initialOffset.y.toString());
            this.element.style.setProperty('--gridapp-zoom', config.zoom.default.toString());
            this._focusedComponent = null;
            this._pointerInteractingElement = null;
            this._modules = new Map();
            for (const [moduleName, module] of Object.entries(config.modules)) {
                const moduleObj = new module.constructor(this, module.config);
                this._modules.set(moduleName, moduleObj);
            }
            this._data = new ElementData$3(this._element);
            this.setActiveTool('grab');
        }
        get app() {
            return this._app;
        }
        get element() {
            return this._element;
        }
        get data() {
            return this._data;
        }
        get gridElementConstructors() {
            return this._gridElementConstructors;
        }
        get initialOffset() {
            return this._initialOffset;
        }
        get pointerInteractingElement() {
            return this._pointerInteractingElement;
        }
        get focusedComponent() {
            return this._focusedComponent;
        }
        get zoom() {
            return Number(this.element.style.getPropertyValue('--gridapp-zoom'));
        }
        get offset() {
            return {
                x: Number(this.element.style.getPropertyValue('--gridapp-offset-x')),
                y: Number(this.element.style.getPropertyValue('--gridapp-offset-y')),
            };
        }
        get isGridMoving() {
            return this.data.get('moving') === 'grid';
        }
        get gridElements() {
            return Array.from(this.element.querySelectorAll('.app-element')).map((el) => el.gridAppInstance);
        }
        get activeTool() {
            let activeTool = this.data.get('active-tool');
            if (!activeTool) {
                activeTool = 'grab';
                this._data.set('active-tool', activeTool);
            }
            return activeTool;
        }
        append(...elements) {
            for (const element of elements) {
                this._element.append(element.element);
            }
        }
        setMoving(value) {
            this._data.set('moving', value);
        }
        stopMoving() {
            this._data.remove('moving');
        }
        getNextGridElementId() {
            return this._currentElementId++;
        }
        createElement(type, label) {
            const GridElementConstructor = this._gridElementConstructors.find((c) => c.type === type && c.label === label)?.constructor;
            if (!GridElementConstructor) {
                throw new Error(`No component type registered for type "${type}" and id "${label}".`);
            }
            const component = new GridElementConstructor(this);
            component.setId(this.getNextGridElementId());
            return component;
        }
        calculateMovePosition(viewPortMouseCoords, position) {
            const zoom = this.zoom;
            const delta = {
                x: (this.app.lastMousePosition.x - viewPortMouseCoords.x) / zoom,
                y: (this.app.lastMousePosition.y - viewPortMouseCoords.y) / zoom,
            };
            return {
                x: position.x - delta.x,
                y: position.y - delta.y,
            };
        }
        setZoom(zoom) {
            this.element.style.setProperty('--gridapp-zoom', zoom.toString());
        }
        updateZoom(moveDelta) {
            const zoom = moveDelta * this._zoomConfig.step;
            const currentZoom = this.zoom;
            const newZoom = Math.min(this._zoomConfig.max, Math.max(this._zoomConfig.min, currentZoom + zoom));
            this.setZoom(newZoom);
        }
        setOffset(offset) {
            this.element.style.setProperty('--gridapp-offset-x', offset.x.toString());
            this.element.style.setProperty('--gridapp-offset-y', offset.y.toString());
        }
        updateOffset(move) {
            const offset = this.offset;
            this.setOffset({
                x: offset.x - move.x,
                y: offset.y - move.y,
            });
        }
        setPointerInteractingElement(element) {
            this._pointerInteractingElement = element;
        }
        setFocusedComponent(component) {
            if (this._focusedComponent) {
                this._focusedComponent.toggleFocused(false);
            }
            this._focusedComponent = component;
            if (this._focusedComponent) {
                this._focusedComponent.toggleFocused(true);
                let currentElement = this._focusedComponent.element;
                while (currentElement.parentElement && currentElement.parentElement.closest('.app-grid')) {
                    currentElement.parentElement.append(currentElement);
                    currentElement = currentElement.parentElement;
                }
            }
        }
        setActiveTool(tool) {
            this.data.set('active-tool', tool);
        }
        onMouseDown(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            // fix for mouse up outside window
            if (this._pointerInteractingElement) {
                this._pointerInteractingElement.gridAppInstance.toggleMoving(false);
                this._pointerInteractingElement = null;
            }
            for (const module of this._modules.values()) {
                module.onMouseDown(e);
            }
            if (this.activeTool === 'grab' && this.pointerInteractingElement === null) {
                this.setMoving('grid');
                this.setFocusedComponent(null);
            }
        }
        onMouseMove(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            if (!this.app.mouseDown)
                return;
            for (const module of this._modules.values()) {
                module.onMouseMove(e);
            }
            if (this.isGridMoving) {
                const zoom = this.zoom;
                this.updateOffset({
                    x: (this.app.lastMousePosition.x - e.clientX) / zoom,
                    y: (this.app.lastMousePosition.y - e.clientY) / zoom,
                });
            }
        }
        onMouseUp(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            if (!this.app.mouseDown)
                return;
            for (const module of this._modules.values()) {
                module.onMouseUp(e);
            }
            if (this.isGridMoving) {
                this.stopMoving();
            }
            this.setPointerInteractingElement(null);
        }
        onClick(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            for (const module of this._modules.values()) {
                module.onClick(e);
            }
        }
        onWheelMove(e) {
            const target = e.target;
            if (!target.closest('.app-grid'))
                return;
            this.updateZoom(e.deltaY < 0 ? 1 : -1);
        }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
        onContextMenu(_e) { }
        import(data) {
            this._currentElementId = data.currentElementId;
            this.setZoom(data.zoom);
            this.setOffset(data.offset);
            for (const elementData of data.elements) {
                const component = this.createElement(elementData.type, elementData.label);
                component.import(elementData);
                this.element.append(component.element);
            }
        }
        export() {
            const currentElementId = this._currentElementId;
            const zoom = this.zoom;
            const offset = this.offset;
            const elementsData = this.gridElements.map((component) => component.export());
            const modulesData = {};
            for (const [name, module] of this._modules.entries()) {
                modulesData[name] = module.export();
            }
            return {
                currentElementId: currentElementId,
                zoom: zoom,
                offset: offset,
                elements: elementsData,
                modules: modulesData,
            };
        }
    }

    class GridAppGridElement {
        constructor(grid, config) {
            this._grid = grid;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._data = new ElementData$3(this._element);
            this._data.set('type', config.type);
            this._data.set('label', config.label);
            this.setPosition({ x: 0, y: 0 });
            this.setMinSize({ w: 0, h: 0 });
            this.setSize({ w: 0, h: 0 });
            this.setBackgroundColor(config.defaultBackgroundColor);
            this.setTextColor(config.defaultTextColor);
        }
        get element() {
            return this._element;
        }
        get parentElement() {
            const parentElement = this._element.parentElement;
            if (!parentElement) {
                throw new Error('Element has no parent element.');
            }
            return parentElement;
        }
        get parent() {
            if (this.parentElement.gridAppInstance instanceof GridAppGrid) {
                return this.parentElement.gridAppInstance;
            }
            return this.parentElement.gridAppInstance.component;
        }
        get data() {
            return this._data;
        }
        get type() {
            const type = this._data.get('type');
            if (!type) {
                throw new Error('Element type is not set.');
            }
            return type;
        }
        get label() {
            const label = this._data.get('label');
            if (!label) {
                throw new Error('Element label is not set.');
            }
            return label;
        }
        get id() {
            const id = this._data.get('id');
            if (!id) {
                throw new Error('Element id is not set.');
            }
            return Number(id);
        }
        get grid() {
            return this._grid;
        }
        get position() {
            return {
                x: Number(this._element.style.getPropertyValue('--gridapp-element-x')),
                y: Number(this._element.style.getPropertyValue('--gridapp-element-y')),
            };
        }
        get minSize() {
            return {
                w: Number(this._element.style.getPropertyValue('--gridapp-element-min-w')),
                h: Number(this._element.style.getPropertyValue('--gridapp-element-min-h')),
            };
        }
        get size() {
            return {
                w: Number(this._element.style.getPropertyValue('--gridapp-element-w')),
                h: Number(this._element.style.getPropertyValue('--gridapp-element-h')),
            };
        }
        get isMoving() {
            return this._data.has('moving');
        }
        get backgroundColor() {
            const bgColor = this._element.style.getPropertyValue('--gridapp-element-bg-color');
            return bgColor.split(',').map(Number);
        }
        get textColor() {
            const textColor = this._element.style.getPropertyValue('--gridapp-element-text-color');
            return textColor.split(',').map(Number);
        }
        toggleMoving(value) {
            this._data.toggle('moving', value);
        }
        setMinSize(size) {
            this._element.style.setProperty('--gridapp-element-min-w', size.w.toString());
            this._element.style.setProperty('--gridapp-element-min-h', size.h.toString());
        }
        setSize(size) {
            this._element.style.setProperty('--gridapp-element-w', size.w.toString());
            this._element.style.setProperty('--gridapp-element-h', size.h.toString());
        }
        setId(value) {
            this._data.set('id', value.toString());
        }
        setPosition(position) {
            this._element.style.setProperty('--gridapp-element-x', position.x.toString());
            this._element.style.setProperty('--gridapp-element-y', position.y.toString());
        }
        setBackgroundColor(color) {
            this._element.style.setProperty('--gridapp-element-bg-color', color.join(', '));
        }
        setTextColor(color) {
            this._element.style.setProperty('--gridapp-element-text-color', color.join(', '));
        }
    }

    var CONNECTOR_TYPES$3;
    (function (CONNECTOR_TYPES) {
        CONNECTOR_TYPES["INPUT"] = "input";
        CONNECTOR_TYPES["OUTPUT"] = "output";
    })(CONNECTOR_TYPES$3 || (CONNECTOR_TYPES$3 = {}));
    var RESIZE_TYPES$3;
    (function (RESIZE_TYPES) {
        RESIZE_TYPES["LEFT"] = "left";
        RESIZE_TYPES["RIGHT"] = "right";
        RESIZE_TYPES["TOP"] = "top";
        RESIZE_TYPES["BOTTOM"] = "bottom";
    })(RESIZE_TYPES$3 || (RESIZE_TYPES$3 = {}));

    class GridAppComponentContainer {
        constructor(grid, _config) {
            this._grid = grid;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._element.classList.add(`app-component-container`);
        }
        get element() {
            return this._element;
        }
        get grid() {
            return this._grid;
        }
        get component() {
            const componentElement = this._element.closest('.app-element[data-type="component"]');
            if (!componentElement) {
                throw new Error('No grid component found for connector.');
            }
            return componentElement.gridAppInstance;
        }
    }

    class GridAppComponent extends GridAppGridElement {
        constructor(grid, config) {
            super(grid, config);
            this.element.classList.add('app-element');
            this.setMinSize(config.minSize);
            this.setSize(config.size);
            if (config.resize.length > 0) {
                const resizeElements = this._generateResizeElements(config.resize);
                this.element.append(...resizeElements);
            }
            if (config.container) {
                const container = new GridAppComponentContainer(this.grid, {});
                this.element.append(container.element);
            }
        }
        get isResizing() {
            return this.data.has('resizing');
        }
        get isFocused() {
            return this.data.has('focused');
        }
        get resizingType() {
            const resizingType = this.data.get('resizing');
            if (!resizingType) {
                throw new Error('Resizing type is not set.');
            }
            return resizingType;
        }
        get containerElement() {
            return this.element.querySelector('.app-component-container');
        }
        get container() {
            const containerElement = this.containerElement;
            if (!containerElement) {
                return null;
            }
            return containerElement.gridAppInstance;
        }
        _generateResizeElements(resizeConfig) {
            const resizeElements = [];
            for (const resizeType of resizeConfig) {
                const resizeElement = document.createElement('div');
                resizeElement.classList.add('app-component-resize');
                resizeElement.dataset['resizeType'] = resizeType;
                resizeElements.push(resizeElement);
            }
            return resizeElements;
        }
        _checkPositionInContainerBounds(position) {
            const parent = this.parent;
            console.log(parent);
            if (!(parent instanceof GridAppComponent)) {
                return true;
            }
            const container = parent.container;
            console.log(container);
            if (!container) {
                return true;
            }
            const componentSize = this.size;
            const containerRect = container.element.getBoundingClientRect();
            console.log('Container Rect:', containerRect);
            console.log('Position to check:', position);
            return (position.x >= 0 &&
                position.x + componentSize.w <= containerRect.width &&
                position.y >= 0 &&
                position.y + componentSize.h <= containerRect.height);
        }
        toggleFocused(value) {
            this.data.toggle('focused', value);
        }
        setResizing(value) {
            this.data.set('resizing', value);
        }
        stopResizing() {
            this.data.remove('resizing');
        }
        moveConnectionElements(delta) {
            const id = this.id;
            const startConnectionElements = this.grid.element.querySelectorAll(`[data-type="connection"][data-start-anchor-id="${id}"]`);
            for (const connectionElement of startConnectionElements) {
                const gridAppConnection = connectionElement.gridAppInstance;
                const connectionStartPosition = gridAppConnection.position;
                const connectionEndPosition = gridAppConnection.endPosition;
                gridAppConnection.setPosition({
                    x: connectionStartPosition.x - delta.x,
                    y: connectionStartPosition.y - delta.y,
                });
                gridAppConnection.generateConnectionPath(connectionEndPosition);
            }
            const endConnectionElements = this.grid.element.querySelectorAll(`[data-type="connection"][data-end-anchor-id="${id}"]`);
            for (const connectionElement of endConnectionElements) {
                const gridAppConnection = connectionElement.gridAppInstance;
                const connectionEndPosition = gridAppConnection.endPosition;
                gridAppConnection.generateConnectionPath({
                    x: connectionEndPosition.x - delta.x,
                    y: connectionEndPosition.y - delta.y,
                });
            }
        }
        move(e) {
            const zoom = this.grid.zoom;
            const position = this.position;
            const delta = {
                x: (this.grid.app.lastMousePosition.x - e.clientX) / zoom,
                y: (this.grid.app.lastMousePosition.y - e.clientY) / zoom,
            };
            const newPosition = {
                x: position.x - delta.x,
                y: position.y - delta.y,
            };
            if (this._checkPositionInContainerBounds(newPosition)) {
                this.setPosition(newPosition);
                this.moveConnectionElements(delta);
            }
        }
        resize(e) {
            const zoom = this.grid.zoom;
            const position = this.position;
            const resizingType = this.resizingType;
            const size = this.size;
            const minSize = this.minSize;
            const delta = {
                x: (this.grid.app.lastMousePosition.x - e.clientX) / zoom,
                y: (this.grid.app.lastMousePosition.y - e.clientY) / zoom,
            };
            switch (resizingType) {
                case RESIZE_TYPES$3.LEFT:
                    if (size.w + delta.x < minSize.w) {
                        delta.x = minSize.w - size.w;
                    }
                    this.setSize({ w: size.w + delta.x, h: size.h });
                    this.setPosition({ x: position.x - delta.x, y: position.y });
                    break;
                case RESIZE_TYPES$3.RIGHT:
                    this.setSize({ w: size.w - delta.x, h: size.h });
                    break;
                case RESIZE_TYPES$3.TOP:
                    if (size.h + delta.y < minSize.h) {
                        delta.y = minSize.h - size.h;
                    }
                    this.setSize({ w: size.w, h: size.h + delta.y });
                    this.setPosition({ x: position.x, y: position.y - delta.y });
                    break;
                case RESIZE_TYPES$3.BOTTOM:
                    this.setSize({ w: size.w, h: size.h - delta.y });
                    break;
                default:
                    throw new Error(`Invalid resize type: ${resizingType}`);
            }
            this.moveConnectionElements(delta);
        }
        onMouseDown(e) {
            const target = e.target;
            switch (this.grid.activeTool) {
                case 'grab': {
                    this.grid.setPointerInteractingElement(this.element);
                    this.toggleMoving(true);
                    this.grid.setMoving('element');
                    break;
                }
                case 'resize': {
                    if (target.classList.contains('app-component-resize')) {
                        const resizeType = target.dataset['resizeType'];
                        if (!resizeType) {
                            throw new Error('Resize type is not set.');
                        }
                        this.grid.setPointerInteractingElement(this.element);
                        this.setResizing(resizeType);
                    }
                    break;
                }
            }
        }
        onMouseMove(e) {
            if (this.isMoving) {
                this.move(e);
            }
            else if (this.isResizing) {
                this.resize(e);
            }
        }
        onMouseUp(e) {
            const target = e.target;
            const targetComponentContainerElement = target.closest('.app-element[data-type="component"] > .app-component-container');
            if (targetComponentContainerElement) {
                const componentElement = targetComponentContainerElement.closest('.app-element[data-type="component"]');
                if (!componentElement) {
                    throw new Error('Component element not found.');
                }
                if (this.parentElement !== targetComponentContainerElement) {
                    const component = componentElement.gridAppInstance;
                    if (confirm(`Place ${this.type} component inside this ${component.type} component container?`)) {
                        targetComponentContainerElement.append(this.element);
                        this.setPosition({ x: 0, y: 0 });
                    }
                }
            }
            this.toggleMoving(false);
            this.grid.stopMoving();
            this.stopResizing();
        }
        onClick(_e) { }
        onWheelMove(_e) { }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
    }

    class GridAppGroupComponent extends GridAppComponent {
        constructor(grid) {
            super(grid, {
                type: 'component',
                label: 'group',
                defaultBackgroundColor: [40, 46, 48],
                defaultTextColor: [0, 0, 0],
                size: { w: 200, h: 200 },
                minSize: { w: 100, h: 100 },
                resize: [RESIZE_TYPES$3.LEFT, RESIZE_TYPES$3.RIGHT, RESIZE_TYPES$3.TOP, RESIZE_TYPES$3.BOTTOM],
                container: true,
            });
        }
        copy() {
            const newComponent = this.grid.createElement(this.type, this.label);
            newComponent.setPosition(this.position);
            newComponent.setBackgroundColor(this.backgroundColor);
            newComponent.setTextColor(this.textColor);
            return newComponent;
        }
        import(data) {
            this.setId(data.id);
            this.setPosition(data.position);
            this.setSize(data.size);
            this.setBackgroundColor(data.backgroundColor);
            this.setTextColor(data.textColor);
        }
        export() {
            const id = this.id;
            const type = this.type;
            const label = this.label;
            const position = this.position;
            const size = this.size;
            const backgroundColor = this.backgroundColor;
            const textColor = this.textColor;
            return {
                id: id,
                type: type,
                label: label,
                position: { x: position.x, y: position.y },
                size: { w: size.w, h: size.h },
                backgroundColor: backgroundColor,
                textColor: textColor,
            };
        }
    }

    let ElementData$2 = class ElementData {
        constructor(element) {
            this._element = element;
        }
        has(key) {
            return this._element.hasAttribute(`data-${key}`);
        }
        get(key) {
            return this._element.getAttribute(`data-${key}`);
        }
        set(key, value = '') {
            this._element.setAttribute(`data-${key}`, value);
        }
        remove(key) {
            this._element.removeAttribute(`data-${key}`);
        }
        toggle(key, value) {
            if (value) {
                this.set(key);
            }
            else {
                this.remove(key);
            }
        }
    };

    let GridAppModule$2 = class GridAppModule {
        constructor(app, config) {
            this._app = app;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._data = new ElementData$2(this._element);
            this.element.classList.add('app-module');
            this.element.dataset['label'] = config.label;
        }
        get app() {
            return this._app;
        }
        get element() {
            return this._element;
        }
        get data() {
            return this._data;
        }
        get label() {
            const label = this._data.get('label');
            if (!label) {
                throw new Error('Module label is not set.');
            }
            return label;
        }
    };

    var CONNECTOR_TYPES$2;
    (function (CONNECTOR_TYPES) {
        CONNECTOR_TYPES["INPUT"] = "input";
        CONNECTOR_TYPES["OUTPUT"] = "output";
    })(CONNECTOR_TYPES$2 || (CONNECTOR_TYPES$2 = {}));
    var RESIZE_TYPES$2;
    (function (RESIZE_TYPES) {
        RESIZE_TYPES["LEFT"] = "left";
        RESIZE_TYPES["RIGHT"] = "right";
        RESIZE_TYPES["TOP"] = "top";
        RESIZE_TYPES["BOTTOM"] = "bottom";
    })(RESIZE_TYPES$2 || (RESIZE_TYPES$2 = {}));

    class GridAppToolBox extends GridAppModule$2 {
        constructor(app, config) {
            super(app, config);
            this.element.style.setProperty('--gridapp-toolbox-bg-color', config.backgroundColor.join(', '));
            const listElement = document.createElement('ul');
            listElement.classList.add('tools');
            this.element.append(listElement);
            for (const toolsConfig of config.tools) {
                for (const toolConfig of toolsConfig) {
                    const toolElement = this._createTool(toolConfig);
                    const toolItemElement = document.createElement('li');
                    toolItemElement.classList.add('tool');
                    toolItemElement.append(toolElement);
                    listElement.append(toolItemElement);
                }
            }
        }
        _createTool(toolConfig) {
            const toolElement = document.createElement('button');
            toolElement.type = 'button';
            toolElement.setAttribute('data-tool-type', toolConfig.type);
            toolElement.innerText = toolConfig.label;
            return toolElement;
        }
        onMouseDown(_e) { }
        onMouseMove(_e) { }
        onMouseUp(_e) { }
        onClick(e) {
            const target = e.target;
            if (!target.closest('.app-module[data-label="toolbox"]'))
                return;
            const toolElement = target.closest('li.tool > button');
            if (!toolElement)
                return;
            const toolType = toolElement.getAttribute('data-tool-type');
            if (!toolType) {
                throw new Error('Tool type is not defined.');
            }
            this.app.grid.setActiveTool(toolType);
        }
        onWheelMove(_e) { }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
        onContextMenu(_e) { }
        import(_data) { }
        export() {
            return {};
        }
    }

    let ElementData$1 = class ElementData {
        constructor(element) {
            this._element = element;
        }
        has(key) {
            return this._element.hasAttribute(`data-${key}`);
        }
        get(key) {
            return this._element.getAttribute(`data-${key}`);
        }
        set(key, value = '') {
            this._element.setAttribute(`data-${key}`, value);
        }
        remove(key) {
            this._element.removeAttribute(`data-${key}`);
        }
        toggle(key, value) {
            if (value) {
                this.set(key);
            }
            else {
                this.remove(key);
            }
        }
    };

    let GridAppModule$1 = class GridAppModule {
        constructor(app, config) {
            this._app = app;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._data = new ElementData$1(this._element);
            this.element.classList.add('app-module');
            this.element.dataset['label'] = config.label;
        }
        get app() {
            return this._app;
        }
        get element() {
            return this._element;
        }
        get data() {
            return this._data;
        }
        get label() {
            const label = this._data.get('label');
            if (!label) {
                throw new Error('Module label is not set.');
            }
            return label;
        }
    };

    var CONNECTOR_TYPES$1;
    (function (CONNECTOR_TYPES) {
        CONNECTOR_TYPES["INPUT"] = "input";
        CONNECTOR_TYPES["OUTPUT"] = "output";
    })(CONNECTOR_TYPES$1 || (CONNECTOR_TYPES$1 = {}));
    var RESIZE_TYPES$1;
    (function (RESIZE_TYPES) {
        RESIZE_TYPES["LEFT"] = "left";
        RESIZE_TYPES["RIGHT"] = "right";
        RESIZE_TYPES["TOP"] = "top";
        RESIZE_TYPES["BOTTOM"] = "bottom";
    })(RESIZE_TYPES$1 || (RESIZE_TYPES$1 = {}));

    class GridAppPanel extends GridAppModule$1 {
        constructor(app, config) {
            super(app, config);
            this._panelElementTypes = config.panelElementTypes;
            this.element.classList.add('open');
            this.element.style.setProperty('--gridapp-panel-bg-color', config.backgroundColor.join(', '));
            this._createToggleButtonElement();
            this._createPanelElements();
        }
        _createToggleButtonElement() {
            const toggleButton = document.createElement('button');
            toggleButton.classList.add('app-panel-toggle');
            toggleButton.innerText = '<';
            toggleButton.addEventListener('click', () => {
                this.element.classList.toggle('open');
                if (this.element.classList.contains('open')) {
                    toggleButton.innerText = '<';
                }
                else {
                    toggleButton.innerText = '>';
                }
            });
            this.element.append(toggleButton);
        }
        _createPanelElements() {
            const constructorsData = this.app.grid.gridElementConstructors.filter((constructorData) => this._panelElementTypes.includes(constructorData.type));
            for (const constuctorData of constructorsData) {
                const component = this.app.grid.createElement(constuctorData.type, constuctorData.label);
                component.element.setAttribute('panel-component', '');
                this.element.append(component.element);
            }
        }
        onMouseDown(e) {
            const target = e.target;
            if (!target.closest('.app-module[data-label="panel"]'))
                return;
            const componentElement = target.closest('.app-element[data-type="component"]');
            if (componentElement) {
                if (this.app.grid.activeTool !== 'grab') {
                    this.app.grid.setActiveTool('grab');
                }
                const zoom = this.app.grid.zoom;
                const offset = this.app.grid.offset;
                const newComponent = componentElement.gridAppInstance.copy();
                const size = newComponent.size;
                newComponent.setPosition({
                    x: (e.clientX - this.app.grid.initialOffset.x) / zoom + this.app.grid.initialOffset.x - offset.x - size.w / 2,
                    y: (e.clientY - this.app.grid.initialOffset.y) / zoom + this.app.grid.initialOffset.y - offset.y - size.h / 2,
                });
                this.app.grid.append(newComponent);
                newComponent.onMouseDown(e);
                this.app.grid.setFocusedComponent(newComponent);
                this.app.grid.setMoving('element');
            }
        }
        onMouseMove(_e) { }
        onMouseUp(_e) { }
        onClick(_e) { }
        onWheelMove(_e) { }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
        onContextMenu(_e) { }
        import(_data) { }
        export() {
            return {};
        }
    }

    class ElementData {
        constructor(element) {
            this._element = element;
        }
        has(key) {
            return this._element.hasAttribute(`data-${key}`);
        }
        get(key) {
            return this._element.getAttribute(`data-${key}`);
        }
        set(key, value = '') {
            this._element.setAttribute(`data-${key}`, value);
        }
        remove(key) {
            this._element.removeAttribute(`data-${key}`);
        }
        toggle(key, value) {
            if (value) {
                this.set(key);
            }
            else {
                this.remove(key);
            }
        }
    }

    class GridAppModule {
        constructor(app, config) {
            this._app = app;
            this._element = document.createElement('div');
            this._element.gridAppInstance = this;
            this._data = new ElementData(this._element);
            this.element.classList.add('app-module');
            this.element.dataset['label'] = config.label;
        }
        get app() {
            return this._app;
        }
        get element() {
            return this._element;
        }
        get data() {
            return this._data;
        }
        get label() {
            const label = this._data.get('label');
            if (!label) {
                throw new Error('Module label is not set.');
            }
            return label;
        }
    }

    var CONNECTOR_TYPES;
    (function (CONNECTOR_TYPES) {
        CONNECTOR_TYPES["INPUT"] = "input";
        CONNECTOR_TYPES["OUTPUT"] = "output";
    })(CONNECTOR_TYPES || (CONNECTOR_TYPES = {}));
    var RESIZE_TYPES;
    (function (RESIZE_TYPES) {
        RESIZE_TYPES["LEFT"] = "left";
        RESIZE_TYPES["RIGHT"] = "right";
        RESIZE_TYPES["TOP"] = "top";
        RESIZE_TYPES["BOTTOM"] = "bottom";
    })(RESIZE_TYPES || (RESIZE_TYPES = {}));

    class GridAppMiniMap extends GridAppModule {
        constructor(app, config) {
            super(app, config);
            this.element.style.setProperty('--gridapp-minimap-bg-color', config.backgroundColor.join(', '));
        }
        onMouseDown(_e) { }
        onMouseMove(_e) { }
        onMouseUp(_e) { }
        onClick(_e) { }
        onWheelMove(_e) { }
        onKeyDown(_e) { }
        onKeyUp(_e) { }
        onContextMenu(_e) { }
        import(_data) { }
        export() {
            return {};
        }
    }

    const gridAppElement = document.getElementById('gridApp');
    const componentsGridModuleConfig = {
        label: 'components',
        collision: {
            group: ['group'],
        },
        componentConnectors: [
            {
                type: 'default',
                constructor: GridAppComponentConnector$1,
            },
        ],
    };
    const connectionsGridModuleConfig = {
        label: 'connections',
    };
    const toolboxModuleConfig = {
        label: 'toolbox',
        backgroundColor: [240, 240, 240],
        tools: [
            [
                {
                    type: 'grab',
                    label: '🖐',
                },
            ],
            [
                {
                    type: 'resize',
                    label: '↔',
                },
            ],
            [
                {
                    type: 'connector',
                    label: '─',
                },
            ],
        ],
    };
    const panelModuleConfig = {
        label: 'panel',
        panelElementTypes: ['component'],
        backgroundColor: [255, 255, 255],
    };
    const miniMapModuleConfig = {
        label: 'minimap',
        backgroundColor: [240, 240, 240],
    };
    const gridAppConfig = {
        grid: {
            size: 5,
            zoom: {
                default: 5,
                min: 1,
                max: 50,
                step: 1,
            },
            modules: {
                components: {
                    constructor: GridAppGridComponents,
                    config: componentsGridModuleConfig,
                },
                connections: {
                    constructor: GridAppGridConnections,
                    config: connectionsGridModuleConfig,
                },
            },
            elements: [
                {
                    type: 'component',
                    label: 'block',
                    constructor: GridAppBlockComponent,
                },
                {
                    type: 'component',
                    label: 'group',
                    constructor: GridAppGroupComponent,
                },
                {
                    type: 'connection',
                    label: 'line',
                    constructor: GridAppLineConnection,
                },
            ],
        },
        modules: {
            toolbox: {
                constructor: GridAppToolBox,
                config: toolboxModuleConfig,
            },
            panel: {
                constructor: GridAppPanel,
                config: panelModuleConfig,
            },
            minimap: {
                constructor: GridAppMiniMap,
                config: miniMapModuleConfig,
            },
        },
    };
    var index = new GridApp(gridAppElement, gridAppConfig);

    return index;

})();
//# sourceMappingURL=app.js.map
