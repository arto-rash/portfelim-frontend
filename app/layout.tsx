import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { ConfirmProvider } from "@/components/ConfirmProvider";
import { Header } from "@/components/Header";

export const metadata: Metadata = {
  title: "FaridaAI — AI Exam Generator",
  description: "Upload your teaching material and generate editable exams in any language.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <I18nProvider>
          <ConfirmProvider>
            <AuthProvider>
              <Header />
              <main className="flex-1">{children}</main>
            </AuthProvider>
          </ConfirmProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
