import type { MetadataRoute } from "next";

/**
 * Installable-app metadata. The app is the half of the product people return to
 * daily, so it is the half worth having on a home screen.
 *
 * Two icon purposes, because Android composites them differently: `any` gets
 * the rounded violet tile, `maskable` gets the full-bleed square that the
 * launcher then clips to whatever shape the device uses. Shipping only the
 * rounded tile as maskable would double-round it and shave the mark.
 *
 * Colours are the brand violet from logo-assets/README.md, not the indigo of
 * the UI tokens — this is chrome around the mark, so it matches the mark.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Portfelim",
    short_name: "Portfelim",
    description:
      "Build your teaching profile, find jobs, manage lessons and generate AI exams – everything a teacher's career needs in one place.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#4F36DD",
    icons: [
      { src: "/brand/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/brand/app-icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
