/**
 * Handing a fetched file to the user. On phones that can share files (iPhone,
 * iPad, Android) the system Share sheet is the "where to save" step — Save to
 * Files with a folder choice, WhatsApp, Telegram, AirDrop, Mail — so we open it
 * instead of a silent <a download> into Safari's Downloads folder. Desktops
 * keep the plain download.
 */

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  zip: "application/zip",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

const GENERIC = new Set(["", "application/octet-stream", "binary/octet-stream"]);

/** The file's type: documents by their extension; images as served. */
export function mimeFor(filename: string, served = ""): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const byExt = MIME_BY_EXT[ext];
  const type = served.split(";")[0].trim().toLowerCase();
  if (byExt && !byExt.startsWith("image/")) return byExt;
  if (!GENERIC.has(type)) return type;
  return byExt ?? "application/octet-stream";
}

type ShareNav = {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
  userActivation?: { isActive: boolean };
};

/**
 * True on phones and tablets whose Share sheet takes files. Desktop Safari and
 * Chrome can share files too, but there a plain download is what people expect.
 */
export function canShareFile(
  file: File,
  nav: ShareNav | undefined = globalNavigator(),
  touch = isTouchScreen(),
): boolean {
  if (!touch || !nav?.share || !nav.canShare) return false;
  try {
    return nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/** The Share sheet; a cancel is silent, any other failure falls back to a download. */
export async function shareFile(file: File, nav: ShareNav | undefined = globalNavigator()): Promise<void> {
  try {
    await nav!.share!({ files: [file], title: file.name });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return;
    downloadWithLink(file);
  }
}

/** The plain browser download. */
export function downloadWithLink(blob: Blob, filename = (blob as File).name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoking right away can cancel the download in Safari; give it time.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

type SheetFn = (file: File) => void;
let showSheet: SheetFn | null = null;

/** Registered by <DownloadSheet/>, mounted once in the root layout. */
export function setDownloadSheet(fn: SheetFn | null) {
  showSheet = fn;
}

/**
 * Give the user a fetched file. iOS only allows share() right after a tap,
 * and the fetch takes time — so when the tap is still "fresh" we try the Share
 * sheet straight away, and otherwise (or if the browser refuses) we show a
 * small "File is ready" sheet whose button makes that tap.
 */
export async function deliverFile(
  file: File,
  env: { nav?: ShareNav; touch?: boolean; sheet?: SheetFn | null; download?: (f: File) => void } = {},
): Promise<"shared" | "sheet" | "download"> {
  const nav = "nav" in env ? env.nav : globalNavigator();
  const sheet = "sheet" in env ? env.sheet : showSheet;
  const download = env.download ?? downloadWithLink;
  if (!sheet || !canShareFile(file, nav, env.touch ?? isTouchScreen())) {
    download(file);
    return "download";
  }
  if (nav!.userActivation?.isActive) {
    try {
      await nav!.share!({ files: [file], title: file.name });
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return "shared";
      // NotAllowedError (the tap went stale) and the like: ask for a new tap.
    }
  }
  sheet(file);
  return "sheet";
}

/** Wrap a downloaded blob as a correctly named and typed file, then deliver it. */
export function saveBlob(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: mimeFor(filename, blob.type) });
  return deliverFile(file);
}

/** A finger is the main pointer: phones and tablets. */
function isTouchScreen(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
}

function globalNavigator(): ShareNav | undefined {
  return typeof navigator === "undefined" ? undefined : (navigator as ShareNav);
}
