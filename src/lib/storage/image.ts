import "server-only";
import sharp from "sharp";

/**
 * Re-encodes every image: strips EXIF (location, camera), applies orientation,
 * and caps dimensions. Re-encoding also destroys payloads hidden in image data.
 * Photos get a 600px profile version and a 160px thumbnail, both WebP.
 */

const MAX_PIXELS = 40_000_000; // refuse decompression bombs before decoding

export async function processImage(input: Buffer): Promise<{
  profile: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
}> {
  const base = () =>
    sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" }).rotate(); // rotate() applies EXIF orientation

  const meta = await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata();
  const profile = await base()
    .resize({ width: 600, height: 600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer(); // sharp drops metadata unless withMetadata() is called
  const thumb = await base()
    .resize({ width: 160, height: 160, fit: "cover" })
    .webp({ quality: 75 })
    .toBuffer();

  return { profile, thumb, width: meta.width ?? 0, height: meta.height ?? 0 };
}

/** A sanitised single image for non-photo uploads (documents, assets): max 2000px. */
export async function sanitiseImage(input: Buffer): Promise<Buffer> {
  return sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" })
    .rotate()
    .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88 })
    .toBuffer();
}
