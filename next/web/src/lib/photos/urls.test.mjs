// node --test src/lib/photos/urls.test.mjs   (Node 22.18+)
import test from "node:test";
import assert from "node:assert/strict";
import { rememberUrls, directUrl, forgetUrls, imageUrl } from "./urls.ts";

const signed = (file, hoursAgo, sig = "a") => `https://r2.test/${file}?X-Amz-Date=${new Date(Date.now() - hoursAgo * 3600e3).toISOString().replace(/[:-]|\.\d{3}/g, "")}&X-Amz-Signature=${sig}`;

test("direct URLs: used while valid, kept across re-signing, replaced when stale or moved", () => {
  const first = signed("a_thumb.webp", 20);
  rememberUrls({ images: [{ id: "a", urls: { thumb: first } }, { id: "none" }] });
  assert.equal(imageUrl("a", "thumb"), first);
  assert.equal(imageUrl("a", "sd"), "/api/image/a/sd");
  assert.equal(imageUrl("none", "thumb"), "/api/image/none/thumb");

  rememberUrls({ images: [{ id: "a", urls: { thumb: signed("a_thumb.webp", 1, "b") } }] });
  assert.equal(directUrl("a", "thumb"), first);

  const moved = signed("a_thumb2.webp", 1);
  rememberUrls({ children: [{ cover_images: [{ id: "a", urls: { thumb: moved } }] }, {}] });
  assert.equal(directUrl("a", "thumb"), moved);

  rememberUrls({ images: [{ id: "old", urls: { thumb: signed("o.webp", 23.5) } }] });
  assert.equal(directUrl("old", "thumb"), undefined);
  const fresh = signed("o.webp", 0);
  rememberUrls({ images: [{ id: "old", urls: { thumb: fresh } }] });
  assert.equal(directUrl("old", "thumb"), fresh);

  assert.equal(forgetUrls("a"), true);
  assert.equal(forgetUrls("a"), false);
  assert.equal(imageUrl("a", "thumb"), "/api/image/a/thumb");
});
