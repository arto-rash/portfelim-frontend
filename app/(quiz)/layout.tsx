import { LanguageSelector } from "@/components/LanguageSelector";
import { Logo } from "@/components/brand/Logo";

/**
 * A student taking a test sees the test and nothing else: the logo and the
 * language of the buttons on a thin bar, no site menu, footer or chat button.
 */
export default function QuizLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
          <Logo />
          <LanguageSelector />
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </>
  );
}
