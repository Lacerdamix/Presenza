import { isApiError } from "../types/apiError";

const MESSAGES: Record<number, string> = {
  0: "Falha de conexão. Verifique sua internet e tente novamente.",
  400: "Dados inválidos. Confira as informações e tente de novo.",
  401: "Sua sessão expirou. Entre novamente.",
  403: "Você não tem permissão para isso.",
  404: "Não encontrado.",
  409: "Esta ação já foi finalizada.",
  422: "Dados inválidos. Confira as informações e tente de novo.",
  500: "Erro no servidor. Tente novamente em instantes.",
};

export function mapApiError(error: unknown): string {
  if (isApiError(error)) {
    return MESSAGES[error.status] ?? "Ocorreu um erro. Tente novamente.";
  }
  return "Ocorreu um erro. Tente novamente.";
}
