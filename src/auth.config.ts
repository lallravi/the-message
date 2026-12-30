import type { NextAuthConfig } from "next-auth";

const PUBLIC_PAGE_PATHS = new Set([
  "/",
  "/sign-in",
  "/pending-approval",
  "/robots.txt",
]);

function isPublicPath(path: string) {
  if (PUBLIC_PAGE_PATHS.has(path)) return true;
  if (path.startsWith("/api/auth")) return true;
  if (path.startsWith("/api/pending-approval")) return true;
  if (path === "/api/pending-approval/complete") return true;
  if (path === "/api/register") return true;
  return false;
}

// Edge-safe subset of the Auth.js config: no Prisma adapter, no bcrypt.
// This is the only part bundled into middleware (which runs on the Edge
// runtime); the full config with the database adapter lives in `auth.ts`
// and is only ever loaded by Node.js route handlers.
export default {
  pages: {
    signIn: "/sign-in",
  },
  session: { strategy: "jwt" },
  trustHost: true,
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = (user as { role?: string }).role ?? "USER";
        token.sessionVersion =
          (user as { sessionVersion?: number }).sessionVersion ?? 0;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as string) ?? "USER";
        session.user.sessionVersion = (token.sessionVersion as number) ?? 0;
      }
      return session;
    },
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      const isLoggedIn = !!auth?.user;
      const role = auth?.user?.role;

      if (isPublicPath(path)) {
        // Never bounce /sign-in to /the-message from the JWT alone.
        // A leftover cookie can still decode while the database session
        // or device lock is no longer valid. That bounce, followed by
        // /the-message sending the visitor back to /sign-in, produced a
        // redirect loop and the iPhone "This page couldn't load" screen.
        return true;
      }

      if (
        path === "/sign-up" ||
        path.startsWith("/sign-up/") ||
        path === "/forgot-password" ||
        path.startsWith("/forgot-password/") ||
        path === "/reset-password" ||
        path.startsWith("/reset-password/")
      ) {
        return Response.redirect(new URL("/sign-in", request.nextUrl));
      }

      if (path.startsWith("/uploads")) {
        if (!isLoggedIn) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        return Response.json({ error: "Not found" }, { status: 404 });
      }

      if (!isLoggedIn) {
        if (path.startsWith("/api/")) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const signInUrl = new URL("/sign-in", request.nextUrl);
        signInUrl.searchParams.set("callbackUrl", path);
        return Response.redirect(signInUrl);
      }

      if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
        if (role !== "ADMIN") {
          if (path.startsWith("/api/")) {
            return Response.json({ error: "Forbidden" }, { status: 403 });
          }
          return Response.redirect(new URL("/the-message", request.nextUrl));
        }
      }

      return true;
    },
  },
} satisfies NextAuthConfig;
