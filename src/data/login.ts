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
  demoPhone: string;
  demoOtp: string;
  otpLength: number;
  resendSeconds: number;
  securityNotes: string[];
}

export const LOGIN_DUMMY_DATA: LoginPageData = {
  defaultCountryCode: "PK",
  demoPhone: "3001234567",
  demoOtp: "482910",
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