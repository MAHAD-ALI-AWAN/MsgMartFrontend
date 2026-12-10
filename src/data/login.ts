import { apiClient } from "@/lib/api";

export interface CountryOption {
  code: string;
  dialCode: string;
  name: string;
  flag: string;
}

export interface LoginPageData {
  countries: CountryOption[];
  defaultCountryCode: string;
  otpLength: number;
  resendSeconds: number;
  securityNotes: string[];
}

export const LOGIN_DUMMY_DATA: LoginPageData = {
  defaultCountryCode: "PK",
  otpLength: 6,
  resendSeconds: 30,
  countries: [
    { code: "PK", dialCode: "+92", name: "Pakistan", flag: "🇵🇰" },
    { code: "AE", dialCode: "+971", name: "UAE", flag: "🇦🇪" },
    { code: "SA", dialCode: "+966", name: "Saudi Arabia", flag: "🇸🇦" },
    { code: "GB", dialCode: "+44", name: "United Kingdom", flag: "🇬🇧" },
    { code: "US", dialCode: "+1", name: "United States", flag: "🇺🇸" },
  ],
  securityNotes: [
    "Instant verification code — no password to remember",
    "Syncs your active chat deals, cart & order threads",
  ],
};

/**
 * The full number from the country box and what was typed, or null when it is not a phone number.
 * A whole number typed or pasted with + or 00 wins over the country box.
 */
export function fullPhoneOf(dialCode: string, typed: string): string | null {
  const value = typed.trim();
  // Letters are refused, not silently dropped.
  if (!/^\+?[\d\s().-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, "");
  if (digits.length < 7) return null;
  let full: string;
  if (value.startsWith("+")) full = `+${digits}`;
  else if (digits.startsWith("00")) full = `+${digits.slice(2)}`;
  else if (dialCode === "+92" && /^92\d{10}$/.test(digits)) full = `+${digits}`;
  else full = `${dialCode}${digits}`;
  // 0311... and 311... are the same Pakistani number.
  full = full.replace(/^\+920+/, "+92");
  return /^\+\d{8,15}$/.test(full) ? full : null;
}

// Frontend API wrapper for backend OTP authentication.
export async function requestLoginOtp(fullPhone: string): Promise<{
  sent: boolean;
  message: string;
  developmentOtp?: string;
}> {
  try {
    return await apiClient.post<{ sent: boolean; message: string; developmentOtp?: string }>("/auth/send-otp", {
      phone: fullPhone,
    });
  } catch (error) {
    return {
      sent: false,
      message: error instanceof Error ? error.message : "Could not send verification code.",
    };
  }
}

// Frontend API wrapper for backend OTP authentication.
export async function verifyLoginOtp(
  fullPhone: string,
  otp: string
): Promise<{
  verified: boolean;
  message: string;
  accessToken?: string;
  user?: { id: number; phone: string };
}> {
  try {
    const result = await apiClient.post<{
      accessToken: string;
      user: { id: number; phone: string };
    }>("/auth/verify-otp", { phone: fullPhone, otp });
    return {
      verified: true,
      message: "Signed in successfully. Redirecting to your chats...",
      accessToken: result.accessToken,
      user: result.user,
    };
  } catch (error) {
    return {
      verified: false,
      message: error instanceof Error ? error.message : "Invalid verification code.",
    };
  }
}