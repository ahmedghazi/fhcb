// Génère les redirections ancien site (henricartierbresson.org) → nouveau site.
//
//   cd web && node --env-file=.env.local scripts/build-legacy-redirects.mjs [new-sitemap-url]
//
// Entrées : doc/old-sitemap.xml + sitemap du nouveau site (fhcb.paris/sitemap.xml par défaut)
// Sorties :
//   doc/redirects-legacy.csv      → tableau de relecture (ancienne URL, nouvelle, méthode, confiance)
//   web/redirects-legacy.json     → redirections prêtes pour next.config.ts (confiance high/medium/manual)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@sanity/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const NEW_SITEMAP = process.argv[2] || "https://fhcb.paris/sitemap.xml";

const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  apiVersion: "2021-08-29",
  useCdn: true,
  token: process.env.SANITY_API_READ_TOKEN,
});

// Accepte un vrai sitemap (<loc>) ou une simple liste d'URLs (doc/old-sitemap.xml)
const locs = (xml) => {
  const fromLoc = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  return fromLoc.length ? fromLoc : xml.match(/https?:\/\/\S+/g) || [];
};
const toPath = (url) => {
  const p = url.replace(/^https?:\/\/[^/]+/, "").replace(/\/+$/, "");
  return p === "" ? "/" : p;
};

// ---------------------------------------------------------------------------
// Pages de structure : correspondances manuelles
// ---------------------------------------------------------------------------
const MANUAL = {
  "/actualites": "/toutes-les-ressources",
  "/agnele-ferrere": "/angele-ferrere",
  "/billetterie-actuellement-indisponible": "/infos-pratiques",
  "/category/non-classe": "/",
  "/cp_biographies/henri-cartier-bresson": "/henri-cartier-bresson",
  "/cp_biographies/martine-franck": "/martine-franck",
  "/credits": "/mentions-legales",
  "/legal": "/mentions-legales",
  "/expositions": "/programme/expositions-en-cours",
  "/expositions/henri-cartier-bresson": "/henri-cartier-bresson",
  "/expositions/henri-cartier-bresson-2": "/henri-cartier-bresson",
  "/expositions/henri-cartier-bresson-3": "/henri-cartier-bresson",
  "/faq": "/infos-pratiques",
  "/fondation": "/histoire",
  "/fondation/collection": "/collection",
  "/fondation/conseil-dadministration": "/gouvernance",
  "/fondation/equipe": "/equipe",
  "/fondation/lieu": "/lieu",
  "/fondation/magnum": "/histoire",
  "/fondation/partenaires-mecenes": "/mecenes-et-partenaires",
  "/fondation/tirages": "/collection",
  "/hcb": "/henri-cartier-bresson",
  "/hcb/bibliographie": "/bibliographie-hcb",
  "/hcb/biographie": "/chronologie-hcb",
  "/hcb/collections": "/collection",
  "/hcb/expographie": "/expographie-hcb",
  "/hcb/filmographie": "/filmographie-hcb",
  "/martine-franck/bibliographie-2": "/bibliographie-frm",
  "/martine-franck/biographie": "/chronologie-frm",
  "/martine-franck/expographie": "/expographie-frm",
  "/martine-franck/filmographie": "/filmographie-frm",
  "/laureats": "/prix-and-bourses",
  "/pratique": "/infos-pratiques",
  "/pratique/les-abonnements-annuel": "/tarifs-et-abonnements",
  "/pratique/visites-de-groupe": "/visites-de-groupe",
  "/pratique/visites-du-samedi": "/programme/visites-commentees",
  "/presse": "/espace-presse",
  "/prix-et-bourses": "/prix-and-bourses",
  "/prix-et-bourses/bourse-de-recherche-curatoriale-martine-franck":
    "/bourse-de-recherche-curatoriale-martine-franck",
  "/prix-et-bourses/prix-henri-cartier-bresson-daide-a-creation":
    "/prix-henri-cartier-bresson-d-aide-a-la-creation",
  "/prix-et-bourses/prix-henri-cartier-bresson-livre-de-photographie-autoedite":
    "/prix-henri-cartier-bresson-du-livre-de-photographie-autoedite",
  "/rencontres": "/programme/evenements",
  "/test-shop": "/librairie",
  "/toutes-les-publications": "/librairie",
  "/type-actualites/une-image-des-images": "/une-image-des-images",
  "/type-rencontres/feuilletage": "/feuilletages",
  "/type-rencontres/visites-commentees": "/programme/visites-commentees",
  "/type-rencontres/conversations": "/toutes-les-ressources",
  "/type-rencontres/grands-entretiens": "/toutes-les-ressources",
};

// Préfixes entiers → une seule destination (pas de contenu équivalent)
const PREFIX_FIXED = {
  bandeau: "/",
  slider: null, // → recherche, sinon accueil
  partenaire: "/mecenes-et-partenaires",
  "type-publication": "/librairie",
  "type-rencontres": "/programme/evenements",
};

// Préfixes de contenus → types Sanity + page liste de repli
const PREFIX_SEARCH = {
  expositions: {
    types: ["exhibition"],
    fallback: "/programme/precedentes-expositions",
  },
  rencontres: {
    types: ["event", "feuilletage", "imageImages", "conversation"],
    fallback: "/programme/evenements",
  },
  publications: { types: ["product"], fallback: "/librairie" },
  actualites: {
    types: ["article", "exhibition", "event", "imageImages"],
    fallback: "/toutes-les-ressources",
  },
  laureats: { types: ["artist"], fallback: "/prix-and-bourses" },
  slider: {
    types: ["exhibition", "event", "feuilletage", "imageImages", "article"],
    fallback: "/",
  },
  "": {
    types: [
      "exhibition",
      "event",
      "product",
      "artist",
      "pageModulaire",
      "imageImages",
      "feuilletage",
      "article",
      "conversation",
    ],
    fallback: "/",
  },
};

const ROUTE = {
  exhibition: "/exhibition/",
  event: "/event/",
  artist: "/artist/",
  product: "/publications/",
  imageImages: "/image-images/",
  feuilletage: "/feuilletage/",
  serieThematique: "/serie-thematique/",
  conversation: "/conversation/",
  article: "/article/",
  pageModulaire: "/",
};

const STOPWORDS = new Set(
  (
    "les des une aux sur par pour avec dans est the and for with from " +
    "fondation henri cartier bresson hcb fhcb exposition expositions rencontre " +
    "rencontres actualites publications prochaine prochaines livre mois visite " +
    "commentee image images dhenri lance nouvelle presente premiere grande"
  ).split(" "),
);

const norm = (v) =>
  (Array.isArray(v) ? v.join(" ") : typeof v === "string" ? v : "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const tokenize = (s) => [
  ...new Set(
    norm(s)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 2 && !/^\d+$/.test(t) && !STOPWORDS.has(t)),
  ),
].slice(0, 8);

const FIELDS = [
  ["s", 3],
  ["a", 3],
  ["n", 3],
  ["t", 2],
  ["g", 1],
];

async function search(types, terms) {
  const params = { types };
  const cond = terms.map((t, i) => {
    params[`t${i}`] = t;
    const p = `$t${i}`;
    return `slug.current match ${p} || title.fr match ${p} || title.en match ${p} || title match ${p} || name match ${p} || artists[]->name match ${p} || tags[]->title match ${p}`;
  });
  const q = `*[_type in $types && !(_id in path("drafts.**")) && defined(slug.current) && (${cond.join(" || ")})][0...60]{
    _type, homePage, "s": slug.current, "a": artists[]->name, "as": artists[]->slug.current, "n": name,
    "t": [title.fr, title.en, select(title == string(title) => title)], "g": tags[]->title
  }`;
  const docs = (await client.fetch(q, params)) || [];
  return docs
    .map((d) => {
      let score = 0,
        matched = 0;
      for (const term of terms) {
        const re = new RegExp(`(^|[^a-z0-9])${term}`);
        let best = 0;
        for (const [f, w] of FIELDS) if (re.test(norm(d[f]))) best = Math.max(best, w);
        if (best) matched++;
        score += best;
      }
      return { d, score, matched };
    })
    .filter((r) => r.matched > 0)
    .sort((a, b) => b.matched - a.matched || b.score - a.score);
}

const docPath = (d) =>
  d._type === "pageModulaire" && d.homePage ? "/" : `${ROUTE[d._type] ?? "/"}${d.s}`;

// ---------------------------------------------------------------------------
const oldPaths = [
  ...new Set(locs(fs.readFileSync(path.join(ROOT, "doc/old-sitemap.xml"), "utf8")).map(toPath)),
];
const newXml = await (await fetch(NEW_SITEMAP)).text();
const newPaths = new Set(locs(newXml).map(toPath));
console.log(`ancien: ${oldPaths.length} URLs — nouveau: ${newPaths.size} URLs`);

const rows = [];
for (const oldPath of oldPaths) {
  let decoded = oldPath;
  try {
    decoded = decodeURIComponent(oldPath);
  } catch {}
  const segs = decoded.split("/").filter(Boolean);
  const prefix = segs.length > 1 ? segs[0] : "";
  const row = { old: oldPath, new: "", method: "", confidence: "", note: "" };

  if (newPaths.has(oldPath)) {
    row.method = "identique";
    row.confidence = "skip";
  } else if (MANUAL[oldPath]) {
    row.new = MANUAL[oldPath];
    row.method = "manuel";
    row.confidence = "manual";
  } else if (prefix in PREFIX_FIXED && PREFIX_FIXED[prefix]) {
    row.new = PREFIX_FIXED[prefix];
    row.method = `préfixe /${prefix}`;
    row.confidence = "manual";
  } else {
    let conf = PREFIX_SEARCH[prefix] || PREFIX_SEARCH[""];
    const slug = (prefix ? segs.slice(1) : segs).join(" ");
    // Séries reconnaissables au slug → type dédié
    let forced = true;
    if (/^image-images?-\d/.test(slug)) conf = { ...conf, types: ["imageImages"] };
    else if (/^feuilletage/.test(slug)) conf = { ...conf, types: ["feuilletage", "event"] };
    else forced = false;
    const terms = tokenize(slug.replace(/^feuilletage/, ""));
    let res = terms.length ? await search(conf.types, terms) : [];
    if (!res.length && terms.length && prefix && !forced) res = await search(PREFIX_SEARCH[""].types, terms);
    const [top, second] = res;
    const ratio = top ? top.matched / terms.length : 0;
    const tie =
      top && second && second.matched === top.matched && second.score === top.score;
    const ok = top && !tie && (ratio === 1 || (ratio >= 0.5 && top.matched >= 2));
    // Ex aequo entre plusieurs contenus d'un même artiste → page de l'artiste
    const sharedArtist =
      top && tie && ratio === 1
        ? (top.d.as || []).find(
            (slug, i) =>
              slug &&
              (second.d.as || []).includes(slug) &&
              terms.every((t) => new RegExp(`(^|[^a-z0-9])${t}`).test(norm(top.d.a?.[i]))),
          )
        : null;
    if (sharedArtist && newPaths.has(`/artist/${sharedArtist}`)) {
      row.new = `/artist/${sharedArtist}`;
      row.method = "recherche (artiste)";
      row.confidence = "medium";
      row.note = `plusieurs contenus de l'artiste [${terms.join(" ")}]`;
    } else if (ok) {
      row.new = docPath(top.d);
      row.method = "recherche";
      row.confidence = ratio === 1 ? "high" : "medium";
      row.note = `${top.matched}/${terms.length} termes [${terms.join(" ")}]${tie ? " — ex aequo avec " + docPath(second.d) : ""}`;
    } else {
      row.new = conf.fallback;
      row.method = "repli liste";
      row.confidence = "low";
      row.note = top
        ? `meilleur candidat ${docPath(top.d)} (${top.matched}/${terms.length}) [${terms.join(" ")}]${tie ? " — ex aequo avec " + docPath(second.d) : ""}`
        : `aucun résultat [${terms.join(" ")}]`;
    }
  }
  // Évite une double redirection (cf. redirects() dans next.config.ts)
  if (row.new === "/artist/henri-cartier-bresson") row.new = "/henri-cartier-bresson";
  if (row.new === "/artist/martine-franck") row.new = "/martine-franck";
  if (row.new && !newPaths.has(row.new) && row.new !== "/") {
    row.note = `${row.note ? row.note + " — " : ""}⚠ destination absente du nouveau sitemap`;
  }
  rows.push(row);
  process.stdout.write(".");
}
console.log();

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const csv = [
  ["ancienne", "nouvelle", "methode", "confiance", "note"].join(","),
  ...rows.map((r) => [r.old, r.new, r.method, r.confidence, r.note].map(csvCell).join(",")),
].join("\n");
fs.writeFileSync(path.join(ROOT, "doc/redirects-legacy.csv"), csv + "\n");

// Pour next.config : on écarte "skip" (même URL) et "low" (replis à relire)
const redirects = rows
  .filter((r) => ["manual", "high", "medium"].includes(r.confidence) && r.new && r.new !== r.old)
  .map((r) => ({ source: r.old, destination: r.new, permanent: true }));
fs.writeFileSync(
  path.join(ROOT, "web/redirects-legacy.json"),
  JSON.stringify(redirects, null, 2) + "\n",
);

const count = (c) => rows.filter((r) => r.confidence === c).length;
console.log(
  `manual ${count("manual")} · high ${count("high")} · medium ${count("medium")} · low ${count("low")} · identiques ${count("skip")}`,
);
console.log(`→ doc/redirects-legacy.csv, web/redirects-legacy.json (${redirects.length} redirections)`);
