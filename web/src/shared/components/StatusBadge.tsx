const LABELS: Record<string, { text: string; cls: string }> = {
  invited: { text: "Convidado", cls: "bg-slate-200 text-slate-700" },
  registered: { text: "Cadastrado", cls: "bg-amber-200 text-amber-800" },
  approved: { text: "Aprovado", cls: "bg-emerald-200 text-emerald-800" },
  rejected: { text: "Rejeitado", cls: "bg-red-200 text-red-800" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = LABELS[status] ?? { text: status, cls: "bg-slate-200 text-slate-700" };
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.text}</span>;
}
