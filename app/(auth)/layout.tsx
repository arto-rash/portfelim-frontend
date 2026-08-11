import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { GooglePreconnect } from "@/components/auth/GooglePreconnect";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-gradient-to-b from-brand-50/60 via-surface-muted to-surface-muted">
      {/* Both pages here render the Google button; this gets the connection
          open before the script is asked for. */}
      <GooglePreconnect />

      <div className="p-5">
        <Link href="/" className="inline-flex">
          <Logo />
        </Link>
      </div>
      <main className="flex flex-1 items-start justify-center px-4 pb-16">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
