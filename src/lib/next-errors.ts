export function rethrowIfNextInternal(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    (error.digest === "DYNAMIC_SERVER_USAGE" ||
      error.digest.startsWith("NEXT_REDIRECT") ||
      error.digest.startsWith("NEXT_NOT_FOUND"))
  ) {
    throw error;
  }
}
