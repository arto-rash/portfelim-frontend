import type { Metadata } from "next";
import { LegalDocClient } from "@/components/site/LegalDocClient";

export const metadata: Metadata = {
  title: "Privacy Policy – Portfelim",
  description:
    "How Portfelim collects, uses, shares, and protects the personal data of teachers, students, and organizations who use the platform.",
};

export default function PrivacyPolicyPage() {
  return <LegalDocClient which="privacy" />;
}
