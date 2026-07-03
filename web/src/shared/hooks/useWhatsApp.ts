import { useCallback } from "react";

export function useWhatsApp(): { open: (phone: string, message: string) => void } {
  const open = useCallback((phone: string, message: string): void => {
    const digits = phone.replace(/\D/g, "");
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);
  return { open };
}
