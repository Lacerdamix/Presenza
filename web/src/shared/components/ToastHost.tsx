import { useEffect, useState } from "react";
import { subscribe, type ToastItem } from "./toast";

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribe(setItems), []);
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`rounded px-4 py-2 text-white shadow ${t.kind === "success" ? "bg-emerald-600" : "bg-red-600"}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
