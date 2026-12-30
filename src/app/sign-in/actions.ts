"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export type SignInState = {
  error?: string;
  notice?: string;
  pending?: boolean;
};

function safeCallbackUrl(value: FormDataEntryValue | null) {
  const raw = typeof value === "string" ? value : "";
  if (raw.startsWith("/") && !raw.startsWith("//")) {
    return raw;
  }
  return "/the-message";
}

export async function credentialsSignInAction(
  _prevState: SignInState,
  formData: FormData
): Promise<SignInState> {
  const redirectTo = safeCallbackUrl(formData.get("callbackUrl"));

  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo,
    });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as AuthError & { code?: string }).code;
      if (code === "pending_device") {
        return { pending: true };
      }
      if (code === "vpn_blocked") {
        return {
          error:
            "VPN or proxy connections are not allowed. Please turn off your VPN and try again.",
        };
      }
      if (code === "access_revoked") {
        return {
          error: "This account has been revoked. Contact the administrator.",
        };
      }
      if (code === "email_not_verified") {
        return {
          error:
            "Please verify your email before signing in — check your inbox for the verification link.",
        };
      }
      return { error: "Invalid email or password." };
    }
    throw error;
  }
}
