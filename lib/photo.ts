"use client";

/**
 * A photo from the phone, made light for sending: no larger than `max` on its
 * long side, as a JPEG. Phones take 12-megapixel pictures; handwriting reads
 * just as well at a sixth of that, and the upload is quick on a school's Wi-Fi.
 */
export async function shrinkPhoto(file: Blob, max = 2000): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * k);
    canvas.height = Math.round(bitmap.height * k);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.85));
  } catch {
    // A format the browser cannot draw (some HEIC): send it as it is; the server shrinks it.
    return file;
  }
}
