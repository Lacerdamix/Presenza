export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="py-8 text-center">
      <p className="text-red-600">{message}</p>
      {onRetry && (
        <button className="mt-2 underline" onClick={onRetry}>Tentar novamente</button>
      )}
    </div>
  );
}
