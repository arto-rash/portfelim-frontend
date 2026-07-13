"use client";

import { Hero, FinalCta } from "@/components/marketing/Hero";
import { FeatureBento } from "@/components/marketing/FeatureBento";

// RoleSections (teachers / qurums / students marketing) is dormant with the
// AI-first relaunch — the component stays in components/marketing.
export default function Home() {
  return (
    <div>
      <Hero />
      <FeatureBento />
      <FinalCta />
    </div>
  );
}
