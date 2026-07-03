type ToastKind = "success" | "error";
export interface ToastItem { id: number; kind: ToastKind; message: string; }
type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
const listeners = new Set<Listener>();
let nextId = 1;

function emit(): void { listeners.forEach((l) => l([...items])); }
function push(kind: ToastKind, message: string): void {
  const item = { id: nextId++, kind, message };
  items = [...items, item];
  emit();
  setTimeout(() => { items = items.filter((i) => i.id !== item.id); emit(); }, 4000);
}

export const toast = {
  success: (m: string) => push("success", m),
  error: (m: string) => push("error", m),
};
export function subscribe(l: Listener): () => void {
  listeners.add(l); l([...items]);
  return () => listeners.delete(l);
}
