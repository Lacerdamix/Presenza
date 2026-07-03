export interface InviteMessageInput {
  guestName: string;
  eventName: string;
  inviteUrl: string;
}

export function buildInviteMessage({ guestName, eventName, inviteUrl }: InviteMessageInput): string {
  return (
    `Olá, ${guestName}! Você foi convidado(a) para ${eventName}. ` +
    `Confirme sua presença e faça seu cadastro aqui: ${inviteUrl}`
  );
}
