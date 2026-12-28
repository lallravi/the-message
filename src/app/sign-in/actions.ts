"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export type SignInState = {
  error?: string;
  notice?: string;
};

export async function credentialsSignInAction(
  _prevState: SignInState,
  formData: FormData
): Promise<SignInState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/the-message",
    });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as AuthError & { code?: string }).code;
      if (code === "pending_device") {
        return {
          notice:
            "This device is pending administrator approval. The administrator has been notified.",
        };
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
