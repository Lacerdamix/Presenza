import type { GuestStatus } from "../types";

const OPTIONS: { value: "" | GuestStatus; label: string }[] = [
  { value: "", label: "Todos" }, { value: "invited", label: "Convidados" },
  { value: "registered", label: "Cadastrados" }, { value: "approved", label: "Aprovados" },
  { value: "rejected", label: "Rejeitados" },
];

export function GuestFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select aria-label="Filtrar por status" className="rounded border p-2" value={value}
      onChange={(e) => onChange(e.target.value)}>
      {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
