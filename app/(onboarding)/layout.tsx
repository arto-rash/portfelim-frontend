import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

/**
 * Deliberately without the app shell.
 *
 * A wizard should not compete with the sidebar it is preparing you to use — the
 * navigation is a set of exits from the one thing this screen is asking you to
 * do. Just the mark and the work.
 */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface-muted">
      <div className="p-5">
        <Link href="/dashboard" className="inline-flex">
          <Logo />
        </Link>
      </div>
      <main className="flex flex-1 justify-center px-4 pb-16">
        <div className="w-full max-w-xl">{children}</div>
      </main>
    </div>
  );
}
