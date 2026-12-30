import type { Metadata } from "next";
import HardRedirect from "@/components/HardRedirect";
import { auth } from "@/auth";
import { rethrowIfNextInternal } from "@/lib/next-errors";
import { readPendingLoginCookie } from "@/lib/pending-login";
import SignInForm from "./SignInForm";

export const metadata: Metadata = {
  title: "Members Only Sign In",
  description: "Sign in with the email and password issued by the admin.",
};

function safeCallbackUrl(value: string | undefined) {
  if (value && value.startsWith("/") && !value.startsWith("//")) {
    return value;
  }
  return "/the-message";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{
    verified?: string;
    error?: string;
    callbackUrl?: string;
  }>;
}) {
  const params = await searchParams;
  const callbackUrl = safeCallbackUrl(params.callbackUrl);

  let session = null;
  try {
    session = await auth();
  } catch (error) {
    rethrowIfNextInternal(error);
    console.error("Failed to read session on /sign-in", error);
  }
  if (session?.user) {
    return <HardRedirect href={callbackUrl} />;
  }

  let pendingUserId: string | null = null;
  try {
    pendingUserId = await readPendingLoginCookie();
  } catch (error) {
    rethrowIfNextInternal(error);
    console.error("Failed to read pending login on /sign-in", error);
  }
  if (pendingUserId) {
    return <HardRedirect href="/pending-approval" />;
  }

  const showError =
    params.error === "invalid_token" || params.error === "AccessDenied";

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6">
      <h1 className="font-serif text-3xl font-bold text-foreground">
        Members Only Sign In
      </h1>
      <p className="mt-2 text-sm text-foreground/70">
        Sign in with the email and password given to you by the admin.
      </p>

      {showError && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Invalid email or password.
        </p>
      )}

      <div className="mt-8">
        <SignInForm callbackUrl={callbackUrl} />
      </div>
    </div>
  );
}
