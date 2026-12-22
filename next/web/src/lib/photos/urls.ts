// Album and photo lists carry signed R2 URLs for the grid sizes (withUrls in server/api.mjs). Pictures
// load from those directly; /api/image/<id>/<size> is the fallback, one server call per picture.
type Urls = Record<string, string>;
type WithUrls = { id: string; urls?: Urls };
export type UrlPayload = { images?: WithUrls[]; children?: { cover_images?: WithUrls[] }[] };

const known = new Map<string, Urls>();
// The server signs for 24 h; stop an hour early so a slow page never starts on a dying URL.
const USABLE_MS = 23 * 3600 * 1000;

function usable(url: string) {
  const m = url.match(/X-Amz-Date=(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/);
  if (!m) return true; // local development files are not signed
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  return Date.now() - Date.UTC(y, mo - 1, d, h, mi, s) < USABLE_MS;
}

const file = (url: string) => url.split("?")[0];

export function rememberUrls({ images = [], children = [] }: UrlPayload) {
  for (const { id, urls } of [...images, ...children.flatMap((c) => c.cover_images || [])]) {
    if (!urls) continue;
    const merged = { ...known.get(id) };
    for (const [size, url] of Object.entries(urls)) {
      const old = merged[size];
      // A new signature for the same file would only make the browser download it again.
      if (!old || file(old) !== file(url) || !usable(old)) merged[size] = url;
    }
    known.set(id, merged);
  }
}

export function directUrl(id: string, size: string): string | undefined {
  const url = known.get(id)?.[size];
  return url && usable(url) ? url : undefined;
}

// After a picture failed to load. True when it had direct URLs, so asking the server is worth a try.
export const forgetUrls = (id: string) => known.delete(id);

export const imageUrl = (id: string, size: string) => directUrl(id, size) || "/api/image/" + encodeURIComponent(id) + "/" + size;
