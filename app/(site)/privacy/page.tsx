import type { Metadata } from "next";
import { LegalDocClient } from "@/components/site/LegalDocClient";

export const metadata: Metadata = {
  title: "Məxfilik siyasəti – Jabish",
  description:
    "Jabish müəllim, şagird və təşkilatların şəxsi məlumatlarını necə toplayır, istifadə edir və qoruyur.",
};

export default function PrivacyPolicyPage() {
  return <LegalDocClient which="privacy" />;
}
