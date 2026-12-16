// Image formats an admin may upload, recognised by the first bytes of the file
// (its "magic number"), not by its name or the type the browser reports: both
// of those come from the uploader and can say anything.
//
// SVG is deliberately not allowed. It's text that can contain <script>, and a
// file served from the shop's own address could run that script in the shop.
export type ImageType = { extension: 'png' | 'jpg' | 'webp'; mimeType: string };

export function detectImageType(file: Buffer): ImageType | null {
  const startsWith = (bytes: number[], offset = 0) =>
    bytes.every((byte, index) => file[offset + index] === byte);

  // \x89 P N G \r \n \x1a \n
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { extension: 'png', mimeType: 'image/png' };
  }
  if (startsWith([0xff, 0xd8, 0xff])) {
    return { extension: 'jpg', mimeType: 'image/jpeg' };
  }
  // "RIFF", 4 bytes of size, "WEBP"
  if (
    startsWith([0x52, 0x49, 0x46, 0x46]) &&
    startsWith([0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { extension: 'webp', mimeType: 'image/webp' };
  }
  return null;
}
