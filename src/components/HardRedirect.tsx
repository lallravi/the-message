"use client";

import { useEffect } from "react";

export default function HardRedirect({ href }: { href: string }) {
  useEffect(() => {
    window.location.replace(href);
  }, [href]);

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center sm:px-6">
      <p className="text-sm text-foreground/70">Continuing…</p>
      <p className="mt-4">
        <a href={href} className="text-sm font-medium text-accent underline">
          Tap here if you are not redirected
        </a>
      </p>
    </div>
  );
}
