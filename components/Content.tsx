"use client";

import "katex/dist/katex.min.css";
import { useEffect, useState } from "react";
import { renderContentToHtml } from "@/lib/examMarkup";

/** Renders stored exam content (HTML or markup, with equations) read-only. Client-only to avoid SSR/DOMParser issues. */
export function Content({ source, className }: { source: string; className?: string }) {
  const [html, setHtml] = useState("");
  useEffect(() => setHtml(renderContentToHtml(source)), [source]);
  return <span className={`fa-content ${className ?? ""}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
