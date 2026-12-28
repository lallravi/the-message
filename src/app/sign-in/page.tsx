import type { Metadata } from "next";
import SignInForm from "./SignInForm";

export const metadata: Metadata = {
  title: "Members Only Sign In",
  description: "Sign in with the email and password issued by the admin.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string; error?: string }>;
}) {
  const params = await searchParams;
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
        <SignInForm />
      </div>
    </div>
  );
}
