import { test } from "node:test";
import assert from "node:assert/strict";
import { canShareFile, deliverFile, mimeFor, shareFile } from "./download";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

test("documents are typed by their extension, whatever the server said", () => {
  assert.equal(mimeFor("Kəsrlər-test.pdf", "application/octet-stream"), "application/pdf");
  assert.equal(mimeFor("a.DOCX", ""), DOCX);
  assert.equal(mimeFor("nəticələr.xlsx", "application/octet-stream"), XLSX);
  assert.equal(mimeFor("variants.zip"), "application/zip");
});

test("images keep the served type", () => {
  assert.equal(mimeFor("cert.jpg", "image/png"), "image/png");
  assert.equal(mimeFor("cert.png", "image/png; charset=binary"), "image/png");
  assert.equal(mimeFor("cert.jpeg", ""), "image/jpeg");
  assert.equal(mimeFor("cert", "image/webp"), "image/webp");
  assert.equal(mimeFor("unknown.bin", ""), "application/octet-stream");
});

const file = () => new File(["x"], "Kəsrlər — 6-cı sinif-test.pdf", { type: "application/pdf" });

function phone(opts: { active?: boolean; share?: (d: ShareData) => Promise<void> } = {}) {
  const calls: ShareData[] = [];
  return {
    calls,
    nav: {
      canShare: (d: ShareData) => !!d.files?.length,
      share: async (d: ShareData) => {
        calls.push(d);
        await opts.share?.(d);
      },
      userActivation: { isActive: !!opts.active },
    },
  };
}

test("desktops (no file sharing) download as before", async () => {
  const downloaded: File[] = [];
  const desktop = { canShare: () => false, share: async () => {} };
  assert.equal(canShareFile(file(), desktop, false), false);
  assert.equal(canShareFile(file(), {}, true), false);
  // Desktop Safari can share files, but a desktop keeps the plain download.
  assert.equal(canShareFile(file(), phone().nav, false), false);
  assert.equal(canShareFile(file(), phone().nav, true), true);
  const how = await deliverFile(file(), { nav: desktop, touch: false, sheet: () => assert.fail(), download: (f) => downloaded.push(f) });
  assert.equal(how, "download");
  assert.equal(downloaded.length, 1);
});

test("a phone after a slow fetch gets the 'file is ready' sheet", async () => {
  const p = phone();
  const shown: File[] = [];
  const how = await deliverFile(file(), { nav: p.nav, touch: true, sheet: (f) => shown.push(f), download: () => assert.fail() });
  assert.equal(how, "sheet");
  assert.equal(shown[0].name, "Kəsrlər — 6-cı sinif-test.pdf");
  assert.equal(p.calls.length, 0);
});

test("a phone with the tap still fresh goes straight to the Share sheet", async () => {
  const p = phone({ active: true });
  const how = await deliverFile(file(), { nav: p.nav, touch: true, sheet: () => assert.fail(), download: () => assert.fail() });
  assert.equal(how, "shared");
  const shared = p.calls[0].files![0];
  assert.equal(shared.name, "Kəsrlər — 6-cı sinif-test.pdf");
  assert.equal(shared.type, "application/pdf");
});

test("a refused direct share falls back to the sheet", async () => {
  const refuse = async () => {
    throw Object.assign(new Error("no"), { name: "NotAllowedError" });
  };
  const p = phone({ active: true, share: refuse });
  let shown = 0;
  const how = await deliverFile(file(), { nav: p.nav, touch: true, sheet: () => shown++, download: () => assert.fail() });
  assert.equal(how, "sheet");
  assert.equal(shown, 1);
});

test("without the sheet mounted, phones still download", async () => {
  let downloaded = 0;
  await deliverFile(file(), { nav: phone().nav, touch: true, sheet: null, download: () => downloaded++ });
  assert.equal(downloaded, 1);
});

test("cancelling the Share sheet is silent", async () => {
  const cancel = async () => {
    throw Object.assign(new Error("cancel"), { name: "AbortError" });
  };
  const p = phone({ share: cancel });
  await shareFile(file(), p.nav); // would throw on the missing document if it fell back
  assert.equal(p.calls.length, 1);
});
