import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { Skeleton } from "../../../shared/components/Skeleton";
import { ErrorState } from "../../../shared/components/ErrorState";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { isApiError } from "../../../shared/types/apiError";
import { queryKeys } from "../../../shared/lib/queryKeys";
import { inviteApi } from "../api/inviteApi";
import { RegistrationForm, type RegistrationSubmit } from "../components/RegistrationForm";

export function InvitePage() {
  const { token } = useParams();
  const inviteToken = token ?? "";
  const query = useQuery({
    queryKey: queryKeys.invite.detail(inviteToken),
    queryFn: () => inviteApi.get(inviteToken),
  });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(data: RegistrationSubmit): Promise<void> {
    setSubmitting(true); setMessage(null);
    try {
      await inviteApi.register(inviteToken, data);
      setDone(true);
    } catch (err) {
      if (isApiError(err) && err.status === 400) setMessage("Não detectamos um rosto na foto. Tente novamente.");
      else if (isApiError(err) && err.status === 409) setMessage("Este convite já foi finalizado.");
      else if (isApiError(err) && err.status === 503) setMessage("Cadastro temporariamente indisponível. Tente em instantes.");
      else setMessage(mapApiError(err));
    } finally { setSubmitting(false); }
  }

  if (query.isLoading) return <Skeleton className="h-40 w-full" />;
  if (query.isError) return <ErrorState message={mapApiError(query.error)} onRetry={() => query.refetch()} />;
  const invite = query.data!;

  if (done) return <p className="mt-8 text-center text-emerald-700">Cadastro enviado! Aguarde a aprovação do anfitrião.</p>;
  if (invite.status === "approved" || invite.status === "rejected")
    return <p className="mt-8 text-center text-slate-600">Este convite já foi finalizado ({invite.status}).</p>;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">{invite.event_name}</h1>
        <p className="text-slate-600">Olá, {invite.guest_name}! Confirme sua presença.</p>
      </div>
      {message && <p className="text-red-600">{message}</p>}
      <RegistrationForm onSubmit={submit} submitting={submitting} />
    </div>
  );
}
