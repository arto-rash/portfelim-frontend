"use client";

import { Hero, FinalCta } from "@/components/marketing/Hero";
import { RoleSections } from "@/components/marketing/RoleSections";
import { FeatureBento } from "@/components/marketing/FeatureBento";

export default function Home() {
  return (
    <div>
      <Hero />
      <FeatureBento />
      <RoleSections />
      <FinalCta />
    </div>
  );
}
