/**
 * Global WebGL canvas budget. Phones (lite tier) may keep ONE canvas alive at a time: a scene asks for a
 * slot, mounts only when granted, and gives it back on unmount so the next scene can take over.
 */

type Listener = () => void;

const owners = new Set<string>();
const listeners = new Set<Listener>();

export const PHONE_CANVAS_LIMIT = 1;
export const UNLIMITED_CANVASES = Number.POSITIVE_INFINITY;
/** Let the previous renderer finish tearing down (forceContextLoss) before the next one boots. */
export const SLOT_HANDOVER_MS = 250;

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function acquireCanvasSlot(id: string, limit: number): boolean {
  if (owners.has(id)) return true;
  if (owners.size >= limit) return false;
  owners.add(id);
  return true;
}

export function releaseCanvasSlot(id: string): void {
  if (owners.delete(id)) emit();
}

export function subscribeCanvasSlots(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
