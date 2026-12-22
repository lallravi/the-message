import type { Metadata } from "next";
import SignInForm from "./SignInForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in",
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
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-4 py-16">
      {showError && (
        <p className="mb-4 text-sm text-red-700" role="alert">
          Invalid email or password.
        </p>
      )}
      <SignInForm />
    </div>
  );
}
