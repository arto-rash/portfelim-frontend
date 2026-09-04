import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { ConfirmProvider } from "@/components/ConfirmProvider";
import { MotionProvider } from "@/components/ui/motion";
import { AnalyticsMount } from "@/components/analytics/AnalyticsMount";

const inter = Inter({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-manrope",
  display: "swap",
});

// Azerbaijani, like the rest of the product: this is what the tab, the
// share card and the first paint say, and az is the home language.
// (Metadata is static — it cannot follow the per-user UI language,
// which lives in localStorage and is unknown at render time.)
const TITLE = "Jabish – müəllim kabineti";
const DESCRIPTION =
  "Profil yaradın, iş elanlarına baxın və imtahan, ev tapşırığı, dərs materiallarını AI ilə hazırlayın – müəllim işi üçün lazım olan hər şey bir yerdə.";

export const metadata: Metadata = {
  // The app/opengraph-image.png convention emits a relative URL, and og:image
  // has to be absolute to survive a scrape. Vercel exposes the production host
  // without a scheme; the literal is the fallback for everywhere else.
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : "https://app.jabish.az"),
  ),
  title: TITLE,
  description: DESCRIPTION,
  // Without an openGraph block Next emits the image but no og:title/description,
  // which renders as a bare card with the URL as its heading.
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: "Jabish",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="az" className={`h-full antialiased ${inter.variable} ${manrope.variable}`}>
      <body className="min-h-full flex flex-col">
        <I18nProvider>
          <MotionProvider>
            <ConfirmProvider>
              <AuthProvider>
                <AnalyticsMount />
                {children}
              </AuthProvider>
            </ConfirmProvider>
          </MotionProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
