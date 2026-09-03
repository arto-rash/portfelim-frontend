import type { Metadata } from "next";
import { LegalDocClient } from "@/components/site/LegalDocClient";

export const metadata: Metadata = {
  title: "İstifadə şərtləri – Jabish",
  description:
    "Jabish platformasından istifadə qaydaları – müəllim, şagird və təşkilatlar üçün AI tədris platforması.",
};

export default function TermsOfUsePage() {
  return <LegalDocClient which="terms" />;
}
