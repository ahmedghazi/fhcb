import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@sanity/client";
import { cardTypes } from "@/app/sanity-api/fragments-cards";

/**
 * Suggestions pour la page 404, à partir de l'URL demandée.
 * Pensé surtout pour les URLs de l'ancien site (henricartierbresson.org,
 * cf. doc/old-sitemap.xml) qui arrivent ici via la redirection de domaine :
 *   /expositions/susan-meiselas → exhibition dont le slug/titre/artiste contient "susan meiselas"
 */

const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  apiVersion: "2021-08-29",
  useCdn: true,
  token: process.env.SANITY_API_READ_TOKEN,
});

const ALL_TYPES = [
  "exhibition",
  "event",
  "product",
  "artist",
  "pageModulaire",
  "imageImages",
  "feuilletage",
  "serieThematique",
  "article",
  "conversation",
];

// Premier segment de l'URL (ancien site + nouveau site) → types Sanity à privilégier
const PREFIX_TYPES: Record<string, string[]> = {
  // ancien site
  expositions: ["exhibition"],
  rencontres: ["event", "feuilletage", "imageImages", "conversation"],
  "type-rencontres": ["event", "feuilletage", "imageImages", "conversation"],
  publications: ["product"],
  "toutes-les-publications": ["product"],
  "type-publication": ["product"],
  actualites: ["article", "exhibition", "event"],
  laureats: ["artist", "pageModulaire"],
  partenaire: ["pageModulaire"],
  fondation: ["pageModulaire"],
  pratique: ["pageModulaire"],
  "prix-et-bourses": ["pageModulaire"],
  hcb: ["artist", "pageModulaire"],
  "martine-franck": ["artist", "pageModulaire"],
  // nouveau site (slug modifié depuis)
  exhibition: ["exhibition"],
  event: ["event"],
  artist: ["artist"],
  article: ["article"],
  feuilletage: ["feuilletage"],
  "image-images": ["imageImages"],
  "serie-thematique": ["serieThematique"],
  conversation: ["conversation"],
};

// Mots trop génériques pour discriminer (issus des slugs de l'ancien site)
const STOPWORDS = new Set([
  "les", "des", "une", "aux", "sur", "par", "pour", "avec", "dans", "est",
  "the", "and", "for", "with", "from",
  "fondation", "henri", "cartier", "bresson", "hcb", "fhcb",
  "exposition", "expositions", "rencontre", "rencontres", "actualites",
  "publications", "prochaine", "livre", "mois", "visite", "commentee",
  "html", "php", "page",
]);

const tokenize = (segments: string[]) =>
  Array.from(
    new Set(
      segments
        .join(" ")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length > 2 && !/^\d+$/.test(t) && !STOPWORDS.has(t)),
    ),
  ).slice(0, 8);

const normalize = (v: unknown): string =>
  (Array.isArray(v) ? v.join(" ") : typeof v === "string" ? v : "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// Champs comparés aux termes, avec leur poids
const FIELDS: Array<[string, number]> = [
  ["_s", 3], // slug
  ["_a", 3], // noms des artistes
  ["_n", 3], // name (artist)
  ["_t", 2], // titre fr/en
  ["_g", 1], // tags
];

// score() de GROQ n'accepte pas les déréférencements (artists[]->name) :
// on filtre en GROQ (un terme au moins) et on classe côté serveur.
const fetchCandidates = async (types: string[], terms: string[]) => {
  const params: Record<string, unknown> = { types };
  const conditions = terms.map((t, i) => {
    params[`t${i}`] = t;
    const p = `$t${i}`;
    return `slug.current match ${p} || title.fr match ${p} || title.en match ${p} || title match ${p} || name match ${p} || artists[]->name match ${p} || tags[]->title match ${p}`;
  });
  const query = `*[_type in $types
    && !(_id in path("drafts.**"))
    && defined(slug.current)
    && (${conditions.join(" || ")})
  ] | order(coalesce(dates[0].du, _createdAt) desc) [0...60] {
    "_s": slug.current,
    "_a": artists[]->name,
    "_n": name,
    "_t": [title.fr, title.en, select(title == string(title) => title)],
    "_g": tags[]->title,
    ${cardTypes}
  }`;
  const docs: any[] = (await client.fetch(query, params)) || [];

  return docs
    .map((doc) => {
      let score = 0;
      let matched = 0;
      for (const term of terms) {
        const re = new RegExp(`(^|[^a-z0-9])${term}`);
        let best = 0;
        for (const [field, weight] of FIELDS) {
          if (re.test(normalize(doc[field]))) best = Math.max(best, weight);
        }
        if (best) matched++;
        score += best;
      }
      return { doc, score, matched };
    })
    .filter(({ matched }) => matched > 0)
    .sort((a, b) => b.matched - a.matched || b.score - a.score)
    .slice(0, 8)
    .map(({ doc }) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { _s, _a, _n, _t, _g, ...card } = doc;
      return card;
    });
};

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path") || "";
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {}

  const segments = decoded.split("?")[0].split("/").filter(Boolean);
  // Ignore un éventuel préfixe de langue
  if (segments[0] === "en" || segments[0] === "fr") segments.shift();

  const prefix = segments.length > 1 ? segments[0] : "";
  const preferredTypes = PREFIX_TYPES[prefix];
  // Le préfixe ("expositions", …) sert au typage, pas à la recherche
  const terms = tokenize(preferredTypes ? segments.slice(1) : segments);

  if (terms.length === 0) {
    return NextResponse.json([]);
  }

  try {
    let res: any[] = [];
    if (preferredTypes) {
      res = await fetchCandidates(preferredTypes, terms);
    }
    if (res.length === 0) {
      res = await fetchCandidates(ALL_TYPES, terms);
    }
    return NextResponse.json(res, {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { status: "error", message: error.message },
      { status: 500 },
    );
  }
}
