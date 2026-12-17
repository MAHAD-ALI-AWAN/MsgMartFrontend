import { api, apiClient } from "@/lib/api";

export const USERNAME_HINT = "3-24 letters, numbers, dots or underscores";

export function isValidUsername(value: string): boolean {
  return /^[a-zA-Z0-9._]{3,24}$/.test(value.trim());
}

interface LoginResult {
  needsCode: boolean;
  message: string;
  developmentCode?: string;
}

/** Tried first on submit. A 404 means no account has this username. */
export async function usernameLogin(username: string, password: string, replaceOther = false): Promise<
  { ok: true; result: LoginResult } | { ok: false; noAccount: true } | { ok: false; noAccount: false; message: string; elsewhere?: boolean }
> {
  try {
    const result = await api<LoginResult>("/auth/login", { method: "POST", body: { username, password, ...(replaceOther ? { replaceOther } : {}) } });
    return { ok: true, result };
  } catch (error) {
    const status = (error as Error & { status?: number }).status;
    if (status === 404) return { ok: false, noAccount: true };
    // 409: the account is signed in on another phone.
    return { ok: false, noAccount: false, elsewhere: status === 409, message: error instanceof Error ? error.message : "Could not sign in." };
  }
}

export async function usernameSignup(
  username: string,
  password: string,
  email: string,
): Promise<{ sent: boolean; message: string; developmentCode?: string }> {
  try {
    const result = await apiClient.post<LoginResult>("/auth/signup", { username, password, email });
    return { sent: result.needsCode, message: result.message, developmentCode: result.developmentCode };
  } catch (error) {
    return { sent: false, message: error instanceof Error ? error.message : "Could not create the account." };
  }
}

export async function verifyLoginCode(
  username: string,
  code: string,
  replaceOther = false,
): Promise<{
  verified: boolean;
  message: string;
  accessToken?: string;
  user?: { id: number; username: string; email: string; phone: string; phoneSet: boolean };
}> {
  try {
    const result = await apiClient.post<{
      accessToken: string;
      user: { id: number; username: string; email: string; phone: string; phoneSet: boolean };
    }>("/auth/login/verify", { username, code, ...(replaceOther ? { replaceOther } : {}) });
    return { verified: true, message: "Signed in successfully.", accessToken: result.accessToken, user: result.user };
  } catch (error) {
    return { verified: false, message: error instanceof Error ? error.message : "Invalid code." };
  }
}

/** Adds or replaces the signed-in buyer's own phone number. */
export async function addPhone(phone: string, token: string): Promise<{ ok: boolean; message: string; phone?: string }> {
  try {
    const result = await apiClient.post<{ phone: string; phoneSet: boolean }>("/auth/phone", { phone }, token);
    return { ok: true, message: "Phone number saved.", phone: result.phone };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not save that number." };
  }
}
