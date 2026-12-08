"use client";

// Loader global de next/image (cf. images.loaderFile dans next.config.ts) :
// le redimensionnement est fait par le CDN Sanity, pas par l'optimisation
// d'images Vercel (facturée par transformation / écriture de cache).
// Les autres sources (fichiers locaux, SVG…) sont servies telles quelles.
export default function sanityImageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}) {
  if (!src.startsWith("https://cdn.sanity.io")) return src;
  const url = new URL(src);
  url.searchParams.set("w", String(width));
  url.searchParams.set("q", String(quality || 75));
  url.searchParams.delete("dpr");
  if (!url.searchParams.has("auto")) url.searchParams.set("auto", "format");
  return url.toString();
}
