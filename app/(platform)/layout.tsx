import { AdaptiveFrame } from "@/components/shell/AdaptiveFrame";

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return <AdaptiveFrame>{children}</AdaptiveFrame>;
}
