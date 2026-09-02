import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { GooglePreconnect } from "@/components/auth/GooglePreconnect";
import { LanguageSelector } from "@/components/LanguageSelector";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-gradient-to-b from-brand-50/60 via-surface-muted to-surface-muted">
      {/* Both pages here render the Google button; this gets the connection
          open before the script is asked for. */}
      <GooglePreconnect />

      {/* The selector belongs here specifically: signing in is the one place
          with no app shell and no nav, so without it a device whose stored
          language is wrong has no way to change it until after login. */}
      <div className="flex items-center justify-between gap-3 p-5">
        <Link href="/" className="inline-flex">
          <Logo />
        </Link>
        <LanguageSelector />
      </div>
      <main className="flex flex-1 items-start justify-center px-4 pb-16">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
