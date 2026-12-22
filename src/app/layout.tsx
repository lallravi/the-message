import type { Metadata } from "next";
import { Inter, Lora, Playfair_Display } from "next/font/google";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { auth } from "@/auth";
import "./globals.css";

const bodyFont = Inter({
  variable: "--font-body",
  subsets: ["latin"],
});

const scriptureFont = Lora({
  variable: "--font-scripture",
  subsets: ["latin"],
});

const displayFont = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    noarchive: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      noarchive: true,
    },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const signedIn = Boolean(session?.user);

  return (
    <html
      lang="en"
      className={`${bodyFont.variable} ${scriptureFont.variable} ${displayFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {signedIn && <Navbar />}
        <main className="flex-1">{children}</main>
        {signedIn && <Footer />}
      </body>
    </html>
  );
}
