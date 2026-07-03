const ACCESS = "presenza.access";
const REFRESH = "presenza.refresh";

export const tokenStorage = {
  getAccess: (): string | null => localStorage.getItem(ACCESS),
  getRefresh: (): string | null => localStorage.getItem(REFRESH),
  setTokens: (access: string, refresh: string): void => {
    localStorage.setItem(ACCESS, access);
    localStorage.setItem(REFRESH, refresh);
  },
  clear: (): void => {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};
