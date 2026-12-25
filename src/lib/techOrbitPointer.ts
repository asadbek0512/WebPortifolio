import { TAP_MAX_MOVE_PX, TAP_MAX_MS } from '@/lib/techOrbitConfig';

/** Pointer state written by DOM events and read once per frame by the scene (no React, no allocation). */
export interface OrbitPointer {
  inside: boolean;
  /** CSS pixels inside the canvas. */
  x: number;
  y: number;
  ndcX: number;
  ndcY: number;
  down: boolean;
  dragging: boolean;
  /** Horizontal / vertical drag distance accumulated since the last frame. */
  pendingDx: number;
  pendingDy: number;
  clickPending: boolean;
  clickX: number;
  clickY: number;
  startX: number;
  startY: number;
  startTime: number;
  lastX: number;
  lastY: number;
}

export function createOrbitPointer(): OrbitPointer {
  return {
    inside: false,
    x: 0,
    y: 0,
    ndcX: 0,
    ndcY: 0,
    down: false,
    dragging: false,
    pendingDx: 0,
    pendingDy: 0,
    clickPending: false,
    clickX: 0,
    clickY: 0,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
    lastY: 0,
  };
}

/**
 * Wires pointer events on the canvas. Wheel is deliberately not handled, and `touch-action: pan-y`
 * keeps vertical touch scrolling with the page; only a horizontal drag spins the orbit.
 */
export function attachOrbitPointer(element: HTMLElement, pointer: OrbitPointer): () => void {
  const previousTouchAction = element.style.touchAction;
  element.style.touchAction = 'pan-y';

  const locate = (event: PointerEvent): void => {
    const rect = element.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.ndcX = (pointer.x / rect.width) * 2 - 1;
    pointer.ndcY = 1 - (pointer.y / rect.height) * 2;
  };

  const handleDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    locate(event);
    pointer.inside = true;
    pointer.down = true;
    pointer.dragging = false;
    pointer.startX = event.clientX;
    pointer.startY = event.clientY;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    pointer.startTime = event.timeStamp;
    element.setPointerCapture(event.pointerId);
  };

  const handleMove = (event: PointerEvent): void => {
    locate(event);
    pointer.inside = true;
    if (!pointer.down) return;
    pointer.pendingDx += event.clientX - pointer.lastX;
    pointer.pendingDy += event.clientY - pointer.lastY;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > TAP_MAX_MOVE_PX) {
      pointer.dragging = true;
    }
  };

  const release = (event: PointerEvent): void => {
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
  };

  const handleUp = (event: PointerEvent): void => {
    if (!pointer.down) return;
    locate(event);
    if (!pointer.dragging && event.timeStamp - pointer.startTime < TAP_MAX_MS) {
      pointer.clickPending = true;
      pointer.clickX = pointer.x;
      pointer.clickY = pointer.y;
    }
    pointer.down = false;
    pointer.dragging = false;
    if (event.pointerType !== 'mouse') pointer.inside = false;
    release(event);
  };

  const handleCancel = (event: PointerEvent): void => {
    pointer.down = false;
    pointer.dragging = false;
    pointer.inside = false;
    release(event);
  };

  const handleLeave = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && !pointer.down) pointer.inside = false;
  };

  element.addEventListener('pointerdown', handleDown);
  element.addEventListener('pointermove', handleMove);
  element.addEventListener('pointerup', handleUp);
  element.addEventListener('pointercancel', handleCancel);
  element.addEventListener('pointerleave', handleLeave);
  return () => {
    element.style.touchAction = previousTouchAction;
    element.removeEventListener('pointerdown', handleDown);
    element.removeEventListener('pointermove', handleMove);
    element.removeEventListener('pointerup', handleUp);
    element.removeEventListener('pointercancel', handleCancel);
    element.removeEventListener('pointerleave', handleLeave);
  };
}
