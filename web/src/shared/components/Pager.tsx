import { Button } from "./Button";

export function Pager({ hasPrevious, hasNext, onPrevious, onNext }: {
  hasPrevious: boolean; hasNext: boolean; onPrevious: () => void; onNext: () => void;
}) {
  if (!hasPrevious && !hasNext) return null;
  return (
    <div className="flex justify-center gap-2">
      <Button type="button" disabled={!hasPrevious} onClick={onPrevious}>Anterior</Button>
      <Button type="button" disabled={!hasNext} onClick={onNext}>Próxima</Button>
    </div>
  );
}
