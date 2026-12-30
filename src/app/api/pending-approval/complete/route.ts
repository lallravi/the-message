import { NextResponse } from "next/server";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export async function GET(request: Request) {
  try {
    await signIn("approved-device", {
      redirectTo: "/the-message",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.redirect(new URL("/pending-approval", request.url));
    }
    throw error;
  }

  return NextResponse.redirect(new URL("/the-message", request.url));
}
