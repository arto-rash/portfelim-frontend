import type { Metadata } from "next";
import { LegalDocClient } from "@/components/site/LegalDocClient";

export const metadata: Metadata = {
  title: "Terms of Use – Portfelim",
  description:
    "The terms that govern your use of Portfelim — the AI teaching platform for teachers, students, and organizations.",
};

export default function TermsOfUsePage() {
  return <LegalDocClient which="terms" />;
}
