"use client";

import { useEffect, useState } from "react";
import { FileArchive, FileImage, FileSpreadsheet, FileText, Share } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { setDownloadSheet, shareFile } from "@/lib/download";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

const KINDS: Record<string, string> = { pdf: "PDF", docx: "Word", xlsx: "Excel", zip: "ZIP" };

function kindOf(file: File) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return KINDS[ext] ?? ext.toUpperCase();
}

function FileIcon({ file }: { file: File }) {
  if (file.type.startsWith("image/")) return <FileImage size={22} />;
  if (file.type.includes("spreadsheet")) return <FileSpreadsheet size={22} />;
  if (file.type === "application/zip") return <FileArchive size={22} />;
  return <FileText size={22} />;
}

function sizeLabel(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * "File is ready" — on phones the download ends here, and the button opens the
 * system Share sheet (Save to Files, WhatsApp, AirDrop…). iOS needs that fresh
 * tap: by the time the file arrives, the original one has gone stale.
 * Mounted once in the root layout; lib/download.ts opens it.
 */
export function DownloadSheet() {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    setDownloadSheet(setFile);
    return () => setDownloadSheet(null);
  }, []);

  function share() {
    if (!file) return;
    // share() must start inside the tap, before any state update re-renders.
    void shareFile(file);
    setFile(null);
  }

  return (
    <Modal open={file !== null} onClose={() => setFile(null)} size="sm" zIndex={70}>
      {file && (
        <>
          <h2 className="font-display text-base font-bold text-ink">{t("file_ready_title")}</h2>
          <div className="mt-3 flex items-center gap-3 rounded-[var(--radius-control)] border border-line bg-surface-subtle p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
              <FileIcon file={file} />
            </span>
            <div className="min-w-0">
              <p className="break-words text-sm font-medium text-ink">{file.name}</p>
              <p className="text-xs text-ink-muted">
                {kindOf(file)} · {sizeLabel(file.size)}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm text-ink-secondary">{t("file_ready_hint")}</p>
          <div className="mt-5 flex flex-col gap-2">
            <Button size="lg" iconLeft={<Share size={18} />} onClick={share} className="w-full">
              {t("file_ready_share")}
            </Button>
            <Button variant="ghost" onClick={() => setFile(null)} className="w-full">
              {t("close")}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
