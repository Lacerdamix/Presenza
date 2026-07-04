import { apiRequest } from "../../../shared/lib/apiClient";
import type { LoginRequest, LoginResponse, RegisterRequest, Host } from "../types";

export const authApi = {
  login: (body: LoginRequest) =>
    apiRequest<LoginResponse>("/api/auth/token/", { method: "POST", json: body, auth: false }),
  register: (body: RegisterRequest) =>
    apiRequest<Host>("/api/auth/register/", { method: "POST", json: body, auth: false }),
};
