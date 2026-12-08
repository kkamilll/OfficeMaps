import { ASSET_DEFINITIONS, CABLE_TYPES, DEVICE_STATUSES } from '../data/assets';
import type {
  AlignDirection,
  Cable,
  CableRoutingMode,
  CableTypeId,
  ContextMenuPayload,
  ElementProps,
  MapElement,
  MapToolId,
  ViewState
} from '../types/map';

interface Point {
  x: number;
  y: number;
}

interface SmartGuide {
  type: 'v' | 'h';
  pos: number;
  from: number;
  to: number;
}

interface PulseEffect {
  x: number;
  y: number;
  color: string;
  startTime: number;
  duration: number;
}

interface CameraAnim {
  startTime: number;
  duration: number;
  fromPanX: number;
  fromPanY: number;
  fromScale: number;
  toPanX: number;
  toPanY: number;
  toScale: number;
}

interface ResizeInitialRect {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  startX: number;
  startY: number;
}

interface CustomGeom {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export class OfficeCanvas {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public container: HTMLElement;

  public pixelsPerMeter = 40;
  public scale = 1;
  public minScale = 0.2;
  public maxScale = 4.0;
  public panX = 80;
  public panY = 60;
  public isPanning = false;
  private startPanX = 0;
  private startPanY = 0;

  private cameraAnim: CameraAnim | null = null;
  private pulseEffects: PulseEffect[] = [];
  private animFrameId: number | null = null;

  public gridSize = 20;
  public snapToGrid = true;
  public smartGuidesEnabled = true;
  public showGrid = true;
  public showLabels = true;
  public showCables = true;
  public showDimensions = true;
  public showZones = true;
  public showMinimap = true;
  /** Tryb tylko do odczytu (rola viewer): zaznaczanie i przesuwanie widoku, bez edycji. */
  public readOnly = false;
  public cableRouting: CableRoutingMode = 'orthogonal';

  public elements: MapElement[] = [];
  public cables: Cable[] = [];
  public selectedIds = new Set<string>();
  public selectedCableId: string | null = null;
  public hoveredId: string | null = null;
  public hoveredCableId: string | null = null;

  public currentTool: MapToolId = 'select';
  public cableStartElementId: string | null = null;
  public cableType: CableTypeId = 'lan';

  public isDrawingWall = false;
  private wallDrawStart: Point | null = null;
  private wallDrawCurrent: Point | null = null;

  public isDrawingRoom = false;
  private roomDrawStart: Point | null = null;
  private roomDrawCurrent: Point | null = null;

  private renderPending = false;
  private static clipboard: { elements: MapElement[]; cables: Cable[] } | null = null;

  public mouseWorld: Point = { x: 0, y: 0 };
  public mouseScreen: Point = { x: 0, y: 0 };
  private isMouseInside = false;

  public isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private draggedElementPositions = new Map<string, Point>();
  private activeGuides: SmartGuide[] = [];

  public isRotating = false;
  private rotateCenter: Point = { x: 0, y: 0 };
  private rotateStartAngle = 0;
  private initialRotation = 0;

  public isResizing = false;
  private resizeHandle: string | null = null;
  private resizeInitialRect: ResizeInitialRect | null = null;

  public isBoxSelecting = false;
  private boxSelectStart: Point = { x: 0, y: 0 };
  private boxSelectCurrent: Point = { x: 0, y: 0 };

  private minimapRect: { x: number; y: number; w: number; h: number } | null = null;
  private minimapBounds: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  private isMinimapDragging = false;

  private lastPinchDist: number | null = null;
  private lastPinchMid: Point | null = null;
  private longPressTimer: number | null = null;
  private touchStartPos: Point | null = null;

  private iconCache = new Map<string, HTMLImageElement>();
  private iconObjectUrls: string[] = [];

  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private maxHistory = 50;

  private isSpacePressed = false;
  private preActionState: string | null = null;
  private hasActionMoved = false;
  private rightClickStart: { x: number; y: number; worldX: number; worldY: number } | null = null;
  private abortController = new AbortController();
  private resizeObserver: ResizeObserver | null = null;

  public onSelectionChange: (() => void) | null = null;
  public onElementsChange: (() => void) | null = null;
  public onHoverChange: ((el: MapElement | null, cable: Cable | null, screenPos: Point | null) => void) | null = null;
  public onViewChange: ((view: ViewState) => void) | null = null;
  public onToolChange: ((tool: MapToolId) => void) | null = null;
  public onContextMenu: ((payload: ContextMenuPayload) => void) | null = null;
  public onDoubleClickElement: ((el: MapElement) => void) | null = null;

  constructor(canvasElement: HTMLCanvasElement, containerElement: HTMLElement) {
    this.canvas = canvasElement;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.container = containerElement;
    this.init();
  }

  private init() {
    this.resizeCanvas();
    this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
    this.resizeObserver.observe(this.container);
    this.attachEventListeners();
    this.preloadIcons();
    this.render();
  }

  public destroy() {
    this.abortController.abort();
    this.resizeObserver?.disconnect();
    if (this.animFrameId !== null) cancelAnimationFrame(this.animFrameId);
    if (this.longPressTimer !== null) window.clearTimeout(this.longPressTimer);
    this.iconObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    this.iconObjectUrls = [];
  }

  public resizeCanvas() {
    const rect = this.container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;
    this.ctx.resetTransform?.();
    this.render();
  }

  private preloadIcons() {
    Object.keys(ASSET_DEFINITIONS).forEach((type) => {
      const def = ASSET_DEFINITIONS[type];
      if (def.svg) {
        const img = new Image();
        const svgBlob = new Blob([def.svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        this.iconObjectUrls.push(url);
        img.src = url;
        img.onload = () => {
          this.iconCache.set(type, img);
          this.render();
        };
      }
    });
  }

  public isArchitectural(type: string): boolean {
    return (
      type === 'wall' ||
      type === 'wall_straight' ||
      type === 'glass_wall' ||
      type === 'window_elem' ||
      type === 'door' ||
      type === 'door_double'
    );
  }

  private getLayerPriority(el: MapElement): number {
    if (el.type === 'zone') return 0;
    if (this.isArchitectural(el.type)) return 1;
    if (!ASSET_DEFINITIONS[el.type]?.isITAsset) return 2;
    return 3;
  }

  public pxToMeters(px: number): string {
    return (px / this.pixelsPerMeter).toFixed(1);
  }

  public screenToWorld(screenX: number, screenY: number): Point {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (screenX - rect.left - this.panX) / this.scale,
      y: (screenY - rect.top - this.panY) / this.scale
    };
  }

  public snap(val: number): number {
    if (!this.snapToGrid) return Math.round(val);
    return Math.round(val / this.gridSize) * this.gridSize;
  }

  public setTool(tool: MapToolId) {
    this.currentTool = tool;
    this.cableStartElementId = null;
    this.isDrawingWall = false;
    this.wallDrawStart = null;
    this.wallDrawCurrent = null;
    this.isDrawingRoom = false;
    this.roomDrawStart = null;
    this.roomDrawCurrent = null;
    this.updateCursor();
    this.onToolChange?.(tool);
    this.render();
  }

  public scheduleRender() {
    if (this.renderPending) return;
    this.renderPending = true;
    requestAnimationFrame(() => {
      this.renderPending = false;
      this.render();
    });
  }

  public copySelected() {
    const selected = this.getSelectedElements();
    if (selected.length === 0) return;
    const idSet = new Set(selected.map((e) => e.id));
    const internalCables = this.cables.filter((c) => idSet.has(c.fromId) && idSet.has(c.toId));
    OfficeCanvas.clipboard = {
      elements: JSON.parse(JSON.stringify(selected)),
      cables: JSON.parse(JSON.stringify(internalCables))
    };
  }

  public pasteClipboard() {
    const clip = OfficeCanvas.clipboard;
    if (!clip || clip.elements.length === 0) return;
    this.saveState();
    const idMap = new Map<string, string>();
    const newIds: string[] = [];
    const offset = this.gridSize;

    clip.elements.forEach((el) => {
      const newId = 'asset_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
      idMap.set(el.id, newId);
      const clone: MapElement = JSON.parse(JSON.stringify(el));
      clone.id = newId;
      clone.locked = false;
      clone.x += offset;
      clone.y += offset;
      this.elements.push(clone);
      newIds.push(newId);
    });

    clip.cables.forEach((c) => {
      const fromId = idMap.get(c.fromId);
      const toId = idMap.get(c.toId);
      if (fromId && toId) {
        this.cables.push({
          ...JSON.parse(JSON.stringify(c)),
          id: 'cable_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 5),
          fromId,
          toId
        });
      }
    });

    this.selectedIds.clear();
    this.selectedCableId = null;
    newIds.forEach((id) => this.selectedIds.add(id));
    this.onSelectionChange?.();
    this.render();
  }

  public alignSelected(direction: AlignDirection) {
    const items = this.getSelectedElements().filter((e) => !e.locked);
    if (items.length < 2) return;
    this.saveState();

    const minX = Math.min(...items.map((e) => e.x));
    const maxX = Math.max(...items.map((e) => e.x + e.width));
    const minY = Math.min(...items.map((e) => e.y));
    const maxY = Math.max(...items.map((e) => e.y + e.height));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    items.forEach((el) => {
      if (direction === 'left') el.x = minX;
      else if (direction === 'right') el.x = maxX - el.width;
      else if (direction === 'center') el.x = Math.round(midX - el.width / 2);
      else if (direction === 'top') el.y = minY;
      else if (direction === 'bottom') el.y = maxY - el.height;
      else if (direction === 'middle') el.y = Math.round(midY - el.height / 2);
    });
    this.render();
  }

  public distributeSelected(axis: 'h' | 'v') {
    const items = this.getSelectedElements().filter((e) => !e.locked);
    if (items.length < 3) return;
    this.saveState();

    if (axis === 'h') {
      items.sort((a, b) => a.x - b.x);
      const first = items[0];
      const last = items[items.length - 1];
      const totalSpan = last.x + last.width - first.x;
      const totalWidths = items.reduce((sum, e) => sum + e.width, 0);
      const gap = (totalSpan - totalWidths) / (items.length - 1);
      let cursor = first.x;
      items.forEach((el) => {
        el.x = Math.round(cursor);
        cursor += el.width + gap;
      });
    } else {
      items.sort((a, b) => a.y - b.y);
      const first = items[0];
      const last = items[items.length - 1];
      const totalSpan = last.y + last.height - first.y;
      const totalHeights = items.reduce((sum, e) => sum + e.height, 0);
      const gap = (totalSpan - totalHeights) / (items.length - 1);
      let cursor = first.y;
      items.forEach((el) => {
        el.y = Math.round(cursor);
        cursor += el.height + gap;
      });
    }
    this.render();
  }

  public saveState() {
    const state = JSON.stringify({ elements: this.elements, cables: this.cables });
    this.undoStack.push(state);
    if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
    this.redoStack = [];
    this.onElementsChange?.();
  }

  public undo() {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(JSON.stringify({ elements: this.elements, cables: this.cables }));
    const parsed = JSON.parse(prev);
    this.elements = parsed.elements;
    this.cables = parsed.cables;
    this.selectedIds.clear();
    this.selectedCableId = null;
    this.onSelectionChange?.();
    this.onElementsChange?.();
    this.render();
  }

  public redo() {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(JSON.stringify({ elements: this.elements, cables: this.cables }));
    const parsed = JSON.parse(next);
    this.elements = parsed.elements;
    this.cables = parsed.cables;
    this.selectedIds.clear();
    this.selectedCableId = null;
    this.onSelectionChange?.();
    this.onElementsChange?.();
    this.render();
  }

  public addElement(
    type: string,
    worldX: number,
    worldY: number,
    customProps: ElementProps = {},
    customGeom: CustomGeom | null = null
  ): MapElement | null {
    const def = ASSET_DEFINITIONS[type];
    if (!def) return null;

    this.saveState();
    const id = 'asset_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const width = customGeom?.width ?? def.width;
    const height = customGeom?.height ?? def.height;
    const x = customGeom?.x ?? this.snap(worldX - width / 2);
    const y = customGeom?.y ?? this.snap(worldY - height / 2);
    const rotation = customGeom?.rotation ?? 0;

    const element: MapElement = {
      id,
      type,
      x,
      y,
      width,
      height,
      rotation,
      locked: false,
      props: JSON.parse(JSON.stringify(def.defaultProps || {}))
    };

    Object.assign(element.props, customProps);

    if (def.isITAsset && !element.props.serialNumber) {
      const count = this.elements.filter((e) => e.type === type).length + 1;
      element.props.serialNumber = `${type.toUpperCase().substring(0, 3)}-${String(count).padStart(2, '0')}`;
    }

    this.elements.push(element);
    this.selectElement(id, false);
    this.triggerPulse(element.x + element.width / 2, element.y + element.height / 2, '#10b981');
    this.render();
    return element;
  }

  public removeElement(id: string) {
    this.saveState();
    this.elements = this.elements.filter((e) => e.id !== id);
    this.cables = this.cables.filter((c) => c.fromId !== id && c.toId !== id);
    this.selectedIds.delete(id);
    this.onSelectionChange?.();
    this.render();
  }

  public removeSelected() {
    if (this.selectedCableId) {
      this.removeCable(this.selectedCableId);
      return;
    }
    if (this.selectedIds.size === 0) return;
    const removable = Array.from(this.selectedIds).filter((id) => {
      const el = this.elements.find((e) => e.id === id);
      return el && !el.locked;
    });
    if (removable.length === 0) return;

    this.saveState();
    const idsToRemove = new Set(removable);
    this.elements = this.elements.filter((e) => !idsToRemove.has(e.id));
    this.cables = this.cables.filter((c) => !idsToRemove.has(c.fromId) && !idsToRemove.has(c.toId));
    removable.forEach((id) => this.selectedIds.delete(id));
    this.onSelectionChange?.();
    this.render();
  }

  public duplicateSelected() {
    if (this.selectedIds.size === 0) return;
    this.saveState();
    const newIds: string[] = [];
    const offset = this.gridSize;

    this.selectedIds.forEach((id) => {
      const el = this.elements.find((e) => e.id === id);
      if (el) {
        const newId = 'asset_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
        const clone: MapElement = JSON.parse(JSON.stringify(el));
        clone.id = newId;
        clone.locked = false;
        clone.x += offset;
        clone.y += offset;
        if (clone.props?.serialNumber) {
          clone.props.serialNumber = `${clone.props.serialNumber}-COPY`;
        }
        this.elements.push(clone);
        newIds.push(newId);
      }
    });

    this.selectedIds.clear();
    this.selectedCableId = null;
    newIds.forEach((id) => this.selectedIds.add(id));
    this.onSelectionChange?.();
    this.render();
  }

  public toggleLockSelected() {
    if (this.selectedIds.size === 0) return;
    this.saveState();
    const selected = this.getSelectedElements();
    const shouldLock = selected.some((e) => !e.locked);
    selected.forEach((e) => {
      e.locked = shouldLock;
    });
    this.onSelectionChange?.();
    this.render();
  }

  public bringToFront(id: string) {
    const idx = this.elements.findIndex((e) => e.id === id);
    if (idx === -1) return;
    this.saveState();
    const [el] = this.elements.splice(idx, 1);
    this.elements.push(el);
    this.render();
  }

  public sendToBack(id: string) {
    const idx = this.elements.findIndex((e) => e.id === id);
    if (idx === -1) return;
    this.saveState();
    const [el] = this.elements.splice(idx, 1);
    this.elements.unshift(el);
    this.render();
  }

  public selectElement(id: string | null, multi = false) {
    this.selectedCableId = null;
    if (!multi) this.selectedIds.clear();
    if (id) {
      if (multi && this.selectedIds.has(id)) this.selectedIds.delete(id);
      else this.selectedIds.add(id);
    }
    this.onSelectionChange?.();
    this.render();
  }

  public selectCable(cableId: string) {
    this.selectedIds.clear();
    this.selectedCableId = cableId;
    this.onSelectionChange?.();
    this.render();
  }

  public getSelectedElements(): MapElement[] {
    return this.elements.filter((e) => this.selectedIds.has(e.id));
  }

  public getFirstSelected(): MapElement | null {
    const firstId = Array.from(this.selectedIds)[0];
    return this.elements.find((e) => e.id === firstId) || null;
  }

  public getSelectedCable(): Cable | null {
    if (!this.selectedCableId) return null;
    return this.cables.find((c) => c.id === this.selectedCableId) || null;
  }

  public rotateSelected(deg = 45) {
    if (this.selectedIds.size === 0) return;
    const unlocked = this.getSelectedElements().filter((e) => !e.locked);
    if (unlocked.length === 0) return;
    this.saveState();
    unlocked.forEach((el) => {
      el.rotation = (el.rotation + deg) % 360;
      if (el.rotation < 0) el.rotation += 360;
    });
    this.onSelectionChange?.();
    this.render();
  }

  public addCable(fromId: string, toId: string, type: CableTypeId = 'lan', label = '') {
    if (fromId === toId) return;
    const exists = this.cables.some(
      (c) => (c.fromId === fromId && c.toId === toId) || (c.fromId === toId && c.toId === fromId)
    );
    if (exists) return;

    this.saveState();
    const cable: Cable = {
      id: 'cable_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 5),
      fromId,
      toId,
      type,
      color: CABLE_TYPES[type]?.color || '#3b82f6',
      label
    };
    this.cables.push(cable);
    this.selectCable(cable.id);
    this.render();
  }

  public removeCable(cableId: string) {
    this.saveState();
    this.cables = this.cables.filter((c) => c.id !== cableId);
    if (this.selectedCableId === cableId) this.selectedCableId = null;
    this.onSelectionChange?.();
    this.render();
  }

  private getCableWaypoints(from: MapElement, to: MapElement): Point[] {
    const fx = from.x + from.width / 2;
    const fy = from.y + from.height / 2;
    const tx = to.x + to.width / 2;
    const ty = to.y + to.height / 2;

    if (this.cableRouting === 'curved') return [{ x: fx, y: fy }, { x: tx, y: ty }];

    const dx = Math.abs(tx - fx);
    const dy = Math.abs(ty - fy);
    if (dx < 8 || dy < 8) return [{ x: fx, y: fy }, { x: tx, y: ty }];
    if (dx >= dy) {
      const midX = (fx + tx) / 2;
      return [{ x: fx, y: fy }, { x: midX, y: fy }, { x: midX, y: ty }, { x: tx, y: ty }];
    }
    const midY = (fy + ty) / 2;
    return [{ x: fx, y: fy }, { x: fx, y: midY }, { x: tx, y: midY }, { x: tx, y: ty }];
  }

  private distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  public getCableAt(worldX: number, worldY: number): Cable | null {
    if (!this.showCables) return null;
    const threshold = Math.max(6, 8 / this.scale);

    for (let i = this.cables.length - 1; i >= 0; i--) {
      const cable = this.cables[i];
      const from = this.elements.find((e) => e.id === cable.fromId);
      const to = this.elements.find((e) => e.id === cable.toId);
      if (!from || !to) continue;

      if (this.cableRouting === 'curved') {
        const fx = from.x + from.width / 2;
        const fy = from.y + from.height / 2;
        const tx = to.x + to.width / 2;
        const ty = to.y + to.height / 2;
        const midX = (fx + tx) / 2;
        const midY = (fy + ty) / 2 + (midX - fx) * 0.15;
        let prevX = fx;
        let prevY = fy;
        for (let step = 1; step <= 12; step++) {
          const t = step / 12;
          const u = 1 - t;
          const cx = u * u * fx + 2 * u * t * midX + t * t * tx;
          const cy = u * u * fy + 2 * u * t * midY + t * t * ty;
          if (this.distToSegment(worldX, worldY, prevX, prevY, cx, cy) <= threshold) return cable;
          prevX = cx;
          prevY = cy;
        }
      } else {
        const pts = this.getCableWaypoints(from, to);
        for (let j = 0; j < pts.length - 1; j++) {
          if (this.distToSegment(worldX, worldY, pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y) <= threshold) {
            return cable;
          }
        }
      }
    }
    return null;
  }

  public getElementAt(worldX: number, worldY: number, ignoreZones = false): MapElement | null {
    const candidates = this.elements
      .map((el, idx) => ({ el, idx, prio: this.getLayerPriority(el) }))
      .filter((item) => (!ignoreZones || item.el.type !== 'zone') && (this.showZones || item.el.type !== 'zone'))
      .sort((a, b) => b.prio - a.prio || b.idx - a.idx);

    for (const item of candidates) {
      if (this.isPointInsideElement(worldX, worldY, item.el)) return item.el;
    }
    return null;
  }

  private worldToElementLocal(px: number, py: number, el: MapElement): Point {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const angleRad = -(el.rotation || 0) * (Math.PI / 180);
    const dx = px - cx;
    const dy = py - cy;
    return {
      x: dx * Math.cos(angleRad) - dy * Math.sin(angleRad),
      y: dx * Math.sin(angleRad) + dy * Math.cos(angleRad)
    };
  }

  private isPointInsideElement(px: number, py: number, el: MapElement): boolean {
    const local = this.worldToElementLocal(px, py, el);
    const pad = this.isArchitectural(el.type) ? Math.max(4, 6 / this.scale) : 0;
    return (
      local.x >= -el.width / 2 - pad &&
      local.x <= el.width / 2 + pad &&
      local.y >= -el.height / 2 - pad &&
      local.y <= el.height / 2 + pad
    );
  }

  private isCoarsePointer(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  }

  private getRotateHandleAt(worldX: number, worldY: number, el: MapElement): boolean {
    if (!el || el.locked || this.selectedIds.size !== 1) return false;
    const local = this.worldToElementLocal(worldX, worldY, el);
    const handleY = -el.height / 2 - 26 / this.scale;
    const radius = (this.isCoarsePointer() ? 18 : 11) / this.scale;
    return Math.hypot(local.x, local.y - handleY) <= radius;
  }

  private getResizeHandlesForElement(el: MapElement): Array<{ id: string; lx: number; ly: number }> {
    const hw = el.width / 2;
    const hh = el.height / 2;
    if (el.type === 'wall' || el.type === 'wall_straight' || el.type === 'glass_wall' || el.type === 'window_elem') {
      if (el.height > el.width) {
        return [
          { id: 'n', lx: 0, ly: -hh },
          { id: 's', lx: 0, ly: hh }
        ];
      }
      return [
        { id: 'w', lx: -hw, ly: 0 },
        { id: 'e', lx: hw, ly: 0 }
      ];
    }
    return [
      { id: 'nw', lx: -hw, ly: -hh },
      { id: 'n', lx: 0, ly: -hh },
      { id: 'ne', lx: hw, ly: -hh },
      { id: 'e', lx: hw, ly: 0 },
      { id: 'se', lx: hw, ly: hh },
      { id: 's', lx: 0, ly: hh },
      { id: 'sw', lx: -hw, ly: hh },
      { id: 'w', lx: -hw, ly: 0 }
    ];
  }

  private getResizeHandleAt(worldX: number, worldY: number, el: MapElement): string | null {
    const def = ASSET_DEFINITIONS[el.type];
    if (!def?.resizable || el.locked || this.selectedIds.size !== 1) return null;
    const local = this.worldToElementLocal(worldX, worldY, el);
    const hitRadius = (this.isCoarsePointer() ? 16 : 9) / this.scale;
    for (const h of this.getResizeHandlesForElement(el)) {
      if (Math.hypot(local.x - h.lx, local.y - h.ly) <= hitRadius) return h.id;
    }
    return null;
  }

  private computeSmartGuides(movingIds: Set<string>, rawPositions: Map<string, Point>): { dx: number; dy: number } {
    this.activeGuides = [];
    if (!this.smartGuidesEnabled || movingIds.size === 0) return { dx: 0, dy: 0 };

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    movingIds.forEach((id) => {
      const el = this.elements.find((e) => e.id === id);
      const pos = rawPositions.get(id);
      if (!el || !pos) return;
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x + el.width);
      maxY = Math.max(maxY, pos.y + el.height);
    });
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    const threshold = 6 / this.scale;
    let bestSnapX: number | null = null;
    let bestDistX = threshold;
    let bestSnapY: number | null = null;
    let bestDistY = threshold;
    let guideX: SmartGuide | null = null;
    let guideY: SmartGuide | null = null;

    const others = this.elements.filter((e) => !movingIds.has(e.id) && e.type !== 'zone');
    for (const o of others) {
      const oLeft = o.x, oRight = o.x + o.width, oMidX = o.x + o.width / 2;
      const oTop = o.y, oBottom = o.y + o.height, oMidY = o.y + o.height / 2;

      for (const [a, b] of [[minX, oLeft], [minX, oRight], [maxX, oLeft], [maxX, oRight], [midX, oMidX]]) {
        const d = Math.abs(b - a);
        if (d < bestDistX) {
          bestDistX = d;
          bestSnapX = b - a;
          guideX = { type: 'v', pos: b, from: Math.min(minY, oTop) - 20, to: Math.max(maxY, oBottom) + 20 };
        }
      }
      for (const [a, b] of [[minY, oTop], [minY, oBottom], [maxY, oTop], [maxY, oBottom], [midY, oMidY]]) {
        const d = Math.abs(b - a);
        if (d < bestDistY) {
          bestDistY = d;
          bestSnapY = b - a;
          guideY = { type: 'h', pos: b, from: Math.min(minX, oLeft) - 20, to: Math.max(maxX, oRight) + 20 };
        }
      }
    }

    if (guideX) this.activeGuides.push(guideX);
    if (guideY) this.activeGuides.push(guideY);
    return { dx: bestSnapX ?? 0, dy: bestSnapY ?? 0 };
  }

  private isPointInMinimap(screenX: number, screenY: number): boolean {
    if (!this.showMinimap || !this.minimapRect) return false;
    const rect = this.canvas.getBoundingClientRect();
    const lx = screenX - rect.left;
    const ly = screenY - rect.top;
    const m = this.minimapRect;
    return lx >= m.x && lx <= m.x + m.w && ly >= m.y && ly <= m.y + m.h;
  }

  private panToMinimapPoint(screenX: number, screenY: number) {
    if (!this.minimapRect || !this.minimapBounds) return;
    const rect = this.canvas.getBoundingClientRect();
    const lx = screenX - rect.left;
    const ly = screenY - rect.top;
    const m = this.minimapRect;
    const b = this.minimapBounds;

    const worldX = b.minX + ((lx - m.x) / m.w) * (b.maxX - b.minX);
    const worldY = b.minY + ((ly - m.y) / m.h) * (b.maxY - b.minY);
    this.panX = rect.width / 2 - worldX * this.scale;
    this.panY = rect.height / 2 - worldY * this.scale;
    this.notifyViewChange();
    this.render();
  }

  private attachEventListeners() {
    const { signal } = this.abortController;
    this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e), { signal });
    window.addEventListener('mousemove', (e) => this.handleMouseMove(e), { signal });
    window.addEventListener('mouseup', (e) => this.handleMouseUp(e), { signal });
    this.canvas.addEventListener('mouseleave', () => {
      this.isMouseInside = false;
      if (this.hoveredId || this.hoveredCableId) {
        this.hoveredId = null;
        this.hoveredCableId = null;
        this.onHoverChange?.(null, null, null);
        this.render();
      }
    }, { signal });
    this.canvas.addEventListener('dblclick', (e) => this.handleDoubleClick(e), { signal });
    this.canvas.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false, signal });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });

    this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false, signal });
    window.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false, signal });
    window.addEventListener('touchend', (e) => this.handleTouchEnd(e), { signal });

    this.canvas.addEventListener('dragover', (e) => e.preventDefault(), { signal });
    this.canvas.addEventListener('drop', (e) => this.handleDrop(e), { signal });

    window.addEventListener('keydown', (e) => this.handleKeyDown(e), { signal });
    window.addEventListener('keyup', (e) => this.handleKeyUp(e), { signal });
    window.addEventListener('blur', () => { this.isSpacePressed = false; }, { signal });
  }

  private handleDoubleClick(e: MouseEvent) {
    const { x: worldX, y: worldY } = this.screenToWorld(e.clientX, e.clientY);
    const el = this.getElementAt(worldX, worldY);
    if (el) this.onDoubleClickElement?.(el);
    else this.fitToContent(true);
  }

  private handleMouseDown(e: { button: number; clientX: number; clientY: number; shiftKey: boolean }) {
    this.cancelCameraAnim();
    const { x: worldX, y: worldY } = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorld = { x: worldX, y: worldY };
    this.mouseScreen = { x: e.clientX, y: e.clientY };

    if (e.button === 0 && this.isPointInMinimap(e.clientX, e.clientY)) {
      this.isMinimapDragging = true;
      this.panToMinimapPoint(e.clientX, e.clientY);
      return;
    }

    if (e.button === 2) {
      this.rightClickStart = { x: e.clientX, y: e.clientY, worldX, worldY };
      this.isPanning = true;
      this.startPanX = e.clientX - this.panX;
      this.startPanY = e.clientY - this.panY;
      this.canvas.style.cursor = 'grabbing';
      return;
    }

    if (e.button === 1 || (e.button === 0 && (this.isSpacePressed || this.currentTool === 'pan'))) {
      this.isPanning = true;
      this.startPanX = e.clientX - this.panX;
      this.startPanY = e.clientY - this.panY;
      this.canvas.style.cursor = 'grabbing';
      return;
    }

    if (e.button !== 0) return;

    if (this.readOnly) {
      const hit = this.getElementAt(worldX, worldY, true) || this.getElementAt(worldX, worldY, false);
      if (hit) this.selectElement(hit.id, false);
      else this.selectElement(null, false);
      this.isPanning = true;
      this.startPanX = e.clientX - this.panX;
      this.startPanY = e.clientY - this.panY;
      return;
    }

    if (this.currentTool === 'wall') {
      this.isDrawingWall = true;
      const sx = this.snap(worldX);
      const sy = this.snap(worldY);
      this.wallDrawStart = { x: sx, y: sy };
      this.wallDrawCurrent = { x: sx, y: sy };
      this.render();
      return;
    }

    if (this.currentTool === 'room') {
      this.isDrawingRoom = true;
      const sx = this.snap(worldX);
      const sy = this.snap(worldY);
      this.roomDrawStart = { x: sx, y: sy };
      this.roomDrawCurrent = { x: sx, y: sy };
      this.render();
      return;
    }

    if (this.currentTool === 'cable') {
      const target = this.getElementAt(worldX, worldY, true);
      if (target) {
        if (!this.cableStartElementId) {
          this.cableStartElementId = target.id;
          this.selectElement(target.id);
        } else if (this.cableStartElementId !== target.id) {
          this.addCable(this.cableStartElementId, target.id, this.cableType);
          this.cableStartElementId = null;
        }
      } else {
        this.cableStartElementId = null;
      }
      this.render();
      return;
    }

    const singleSelected = this.getFirstSelected();
    if (singleSelected && this.getRotateHandleAt(worldX, worldY, singleSelected)) {
      this.isRotating = true;
      this.rotateCenter = { x: singleSelected.x + singleSelected.width / 2, y: singleSelected.y + singleSelected.height / 2 };
      this.rotateStartAngle = Math.atan2(worldY - this.rotateCenter.y, worldX - this.rotateCenter.x);
      this.initialRotation = singleSelected.rotation || 0;
      this.hasActionMoved = false;
      this.preActionState = JSON.stringify({ elements: this.elements, cables: this.cables });
      return;
    }

    if (singleSelected) {
      const handle = this.getResizeHandleAt(worldX, worldY, singleSelected);
      if (handle) {
        this.isResizing = true;
        this.resizeHandle = handle;
        this.resizeInitialRect = {
          x: singleSelected.x,
          y: singleSelected.y,
          width: singleSelected.width,
          height: singleSelected.height,
          rotation: singleSelected.rotation || 0,
          startX: worldX,
          startY: worldY
        };
        this.hasActionMoved = false;
        this.preActionState = JSON.stringify({ elements: this.elements, cables: this.cables });
        return;
      }
    }

    let clickedElement = this.getElementAt(worldX, worldY, true);
    if (!clickedElement) {
      const clickedCable = this.getCableAt(worldX, worldY);
      if (clickedCable) {
        this.selectCable(clickedCable.id);
        return;
      }
      clickedElement = this.getElementAt(worldX, worldY, false);
    }

    if (clickedElement) {
      if (e.shiftKey) this.selectElement(clickedElement.id, true);
      else if (!this.selectedIds.has(clickedElement.id)) this.selectElement(clickedElement.id, false);

      if (!clickedElement.locked) {
        this.isDragging = true;
        this.dragStartX = worldX;
        this.dragStartY = worldY;
        this.draggedElementPositions.clear();
        this.hasActionMoved = false;
        this.preActionState = JSON.stringify({ elements: this.elements, cables: this.cables });

        this.selectedIds.forEach((id) => {
          const el = this.elements.find((item) => item.id === id);
          if (el && !el.locked) this.draggedElementPositions.set(id, { x: el.x, y: el.y });
        });
      }
    } else {
      if (!e.shiftKey) {
        this.selectedIds.clear();
        this.selectedCableId = null;
        this.onSelectionChange?.();
      }
      this.isBoxSelecting = true;
      this.boxSelectStart = { x: worldX, y: worldY };
      this.boxSelectCurrent = { x: worldX, y: worldY };
    }

    this.render();
  }

  private handleMouseMove(e: { clientX: number; clientY: number; shiftKey: boolean; altKey: boolean }) {
    this.mouseScreen = { x: e.clientX, y: e.clientY };
    const rect = this.canvas.getBoundingClientRect();
    this.isMouseInside =
      e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;

    if (this.isMinimapDragging) {
      this.panToMinimapPoint(e.clientX, e.clientY);
      return;
    }

    if (this.isPanning) {
      this.panX = e.clientX - this.startPanX;
      this.panY = e.clientY - this.startPanY;
      this.notifyViewChange();
      this.render();
      return;
    }

    const { x: worldX, y: worldY } = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorld = { x: worldX, y: worldY };
    this.notifyViewChange();

    if (this.isDrawingWall && this.wallDrawStart) {
      let ex = this.snap(worldX);
      let ey = this.snap(worldY);
      const dx = ex - this.wallDrawStart.x;
      const dy = ey - this.wallDrawStart.y;
      if (!e.altKey) {
        const angle = Math.atan2(dy, dx);
        const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
        const len = Math.hypot(dx, dy);
        ex = this.snap(this.wallDrawStart.x + Math.cos(snappedAngle) * len);
        ey = this.snap(this.wallDrawStart.y + Math.sin(snappedAngle) * len);
      }
      this.wallDrawCurrent = { x: ex, y: ey };
      this.scheduleRender();
      return;
    }

    if (this.isDrawingRoom && this.roomDrawStart) {
      this.roomDrawCurrent = { x: this.snap(worldX), y: this.snap(worldY) };
      this.scheduleRender();
      return;
    }

    if (this.isRotating) {
      const currentAngle = Math.atan2(worldY - this.rotateCenter.y, worldX - this.rotateCenter.x);
      const angleDiff = (currentAngle - this.rotateStartAngle) * (180 / Math.PI);
      let newRotation = (this.initialRotation + angleDiff) % 360;
      if (newRotation < 0) newRotation += 360;
      newRotation = this.snapToGrid && !e.altKey ? Math.round(newRotation / 15) * 15 : Math.round(newRotation);

      const singleSelected = this.getFirstSelected();
      if (singleSelected && singleSelected.rotation !== newRotation) {
        singleSelected.rotation = newRotation;
        this.hasActionMoved = true;
        this.onSelectionChange?.();
      }
      this.render();
      return;
    }

    if (this.isResizing) {
      const singleSelected = this.getFirstSelected();
      if (singleSelected && this.resizeInitialRect && this.resizeHandle) {
        const init = this.resizeInitialRect;
        const rad = (init.rotation || 0) * (Math.PI / 180);
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const worldDx = worldX - init.startX;
        const worldDy = worldY - init.startY;
        const localDx = worldDx * cos + worldDy * sin;
        const localDy = -worldDx * sin + worldDy * cos;

        let newW = init.width;
        let newH = init.height;
        let shiftLocalX = 0;
        let shiftLocalY = 0;
        const minW = this.isArchitectural(singleSelected.type) ? 10 : 20;
        const minH = this.isArchitectural(singleSelected.type) ? 10 : 20;

        if (this.resizeHandle.includes('e')) {
          const targetW = Math.max(minW, this.snap(init.width + localDx));
          shiftLocalX += (targetW - init.width) / 2;
          newW = targetW;
        }
        if (this.resizeHandle.includes('w')) {
          const targetW = Math.max(minW, this.snap(init.width - localDx));
          shiftLocalX -= (targetW - init.width) / 2;
          newW = targetW;
        }
        if (this.resizeHandle.includes('s')) {
          const targetH = Math.max(minH, this.snap(init.height + localDy));
          shiftLocalY += (targetH - init.height) / 2;
          newH = targetH;
        }
        if (this.resizeHandle.includes('n')) {
          const targetH = Math.max(minH, this.snap(init.height - localDy));
          shiftLocalY -= (targetH - init.height) / 2;
          newH = targetH;
        }

        const initCx = init.x + init.width / 2;
        const initCy = init.y + init.height / 2;
        const newCx = initCx + (shiftLocalX * cos - shiftLocalY * sin);
        const newCy = initCy + (shiftLocalX * sin + shiftLocalY * cos);
        const finalX = Math.round(newCx - newW / 2);
        const finalY = Math.round(newCy - newH / 2);

        if (
          singleSelected.width !== newW ||
          singleSelected.height !== newH ||
          singleSelected.x !== finalX ||
          singleSelected.y !== finalY
        ) {
          singleSelected.x = finalX;
          singleSelected.y = finalY;
          singleSelected.width = newW;
          singleSelected.height = newH;
          this.hasActionMoved = true;
        }
        this.render();
      }
      return;
    }

    if (this.isDragging) {
      const dx = worldX - this.dragStartX;
      const dy = worldY - this.dragStartY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) this.hasActionMoved = true;

      const rawPositions = new Map<string, Point>();
      this.draggedElementPositions.forEach((initial, id) => {
        rawPositions.set(id, { x: this.snap(initial.x + dx), y: this.snap(initial.y + dy) });
      });

      const guideOffset = this.computeSmartGuides(new Set(this.draggedElementPositions.keys()), rawPositions);
      rawPositions.forEach((pos, id) => {
        const el = this.elements.find((item) => item.id === id);
        if (el) {
          el.x = Math.round(pos.x + guideOffset.dx);
          el.y = Math.round(pos.y + guideOffset.dy);
        }
      });

      this.render();
      return;
    }

    if (this.isBoxSelecting) {
      this.boxSelectCurrent = { x: worldX, y: worldY };
      const minX = Math.min(this.boxSelectStart.x, this.boxSelectCurrent.x);
      const maxX = Math.max(this.boxSelectStart.x, this.boxSelectCurrent.x);
      const minY = Math.min(this.boxSelectStart.y, this.boxSelectCurrent.y);
      const maxY = Math.max(this.boxSelectStart.y, this.boxSelectCurrent.y);

      if (!e.shiftKey) this.selectedIds.clear();
      this.elements.forEach((el) => {
        if (el.type === 'zone') return;
        const cx = el.x + el.width / 2;
        const cy = el.y + el.height / 2;
        if (cx >= minX && cx <= maxX && cy >= minY && cy <= maxY) this.selectedIds.add(el.id);
      });
      this.onSelectionChange?.();
      this.render();
      return;
    }

    if (this.currentTool === 'cable' && this.cableStartElementId) this.render();

    if (!this.isMouseInside) return;
    const hoveredEl = this.getElementAt(worldX, worldY, true) || this.getElementAt(worldX, worldY, false);
    const hoveredId = hoveredEl ? hoveredEl.id : null;
    const hoveredCable = !hoveredEl || hoveredEl.type === 'zone' ? this.getCableAt(worldX, worldY) : null;
    const hoveredCableId = hoveredCable ? hoveredCable.id : null;

    if (this.hoveredId !== hoveredId || this.hoveredCableId !== hoveredCableId) {
      this.hoveredId = hoveredId;
      this.hoveredCableId = hoveredCableId;
      this.onHoverChange?.(hoveredEl, hoveredCable, this.mouseScreen);
      this.render();
    } else if (hoveredEl || hoveredCable) {
      this.onHoverChange?.(hoveredEl, hoveredCable, this.mouseScreen);
    }

    this.updateCursor(worldX, worldY, hoveredEl, hoveredCable);
  }

  private updateCursor(
    worldX = this.mouseWorld.x,
    worldY = this.mouseWorld.y,
    hoveredEl: MapElement | null = null,
    hoveredCable: Cable | null = null
  ) {
    if (this.isPanning) {
      this.canvas.style.cursor = 'grabbing';
      return;
    }
    if (this.isSpacePressed || this.currentTool === 'pan') {
      this.canvas.style.cursor = 'grab';
      return;
    }
    if (this.currentTool === 'wall' || this.currentTool === 'room' || this.currentTool === 'cable') {
      this.canvas.style.cursor = 'crosshair';
      return;
    }
    const singleSelected = this.getFirstSelected();
    if (singleSelected && this.getRotateHandleAt(worldX, worldY, singleSelected)) {
      this.canvas.style.cursor = 'grab';
      return;
    }
    if (singleSelected) {
      const handle = this.getResizeHandleAt(worldX, worldY, singleSelected);
      if (handle) {
        const cursorMap: Record<string, string> = {
          nw: 'nwse-resize', se: 'nwse-resize',
          ne: 'nesw-resize', sw: 'nesw-resize',
          n: 'ns-resize', s: 'ns-resize',
          e: 'ew-resize', w: 'ew-resize'
        };
        this.canvas.style.cursor = cursorMap[handle] || 'nwse-resize';
        return;
      }
    }
    this.canvas.style.cursor = hoveredEl || hoveredCable ? 'pointer' : 'default';
  }

  private handleMouseUp(e: { button?: number; clientX?: number; clientY?: number }) {
    if (this.isMinimapDragging) {
      this.isMinimapDragging = false;
      return;
    }

    if (this.isPanning) {
      this.isPanning = false;
      if (this.rightClickStart && e.button === 2 && e.clientX !== undefined && e.clientY !== undefined) {
        const dist = Math.hypot(e.clientX - this.rightClickStart.x, e.clientY - this.rightClickStart.y);
        if (dist < 5 && this.onContextMenu) {
          const { worldX, worldY } = this.rightClickStart;
          const el = this.getElementAt(worldX, worldY, true) || this.getElementAt(worldX, worldY, false);
          const cable = !el || el.type === 'zone' ? this.getCableAt(worldX, worldY) : null;
          if (el && !this.selectedIds.has(el.id)) this.selectElement(el.id, false);
          else if (cable) this.selectCable(cable.id);
          this.onContextMenu({ clientX: e.clientX, clientY: e.clientY, worldX, worldY, element: el, cable });
        }
      }
      this.rightClickStart = null;
      this.updateCursor();
    }

    if (this.isDrawingWall && this.wallDrawStart && this.wallDrawCurrent) {
      const dx = this.wallDrawCurrent.x - this.wallDrawStart.x;
      const dy = this.wallDrawCurrent.y - this.wallDrawStart.y;
      const length = Math.round(Math.hypot(dx, dy));
      if (length >= 20) {
        const midX = (this.wallDrawStart.x + this.wallDrawCurrent.x) / 2;
        const midY = (this.wallDrawStart.y + this.wallDrawCurrent.y) / 2;
        let angleDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
        if (angleDeg < 0) angleDeg += 360;
        const thickness = 14;
        this.addElement('wall', midX, midY, {}, {
          x: Math.round(midX - length / 2),
          y: Math.round(midY - thickness / 2),
          width: length,
          height: thickness,
          rotation: angleDeg
        });
      }
      this.isDrawingWall = false;
      this.wallDrawStart = null;
      this.wallDrawCurrent = null;
      this.render();
    }

    if (this.isDrawingRoom && this.roomDrawStart && this.roomDrawCurrent) {
      const x1 = Math.min(this.roomDrawStart.x, this.roomDrawCurrent.x);
      const y1 = Math.min(this.roomDrawStart.y, this.roomDrawCurrent.y);
      const w = Math.abs(this.roomDrawCurrent.x - this.roomDrawStart.x);
      const h = Math.abs(this.roomDrawCurrent.y - this.roomDrawStart.y);
      if (w >= 40 && h >= 40) {
        this.saveState();
        const t = 14;
        const makeId = (suffix: string) =>
          'wall_' + Date.now().toString(36) + '_' + suffix + '_' + Math.random().toString(36).substring(2, 5);
        const walls: MapElement[] = [
          { id: makeId('t'), type: 'wall', x: x1, y: y1 - t / 2, width: w, height: t, rotation: 0, locked: false, props: {} },
          { id: makeId('b'), type: 'wall', x: x1, y: y1 + h - t / 2, width: w, height: t, rotation: 0, locked: false, props: {} },
          { id: makeId('l'), type: 'wall', x: x1 - t / 2, y: y1, width: t, height: h, rotation: 0, locked: false, props: {} },
          { id: makeId('r'), type: 'wall', x: x1 + w - t / 2, y: y1, width: t, height: h, rotation: 0, locked: false, props: {} }
        ];
        this.elements.push(...walls);
        this.selectedIds.clear();
        walls.forEach((wl) => this.selectedIds.add(wl.id));
        this.onSelectionChange?.();
        this.onElementsChange?.();
      }
      this.isDrawingRoom = false;
      this.roomDrawStart = null;
      this.roomDrawCurrent = null;
      this.render();
    }

    if (this.isDragging || this.isRotating || this.isResizing) {
      this.isDragging = false;
      this.isRotating = false;
      this.isResizing = false;
      this.activeGuides = [];
      if (this.hasActionMoved && this.preActionState) {
        this.undoStack.push(this.preActionState);
        if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
        this.redoStack = [];
        this.onElementsChange?.();
      }
      this.preActionState = null;
      this.hasActionMoved = false;
      this.render();
    }

    if (this.isBoxSelecting) {
      this.isBoxSelecting = false;
      this.render();
    }
  }

  private clearLongPress() {
    if (this.longPressTimer !== null) {
      window.clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private handleTouchStart(e: TouchEvent) {
    this.clearLongPress();
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      this.touchStartPos = { x: touch.clientX, y: touch.clientY };
      this.handleMouseDown({ button: 0, clientX: touch.clientX, clientY: touch.clientY, shiftKey: false });

      // Długie przytrzymanie (520ms) -> menu kontekstowe na ekranie dotykowym
      const cx = touch.clientX;
      const cy = touch.clientY;
      this.longPressTimer = window.setTimeout(() => {
        this.longPressTimer = null;
        this.isDragging = false;
        this.isBoxSelecting = false;
        this.isDrawingWall = false;
        this.isDrawingRoom = false;
        if (this.onContextMenu) {
          const { x: worldX, y: worldY } = this.screenToWorld(cx, cy);
          const el = this.getElementAt(worldX, worldY, true) || this.getElementAt(worldX, worldY, false);
          const cable = !el || el.type === 'zone' ? this.getCableAt(worldX, worldY) : null;
          if (el && !this.selectedIds.has(el.id)) this.selectElement(el.id, false);
          else if (cable) this.selectCable(cable.id);
          this.onContextMenu({ clientX: cx, clientY: cy, worldX, worldY, element: el, cable });
        }
        this.render();
      }, 520);
    } else if (e.touches.length === 2) {
      e.preventDefault();
      this.isDragging = false;
      this.isBoxSelecting = false;
      this.isDrawingWall = false;
      this.isDrawingRoom = false;
      const [t1, t2] = [e.touches[0], e.touches[1]];
      this.lastPinchDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      this.lastPinchMid = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
    }
  }

  private handleTouchMove(e: TouchEvent) {
    if (e.touches.length === 1 && this.touchStartPos) {
      const d = Math.hypot(e.touches[0].clientX - this.touchStartPos.x, e.touches[0].clientY - this.touchStartPos.y);
      if (d > 10) this.clearLongPress();
    } else {
      this.clearLongPress();
    }

    if (
      e.touches.length === 1 &&
      (this.isDragging ||
        this.isPanning ||
        this.isRotating ||
        this.isResizing ||
        this.isBoxSelecting ||
        this.isDrawingWall ||
        this.isDrawingRoom)
    ) {
      e.preventDefault();
      const touch = e.touches[0];
      this.handleMouseMove({ clientX: touch.clientX, clientY: touch.clientY, shiftKey: false, altKey: false });
    } else if (e.touches.length === 2 && this.lastPinchDist && this.lastPinchMid) {
      e.preventDefault();
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const mid = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
      const rect = this.canvas.getBoundingClientRect();
      const mx = mid.x - rect.left;
      const my = mid.y - rect.top;
      const oldScale = this.scale;
      const newScale = Math.max(this.minScale, Math.min(this.maxScale, oldScale * (dist / this.lastPinchDist)));

      this.panX = mx - (mx - this.panX) * (newScale / oldScale) + (mid.x - this.lastPinchMid.x);
      this.panY = my - (my - this.panY) * (newScale / oldScale) + (mid.y - this.lastPinchMid.y);
      this.scale = newScale;
      this.lastPinchDist = dist;
      this.lastPinchMid = mid;
      this.notifyViewChange();
      this.render();
    }
  }

  private handleTouchEnd(e: TouchEvent) {
    this.clearLongPress();
    if (e.touches.length < 2) {
      this.lastPinchDist = null;
      this.lastPinchMid = null;
    }
    this.handleMouseUp({});
  }

  private handleWheel(e: WheelEvent) {
    e.preventDefault();
    this.cancelCameraAnim();
    const zoomFactor = e.ctrlKey ? 1.06 : 1.12;
    const rect = this.canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const oldScale = this.scale;
    const newScale = Math.max(this.minScale, Math.min(this.maxScale, e.deltaY < 0 ? oldScale * zoomFactor : oldScale / zoomFactor));

    if (newScale !== oldScale) {
      this.panX = mouseX - (mouseX - this.panX) * (newScale / oldScale);
      this.panY = mouseY - (mouseY - this.panY) * (newScale / oldScale);
      this.scale = newScale;
      this.notifyViewChange();
      this.render();
    }
  }

  private handleDrop(e: DragEvent) {
    e.preventDefault();
    if (this.readOnly) return;
    const assetType = e.dataTransfer?.getData('application/asset-type');
    if (assetType) {
      const { x: worldX, y: worldY } = this.screenToWorld(e.clientX, e.clientY);
      this.addElement(assetType, worldX, worldY);
    }
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement as HTMLElement)?.tagName)) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (!this.isSpacePressed) {
        this.isSpacePressed = true;
        this.updateCursor();
      }
      return;
    }

    if (this.readOnly && !(!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'f')) return;

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.removeSelected();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) this.redo();
      else this.undo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      this.redo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      this.copySelected();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
      e.preventDefault();
      this.pasteClipboard();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      this.duplicateSelected();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      this.selectAll();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      this.zoomIn();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === '-' || e.key === '_')) {
      e.preventDefault();
      this.zoomOut();
    } else if ((e.ctrlKey || e.metaKey) && e.key === '0') {
      e.preventDefault();
      this.fitToContent(true);
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'v') {
      this.setTool('select');
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'h') {
      this.setTool('pan');
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'c') {
      this.setTool('cable');
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'w') {
      this.setTool('wall');
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'b') {
      this.setTool('room');
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'f') {
      this.fitToContent(true);
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'l') {
      this.toggleLockSelected();
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'r') {
      this.rotateSelected(e.shiftKey ? -45 : 45);
    } else if (e.key === 'Escape') {
      this.selectedIds.clear();
      this.selectedCableId = null;
      this.cableStartElementId = null;
      this.isDrawingWall = false;
      this.setTool('select');
      this.onSelectionChange?.();
      this.render();
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && this.selectedIds.size > 0) {
      e.preventDefault();
      const step = e.shiftKey ? this.gridSize * 2 : this.snapToGrid ? this.gridSize : 4;
      let dx = 0, dy = 0;
      if (e.key === 'ArrowUp') dy = -step;
      if (e.key === 'ArrowDown') dy = step;
      if (e.key === 'ArrowLeft') dx = -step;
      if (e.key === 'ArrowRight') dx = step;
      const unlocked = this.getSelectedElements().filter((el) => !el.locked);
      if (unlocked.length > 0) {
        this.saveState();
        unlocked.forEach((el) => { el.x += dx; el.y += dy; });
        this.render();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    if (e.code === 'Space') {
      this.isSpacePressed = false;
      this.updateCursor();
    }
  }

  public selectAll() {
    this.selectedIds.clear();
    this.selectedCableId = null;
    this.elements.filter((el) => !el.locked).forEach((el) => this.selectedIds.add(el.id));
    this.onSelectionChange?.();
    this.render();
  }

  public notifyViewChange() {
    this.onViewChange?.({
      scale: this.scale,
      panX: this.panX,
      panY: this.panY,
      mouseX: this.mouseWorld.x,
      mouseY: this.mouseWorld.y
    });
  }

  private cancelCameraAnim() {
    this.cameraAnim = null;
  }

  public animateCameraTo(targetPanX: number, targetPanY: number, targetScale: number, duration = 320) {
    this.cameraAnim = {
      startTime: performance.now(),
      duration,
      fromPanX: this.panX,
      fromPanY: this.panY,
      fromScale: this.scale,
      toPanX: targetPanX,
      toPanY: targetPanY,
      toScale: targetScale
    };
    this.ensureAnimLoop();
  }

  public triggerPulse(worldX: number, worldY: number, color = '#38bdf8') {
    this.pulseEffects.push({ x: worldX, y: worldY, color, startTime: performance.now(), duration: 900 });
    this.ensureAnimLoop();
  }

  private ensureAnimLoop() {
    if (this.animFrameId !== null) return;
    const tick = (now: number) => {
      let needsMore = false;
      if (this.cameraAnim) {
        const t = Math.min(1, (now - this.cameraAnim.startTime) / this.cameraAnim.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        this.panX = this.cameraAnim.fromPanX + (this.cameraAnim.toPanX - this.cameraAnim.fromPanX) * ease;
        this.panY = this.cameraAnim.fromPanY + (this.cameraAnim.toPanY - this.cameraAnim.fromPanY) * ease;
        this.scale = this.cameraAnim.fromScale + (this.cameraAnim.toScale - this.cameraAnim.fromScale) * ease;
        this.notifyViewChange();
        if (t >= 1) this.cameraAnim = null;
        else needsMore = true;
      }
      if (this.pulseEffects.length > 0) {
        this.pulseEffects = this.pulseEffects.filter((p) => now - p.startTime < p.duration);
        if (this.pulseEffects.length > 0) needsMore = true;
      }
      this.render();
      this.animFrameId = needsMore ? requestAnimationFrame(tick) : null;
    };
    this.animFrameId = requestAnimationFrame(tick);
  }

  public zoomByCenter(factor: number) {
    const rect = this.canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const oldScale = this.scale;
    const newScale = Math.max(this.minScale, Math.min(this.maxScale, oldScale * factor));
    const targetPanX = cx - (cx - this.panX) * (newScale / oldScale);
    const targetPanY = cy - (cy - this.panY) * (newScale / oldScale);
    this.animateCameraTo(targetPanX, targetPanY, newScale, 180);
  }

  public zoomIn() { this.zoomByCenter(1.25); }
  public zoomOut() { this.zoomByCenter(1 / 1.25); }

  public getContentBounds() {
    if (this.elements.length === 0) return { minX: 0, minY: 0, maxX: 960, maxY: 640 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    this.elements.forEach((el) => {
      minX = Math.min(minX, el.x);
      minY = Math.min(minY, el.y);
      maxX = Math.max(maxX, el.x + el.width);
      maxY = Math.max(maxY, el.y + el.height);
    });
    return { minX, minY, maxX, maxY };
  }

  public fitToContent(animated = false) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (this.elements.length === 0) {
      if (animated) this.animateCameraTo(80, 60, 1);
      else { this.panX = 80; this.panY = 60; this.scale = 1; this.notifyViewChange(); this.render(); }
      return;
    }

    const bounds = this.getContentBounds();
    const pad = 70;
    const bw = bounds.maxX - bounds.minX + pad * 2;
    const bh = bounds.maxY - bounds.minY + pad * 2;
    const targetScale = Math.max(this.minScale, Math.min(1.35, Math.min(rect.width / bw, rect.height / bh)));
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    const targetPanX = rect.width / 2 - cx * targetScale;
    const targetPanY = rect.height / 2 - cy * targetScale;

    if (animated) this.animateCameraTo(targetPanX, targetPanY, targetScale, 320);
    else {
      this.scale = targetScale;
      this.panX = targetPanX;
      this.panY = targetPanY;
      this.notifyViewChange();
      this.render();
    }
  }

  public focusElement(id: string) {
    const el = this.elements.find((e) => e.id === id);
    if (!el) return;
    const rect = this.canvas.getBoundingClientRect();
    this.selectElement(id, false);
    const targetScale = Math.max(this.scale, 1.35);
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    this.animateCameraTo(rect.width / 2 - cx * targetScale, rect.height / 2 - cy * targetScale, targetScale, 360);
    this.triggerPulse(cx, cy, '#10b981');
  }

  public render() {
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const width = this.canvas.width / dpr;
    const height = this.canvas.height / dpr;
    if (!width || !height) return;

    const isLight = document.body.classList.contains('light-theme');

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = isLight ? '#eceee9' : '#090a0d';
    ctx.fillRect(0, 0, width, height);

    if (this.showGrid) this.renderGrid(ctx, width, height, isLight);

    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.scale, this.scale);

    if (this.showZones) {
      this.elements.filter((e) => e.type === 'zone').forEach((el) => this.renderZone(ctx, el, isLight));
    }
    this.elements.filter((e) => this.isArchitectural(e.type)).forEach((el) => this.renderElement(ctx, el));
    this.elements
      .filter((e) => e.type !== 'zone' && !this.isArchitectural(e.type) && !ASSET_DEFINITIONS[e.type]?.isITAsset)
      .forEach((el) => this.renderElement(ctx, el));

    if (this.showCables) this.renderCables(ctx);
    if (this.currentTool === 'cable' && this.cableStartElementId) this.renderLiveCablePreview(ctx);

    this.elements.filter((e) => ASSET_DEFINITIONS[e.type]?.isITAsset).forEach((el) => this.renderElement(ctx, el));

    if (this.isDrawingWall && this.wallDrawStart && this.wallDrawCurrent) this.renderWallDrawPreview(ctx);
    if (this.isDrawingRoom && this.roomDrawStart && this.roomDrawCurrent) this.renderRoomDrawPreview(ctx);
    if (this.activeGuides.length > 0) this.renderSmartGuides(ctx);
    if (this.pulseEffects.length > 0) this.renderPulseEffects(ctx);
    this.renderSelectionOverlays(ctx);
    if (this.isBoxSelecting) this.renderBoxSelection(ctx);

    ctx.restore();

    if (this.showMinimap) this.renderMinimap(ctx, width, height, isLight);
    ctx.restore();
  }

  private renderGrid(ctx: CanvasRenderingContext2D, width: number, height: number, isLight: boolean) {
    const step = this.gridSize * this.scale;
    const majorStep = step * 5;
    ctx.save();

    if (step >= 10) {
      const offsetX = ((this.panX % step) + step) % step;
      const offsetY = ((this.panY % step) + step) % step;
      ctx.strokeStyle = isLight ? 'rgba(20, 24, 31, 0.045)' : 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = offsetX; x < width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
      for (let y = offsetY; y < height; y += step) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
      ctx.stroke();
    }

    const majorOffsetX = ((this.panX % majorStep) + majorStep) % majorStep;
    const majorOffsetY = ((this.panY % majorStep) + majorStep) % majorStep;
    ctx.strokeStyle = isLight ? 'rgba(20, 24, 31, 0.1)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = majorOffsetX; x < width; x += majorStep) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = majorOffsetY; y < height; y += majorStep) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();

    if (majorStep >= 40) {
      ctx.fillStyle = isLight ? 'rgba(13, 148, 136, 0.28)' : 'rgba(16, 185, 129, 0.25)';
      for (let x = majorOffsetX; x < width; x += majorStep) {
        for (let y = majorOffsetY; y < height; y += majorStep) ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    ctx.restore();
  }

  public renderZone(ctx: CanvasRenderingContext2D, el: MapElement, isLight = document.body.classList.contains('light-theme')) {
    ctx.save();
    ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
    if (el.rotation) ctx.rotate((el.rotation * Math.PI) / 180);

    const w = el.width;
    const h = el.height;
    const borderColor = el.props.borderColor || '#10b981';

    ctx.fillStyle = el.props.fillColor || (isLight ? 'rgba(13, 148, 136, 0.06)' : 'rgba(16, 185, 129, 0.07)');
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.75;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    if (el.props.label) {
      ctx.font = '600 11px "Plus Jakarta Sans", Inter, sans-serif';
      const areaM2 = ((w / this.pixelsPerMeter) * (h / this.pixelsPerMeter)).toFixed(1);
      const labelText = this.showDimensions ? `${el.props.label}  ·  ${areaM2} m²` : el.props.label;
      const tw = ctx.measureText(labelText).width;
      const pillW = Math.min(w - 20, tw + 20);

      ctx.fillStyle = borderColor;
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 10, -h / 2 + 10, pillW, 22, 6);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w / 2 + 14, -h / 2 + 10, pillW - 8, 22);
      ctx.clip();
      ctx.fillText(labelText, -w / 2 + 18, -h / 2 + 21);
      ctx.restore();
    }

    if (el.locked) {
      ctx.fillStyle = isLight ? 'rgba(20,24,31,0.45)' : 'rgba(243,245,248,0.5)';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('🔒', w / 2 - 10, -h / 2 + 10);
    }
    ctx.restore();
  }

  private renderArchitectural(ctx: CanvasRenderingContext2D, el: MapElement, isLight: boolean) {
    const w = el.width;
    const h = el.height;

    if (el.type === 'wall' || el.type === 'wall_straight') {
      const isVertical = h > w;
      ctx.shadowColor = isLight ? 'rgba(20, 24, 31, 0.16)' : 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = isLight ? '#374151' : '#3a4354';
      ctx.strokeStyle = isLight ? '#1f2937' : '#8b95a7';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (isVertical) {
        ctx.moveTo(0, -h / 2 + 4);
        ctx.lineTo(0, h / 2 - 4);
      } else {
        ctx.moveTo(-w / 2 + 4, 0);
        ctx.lineTo(w / 2 - 4, 0);
      }
      ctx.stroke();

      const longSide = Math.max(w, h);
      if (this.showDimensions && (this.selectedIds.has(el.id) || this.scale >= 0.75) && longSide >= 60) {
        ctx.save();
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = isLight ? '#4b5563' : '#9ba3b4';
        if (isVertical) {
          ctx.rotate(-Math.PI / 2);
          ctx.textBaseline = 'bottom';
          ctx.fillText(`${this.pxToMeters(longSide)} m`, 0, -w / 2 - 4);
        } else {
          ctx.textBaseline = 'bottom';
          ctx.fillText(`${this.pxToMeters(longSide)} m`, 0, -h / 2 - 4);
        }
        ctx.restore();
      }
      return;
    }

    if (el.type === 'glass_wall') {
      const isVertical = h > w;
      ctx.fillStyle = isLight ? 'rgba(20, 184, 166, 0.22)' : 'rgba(20, 184, 166, 0.25)';
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = isLight ? '#0f766e' : '#5eead4';
      ctx.lineWidth = 1;
      ctx.setLineDash([8, 4]);
      ctx.beginPath();
      if (isVertical) {
        ctx.moveTo(0, -h / 2 + 3);
        ctx.lineTo(0, h / 2 - 3);
      } else {
        ctx.moveTo(-w / 2 + 3, 0);
        ctx.lineTo(w / 2 - 3, 0);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }

    if (el.type === 'door_double') {
      const r = Math.min(w / 2 - 2, h - 4);
      const oy = h / 2 - 2;
      const lx = -w / 2 + 2;
      const rx = w / 2 - 2;
      ctx.strokeStyle = isLight ? 'rgba(13, 148, 136, 0.5)' : 'rgba(16, 185, 129, 0.5)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(lx, oy, r, -Math.PI / 2, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, oy, r, Math.PI, -Math.PI / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = isLight ? '#14181f' : '#e5e7eb';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx, oy); ctx.lineTo(lx, oy - r);
      ctx.moveTo(rx, oy); ctx.lineTo(rx, oy - r);
      ctx.stroke();
      return;
    }

    if (el.type === 'window_elem') {
      const isVertical = h > w;
      ctx.fillStyle = isLight ? '#ccfbf1' : '#0f3d3a';
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = isLight ? '#0d9488' : '#5eead4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (isVertical) {
        ctx.moveTo(-1.5, -h / 2 + 3); ctx.lineTo(-1.5, h / 2 - 3);
        ctx.moveTo(1.5, -h / 2 + 3); ctx.lineTo(1.5, h / 2 - 3);
      } else {
        ctx.moveTo(-w / 2 + 3, -1.5); ctx.lineTo(w / 2 - 3, -1.5);
        ctx.moveTo(-w / 2 + 3, 1.5); ctx.lineTo(w / 2 - 3, 1.5);
      }
      ctx.stroke();
      return;
    }

    if (el.type === 'door') {
      const r = Math.min(w, h) - 4;
      const ox = -w / 2 + 2;
      const oy = h / 2 - 2;
      ctx.strokeStyle = isLight ? 'rgba(13, 148, 136, 0.5)' : 'rgba(16, 185, 129, 0.5)';
      ctx.lineWidth = 1.35;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(ox, oy, r, -Math.PI / 2, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = isLight ? '#14181f' : '#e5e7eb';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, oy - r);
      ctx.stroke();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(ox, oy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  public renderElement(ctx: CanvasRenderingContext2D, el: MapElement) {
    const isLight = document.body.classList.contains('light-theme');
    ctx.save();
    ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
    if (el.rotation) ctx.rotate((el.rotation * Math.PI) / 180);

    const isHovered = this.hoveredId === el.id;
    const isSelected = this.selectedIds.has(el.id);
    const isCableStart = this.cableStartElementId === el.id;
    const def = ASSET_DEFINITIONS[el.type];

    if (this.hoveredCableId) {
      const hc = this.cables.find((c) => c.id === this.hoveredCableId);
      if (hc && hc.fromId !== el.id && hc.toId !== el.id && def?.isITAsset) ctx.globalAlpha = 0.35;
    }

    if (this.isArchitectural(el.type)) {
      this.renderArchitectural(ctx, el, isLight);
    } else if (el.type === 'text_note') {
      const accent = String(el.props?.borderColor || '#f59e0b');
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(24, 28, 36, 0.94)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-el.width / 2, -el.height / 2, el.width, el.height, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(-el.width / 2, -el.height / 2, 5, el.height, [7, 0, 0, 7]);
      ctx.fill();

      ctx.fillStyle = isLight ? '#14181f' : '#f3f5f8';
      ctx.font = '600 11px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.beginPath();
      ctx.rect(-el.width / 2 + 12, -el.height / 2 + 4, el.width - 20, el.height - 8);
      ctx.clip();
      ctx.fillText(String(el.props?.label || 'Notatka'), -el.width / 2 + 14, 0);
      ctx.restore();
    } else {
      if (def?.isITAsset || el.type.startsWith('desk_') || el.type === 'conf_table') {
        ctx.shadowColor = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = isSelected ? 14 : 7;
        ctx.shadowOffsetY = 3;
      }

      if ((isHovered || isCableStart) && def?.isITAsset) {
        ctx.save();
        ctx.shadowColor = isCableStart ? '#f59e0b' : '#10b981';
        ctx.shadowBlur = 16;
        ctx.strokeStyle = isCableStart ? '#f59e0b' : 'rgba(16, 185, 129, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-el.width / 2 - 4, -el.height / 2 - 4, el.width + 8, el.height + 8, 8);
        ctx.stroke();
        ctx.restore();
      }

      const img = this.iconCache.get(el.type);
      if (img && img.complete) {
        ctx.drawImage(img, -el.width / 2, -el.height / 2, el.width, el.height);
      } else {
        ctx.fillStyle = def?.color || '#3b82f6';
        ctx.beginPath();
        ctx.roundRect(-el.width / 2, -el.height / 2, el.width, el.height, 4);
        ctx.fill();
      }
      ctx.shadowColor = 'transparent';

      if (!def?.isITAsset && el.props?.label && this.showLabels && this.scale >= 0.55) {
        ctx.fillStyle = isLight ? 'rgba(15,23,42,0.55)' : 'rgba(226,232,240,0.6)';
        ctx.font = '600 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(el.props.label), 0, 0);
      }

      if (def?.isITAsset && el.props?.status) {
        const statusInfo = DEVICE_STATUSES[el.props.status] || DEVICE_STATUSES.active;
        ctx.beginPath();
        ctx.arc(el.width / 2 - 3, -el.height / 2 + 3, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = statusInfo.color;
        ctx.fill();
        ctx.strokeStyle = isLight ? '#ffffff' : '#080d18';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    if (el.locked && isSelected) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('🔒', -el.width / 2 + 2, -el.height / 2 + 2);
    }
    ctx.restore();

    if (this.showLabels && def?.isITAsset && this.scale >= 0.45) {
      this.renderAssetLabels(ctx, el, isLight);
    }
  }

  private renderAssetLabels(ctx: CanvasRenderingContext2D, el: MapElement, isLight: boolean) {
    const cx = el.x + el.width / 2;
    const labelY = el.y + el.height + 11;
    const mainText = el.props?.employee || el.props?.serialNumber || '';
    const subText = this.scale >= 0.8 ? el.props?.ipAddress || '' : '';
    if (!mainText && !subText) return;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bg = isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(11, 17, 32, 0.86)';
    const border = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.22)';

    if (mainText) {
      ctx.font = '600 10px Inter, sans-serif';
      const bw = ctx.measureText(mainText).width + 12;
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2, labelY - 8, bw, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
      ctx.fillText(mainText, cx, labelY);
    }

    if (subText) {
      const ipY = labelY + 15;
      ctx.font = '500 9px "JetBrains Mono", monospace';
      const bw = ctx.measureText(subText).width + 10;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2, ipY - 6.5, bw, 13, 3);
      ctx.fill();
      ctx.fillStyle = isLight ? '#0d9488' : '#2dd4bf';
      ctx.fillText(subText, cx, ipY);
    }
    ctx.restore();
  }

  private drawRoundedPolyline(ctx: CanvasRenderingContext2D, pts: Point[], radius = 10) {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = pts[i - 1], curr = pts[i], next = pts[i + 1];
      const r = Math.min(radius, Math.hypot(curr.x - prev.x, curr.y - prev.y) / 2, Math.hypot(next.x - curr.x, next.y - curr.y) / 2);
      ctx.arcTo(curr.x, curr.y, next.x, next.y, r);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  }

  public renderCables(ctx: CanvasRenderingContext2D) {
    const isLight = document.body.classList.contains('light-theme');
    this.cables.forEach((cable) => {
      const from = this.elements.find((e) => e.id === cable.fromId);
      const to = this.elements.find((e) => e.id === cable.toId);
      if (!from || !to) return;

      const isSelected = this.selectedCableId === cable.id;
      const isHovered = this.hoveredCableId === cable.id;
      const isConnected = this.selectedIds.has(cable.fromId) || this.selectedIds.has(cable.toId);
      const highlighted = isSelected || isHovered || isConnected;

      const fromX = from.x + from.width / 2;
      const fromY = from.y + from.height / 2;
      const toX = to.x + to.width / 2;
      const toY = to.y + to.height / 2;
      const color = cable.color || CABLE_TYPES[cable.type]?.color || '#3b82f6';

      ctx.save();
      ctx.globalAlpha = this.selectedIds.size > 0 && !highlighted ? 0.25 : 0.92;
      ctx.strokeStyle = color;
      ctx.lineWidth = highlighted ? 3.2 : 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (highlighted) { ctx.shadowColor = color; ctx.shadowBlur = 10; }
      const cableDef = CABLE_TYPES[cable.type];
      if (cableDef?.dash?.length) ctx.setLineDash(cableDef.dash);

      let labelX = (fromX + toX) / 2;
      let labelY = (fromY + toY) / 2;
      if (this.cableRouting === 'curved') {
        const curveOffset = (labelX - fromX) * 0.15;
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.quadraticCurveTo(labelX, labelY + curveOffset, toX, toY);
        ctx.stroke();
        labelY += curveOffset * 0.5;
      } else {
        const pts = this.getCableWaypoints(from, to);
        this.drawRoundedPolyline(ctx, pts, 12);
        ctx.stroke();
        if (pts.length === 4) {
          labelX = (pts[1].x + pts[2].x) / 2;
          labelY = (pts[1].y + pts[2].y) / 2;
        }
      }

      ctx.setLineDash([]);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = color;
      ctx.strokeStyle = isLight ? '#ffffff' : '#080d18';
      ctx.lineWidth = 1.5;
      [[fromX, fromY], [toX, toY]].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, highlighted ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      if (cable.label && (highlighted || this.scale >= 0.85)) {
        ctx.font = '500 9px Inter, sans-serif';
        const tw = ctx.measureText(cable.label).width;
        ctx.fillStyle = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(labelX - tw / 2 - 5, labelY - 7, tw + 10, 14, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isLight ? '#0f172a' : '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cable.label, labelX, labelY);
      }
      ctx.restore();
    });
  }

  private renderLiveCablePreview(ctx: CanvasRenderingContext2D) {
    const from = this.elements.find((e) => e.id === this.cableStartElementId);
    if (!from) return;
    const color = CABLE_TYPES[this.cableType]?.color || '#38bdf8';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5 / this.scale;
    ctx.setLineDash([6 / this.scale, 4 / this.scale]);
    ctx.beginPath();
    ctx.moveTo(from.x + from.width / 2, from.y + from.height / 2);
    ctx.lineTo(this.mouseWorld.x, this.mouseWorld.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(this.mouseWorld.x, this.mouseWorld.y, 4.5 / this.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderWallDrawPreview(ctx: CanvasRenderingContext2D) {
    if (!this.wallDrawStart || !this.wallDrawCurrent) return;
    const s = this.wallDrawStart, c = this.wallDrawCurrent;
    const dx = c.x - s.x, dy = c.y - s.y;
    const len = Math.hypot(dx, dy);
    const midX = (s.x + c.x) / 2, midY = (s.y + c.y) / 2;

    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = 'rgba(16, 185, 129, 0.32)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.5 / this.scale;
    ctx.fillRect(-len / 2, -7, len, 14);
    ctx.strokeRect(-len / 2, -7, len, 14);
    ctx.restore();

    const label = `${this.pxToMeters(len)} m`;
    ctx.save();
    ctx.font = `600 ${11 / this.scale}px "JetBrains Mono", monospace`;
    const tw = ctx.measureText(label).width;
    const pad = 6 / this.scale;
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.roundRect(midX - tw / 2 - pad, midY - 26 / this.scale, tw + pad * 2, 18 / this.scale, 4 / this.scale);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, midX, midY - 17 / this.scale);
    ctx.restore();
  }

  private renderRoomDrawPreview(ctx: CanvasRenderingContext2D) {
    if (!this.roomDrawStart || !this.roomDrawCurrent) return;
    const x = Math.min(this.roomDrawStart.x, this.roomDrawCurrent.x);
    const y = Math.min(this.roomDrawStart.y, this.roomDrawCurrent.y);
    const w = Math.abs(this.roomDrawCurrent.x - this.roomDrawStart.x);
    const h = Math.abs(this.roomDrawCurrent.y - this.roomDrawStart.y);

    ctx.save();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 14;
    ctx.strokeRect(x, y, w, h);
    ctx.fillRect(x, y, w, h);

    const area = ((w / this.pixelsPerMeter) * (h / this.pixelsPerMeter)).toFixed(1);
    const label = `${this.pxToMeters(w)}m × ${this.pxToMeters(h)}m  (${area} m²)`;
    const inv = 1 / this.scale;
    ctx.font = `600 ${11 * inv}px "JetBrains Mono", monospace`;
    const bw = ctx.measureText(label).width + 16 * inv;
    const bh = 22 * inv;
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 6 * inv);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy);
    ctx.restore();
  }

  private renderSmartGuides(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.1 / this.scale;
    ctx.setLineDash([4 / this.scale, 3 / this.scale]);
    this.activeGuides.forEach((g) => {
      ctx.beginPath();
      if (g.type === 'v') { ctx.moveTo(g.pos, g.from); ctx.lineTo(g.pos, g.to); }
      else { ctx.moveTo(g.from, g.pos); ctx.lineTo(g.to, g.pos); }
      ctx.stroke();
    });
    ctx.restore();
  }

  private renderPulseEffects(ctx: CanvasRenderingContext2D) {
    const now = performance.now();
    this.pulseEffects.forEach((p) => {
      const t = (now - p.startTime) / p.duration;
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.lineWidth = 3 / this.scale;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14 + t * 55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  private renderSelectionOverlays(ctx: CanvasRenderingContext2D) {
    const inv = 1 / this.scale;
    this.selectedIds.forEach((id) => {
      const el = this.elements.find((e) => e.id === id);
      if (!el) return;
      ctx.save();
      ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
      if (el.rotation) ctx.rotate((el.rotation * Math.PI) / 180);

      const pad = 4 * inv;
      ctx.strokeStyle = el.locked ? '#f59e0b' : '#10b981';
      ctx.lineWidth = 1.75 * inv;
      ctx.setLineDash([5 * inv, 3 * inv]);
      ctx.strokeRect(-el.width / 2 - pad, -el.height / 2 - pad, el.width + pad * 2, el.height + pad * 2);
      ctx.setLineDash([]);

      if (this.selectedIds.size === 1 && !el.locked) {
        const handleY = -el.height / 2 - 26 * inv;
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1.5 * inv;
        ctx.beginPath();
        ctx.moveTo(0, -el.height / 2 - pad);
        ctx.lineTo(0, handleY);
        ctx.stroke();

        ctx.fillStyle = '#059669';
        ctx.beginPath();
        ctx.arc(0, handleY, 5.5 * inv, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 * inv;
        ctx.stroke();

        if (ASSET_DEFINITIONS[el.type]?.resizable) {
          const hs = 7 * inv;
          this.getResizeHandlesForElement(el).forEach((h) => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#059669';
            ctx.lineWidth = 1.5 * inv;
            ctx.fillRect(h.lx - hs / 2, h.ly - hs / 2, hs, hs);
            ctx.strokeRect(h.lx - hs / 2, h.ly - hs / 2, hs, hs);
          });
        }

        if (this.isRotating || this.isResizing) {
          const badgeText = this.isRotating
            ? `${el.rotation}°`
            : `${this.pxToMeters(el.width)}m × ${this.pxToMeters(el.height)}m`;
          ctx.font = `600 ${11 * inv}px "JetBrains Mono", monospace`;
          const bw = ctx.measureText(badgeText).width + 12 * inv;
          const bh = 18 * inv;
          const by = el.height / 2 + 12 * inv;
          ctx.fillStyle = '#059669';
          ctx.beginPath();
          ctx.roundRect(-bw / 2, by, bw, bh, 4 * inv);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, 0, by + bh / 2);
        }
      }
      ctx.restore();
    });
  }

  private renderBoxSelection(ctx: CanvasRenderingContext2D) {
    const x = Math.min(this.boxSelectStart.x, this.boxSelectCurrent.x);
    const y = Math.min(this.boxSelectStart.y, this.boxSelectCurrent.y);
    const w = Math.abs(this.boxSelectStart.x - this.boxSelectCurrent.x);
    const h = Math.abs(this.boxSelectStart.y - this.boxSelectCurrent.y);
    ctx.save();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.1)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.25 / this.scale;
    ctx.setLineDash([4 / this.scale, 3 / this.scale]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  private renderMinimap(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, isLight: boolean) {
    if (viewW < 640 || viewH < 360) {
      this.minimapRect = null;
      return;
    }
    const mw = 176, mh = 116;
    const mx = viewW - mw - 14, my = viewH - mh - 56;
    this.minimapRect = { x: mx, y: my, w: mw, h: mh };

    const bounds = this.getContentBounds();
    const pad = 120;
    const b = { minX: bounds.minX - pad, minY: bounds.minY - pad, maxX: bounds.maxX + pad, maxY: bounds.maxY + pad };
    this.minimapBounds = b;
    const sx = mw / Math.max(1, b.maxX - b.minX);
    const sy = mh / Math.max(1, b.maxY - b.minY);

    ctx.save();
    ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(18, 21, 27, 0.92)';
    ctx.strokeStyle = isLight ? 'rgba(20, 24, 31, 0.16)' : 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(mx + 2, my + 2, mw - 4, mh - 4, 8);
    ctx.clip();

    this.elements.forEach((el) => {
      const ex = mx + (el.x - b.minX) * sx;
      const ey = my + (el.y - b.minY) * sy;
      const ew = Math.max(2, el.width * sx);
      const eh = Math.max(2, el.height * sy);
      if (el.type === 'zone') ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
      else if (this.isArchitectural(el.type)) ctx.fillStyle = isLight ? '#4b5563' : '#8b95a7';
      else if (ASSET_DEFINITIONS[el.type]?.isITAsset) {
        ctx.fillStyle = (el.props?.status && DEVICE_STATUSES[el.props.status]?.color) || '#10b981';
      } else ctx.fillStyle = isLight ? 'rgba(100,116,139,0.4)' : 'rgba(155,163,180,0.28)';
      ctx.fillRect(ex, ey, Math.max(el.type === 'zone' ? ew : 3, ew), Math.max(el.type === 'zone' ? eh : 3, eh));
    });

    const vx = mx + (-this.panX / this.scale - b.minX) * sx;
    const vy = my + (-this.panY / this.scale - b.minY) * sy;
    const vw = (viewW / this.scale) * sx;
    const vh = (viewH / this.scale) * sy;
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.5;
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeRect(vx, vy, vw, vh);
    ctx.restore();
  }
}
