import { apiRequest } from "../../../shared/lib/apiClient";
import type { InviteDetail, RegisterGuestInput } from "../types";

export const inviteApi = {
  get: (token: string) =>
    apiRequest<InviteDetail>(`/api/invite/${token}/`, { auth: false }),
  register: (token: string, input: RegisterGuestInput) => {
    const form = new FormData();
    form.append("registered_name", input.registered_name);
    form.append("num_companions", String(input.num_companions));
    form.append("photo", input.photo, "capture.jpg");
    return apiRequest<{ status: string }>(`/api/invite/${token}/register/`, {
      method: "POST", body: form, auth: false,
    });
  },
};
