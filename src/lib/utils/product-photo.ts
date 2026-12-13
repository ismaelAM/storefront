// These recovered supplier files say that the manufacturer photo is pending.
// Match the files rather than the products so replacement photos work immediately.
const SUPPLIER_PHOTO_PLACEHOLDERS = new Set([
  "recovery-1b1a0e577486da4267c9c49f.webp",
  "recovery-158769b785a39c03551b191e.webp",
  "recovery-dee9673ca7ee301c6276b342.webp",
  "recovery-e7af895050c21f79ae555bfd.webp",
  "recovery-1313d298adb0f25718fbce10.webp",
  "recovery-380e9064677649eab655a823.webp",
  "recovery-ea62bb400bdd90e9aa414148.webp",
  "recovery-3a5f4c5c181d39b8889346c9.webp",
]);

export function isSupplierPhotoPlaceholder(src?: string | null): boolean {
  if (!src) return false;
  const image = src.startsWith("/_next/image?")
    ? new URLSearchParams(src.slice("/_next/image?".length)).get("url")
    : src;
  const filename = image?.split(/[?#]/, 1)[0].split("/").at(-1);
  return Boolean(filename && SUPPLIER_PHOTO_PLACEHOLDERS.has(filename));
}
