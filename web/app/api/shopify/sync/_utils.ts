import { createHash, createHmac } from "crypto";
import { createClient, type SanityClient } from "@sanity/client";
import { descriptionHtmlToBlocks } from "../../../lib/utils";

// ─── Sanity ───────────────────────────────────────────────────────────────────
/*
graphql
https://admin.shopify.com/store/fondation-henri-cartier-bresson/apps/shopify-graphiql-app?app_load_id=1d54d0be-2a7d-4b66-9b45-d95aca92ccdc&link_source=search
*/
let _sanity: SanityClient | null = null;
export function getSanityClient(): SanityClient {
  if (!_sanity) {
    _sanity = createClient({
      projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID!,
      dataset: process.env.NEXT_PUBLIC_SANITY_DATASET ?? "production",
      token: process.env.SANITY_API_WRITE_TOKEN!,
      apiVersion: "2024-01-01",
      useCdn: false,
    });
  }
  return _sanity;
}

// ─── Shopify config ───────────────────────────────────────────────────────────

export const SHOPIFY_DOMAIN =
  process.env.NEXT_PUBLIC_SHOPIFY_DOMAIN ||
  "https://fondation-henri-cartier-bresson.myshopify.com";

const SHOPIFY_STOREFRONT_TOKEN =
  process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN!;

// ─── Locales ──────────────────────────────────────────────────────────────────

export const LOCALES = [
  { language: "FR", country: "FR", key: "fr" },
  { language: "EN", country: "GB", key: "en" },
] as const;

export type LocaleKey = (typeof LOCALES)[number]["key"];

export type LocaleData = {
  title: string;
  descriptionHtml: string;
  category?: { id: string; name: string } | null;
  collections?: { id: string; handle: string; title: string }[];
  reliure?: string;
  dimensions?: string;
  nombre_de_pages?: string;
  version_linguistique?: string;
};

// ─── GraphQL queries ──────────────────────────────────────────────────────────

// Full product fields (used for both batch/FR and single-product)
const PRODUCT_FULL_FIELDS = `
  id handle totalInventory
  title descriptionHtml
  category { id name }
  artists: metafield(namespace: "custom", key: "artists") { value }
  editeur: metafield(namespace: "custom", key: "editeur") { value }
  direction_editoriale: metafield(namespace: "custom", key: "direction_editoriale") { value }
  publicationDate: metafield(namespace: "custom", key: "date_de_publication") { value }
  traducteurs: metafield(namespace: "custom", key: "traducteurs") { value }
  metas: metafield(namespace: "custom", key: "fiche_technique") { value }
  isbn: metafield(namespace: "custom", key: "isbn") { value }
  reliure: metafield(namespace: "custom", key: "reliure") { value }
  dimensions: metafield(namespace: "custom", key: "dimensions") { value }
  version_linguistique: metafield(namespace: "custom", key: "version_linguistique") { value }
  nombre_de_pages: metafield(namespace: "custom", key: "nombre_de_pages") { value }
  collections(first: 10) { nodes { id handle title } }
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount } }
  images(first: 10) { edges { node { url altText width height } } }
  variants(first: 50) {
    edges {
      node {
        id title sku availableForSale
        price { amount }
        compareAtPrice { amount }
        selectedOptions { name value }
      }
    }
  }
`;

// Batch query — no @inContext, uses store default (FR)
const PRODUCTS_BATCH_QUERY = `
  query getProducts($cursor: String) {
    products(first: 50, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      edges { node { ${PRODUCT_FULL_FIELDS} } }
    }
  }
`;

// Last-edited query — sorts by UPDATED_AT desc, no pagination needed for small limits
const PRODUCTS_UPDATED_QUERY = `
  query getProductsUpdated($first: Int!) {
    products(first: $first, sortKey: UPDATED_AT, reverse: true) {
      edges { node { ${PRODUCT_FULL_FIELDS} } }
    }
  }
`;

// Locale-sensitive fields shared by the locale batch/updated queries below
const PRODUCT_LOCALE_FIELDS = `
  id title descriptionHtml category { id name }
  collections(first: 10) { nodes { id handle title } }
  reliure: metafield(namespace: "custom", key: "reliure") { value }
  dimensions: metafield(namespace: "custom", key: "dimensions") { value }
  version_linguistique: metafield(namespace: "custom", key: "version_linguistique") { value }
  nombre_de_pages: metafield(namespace: "custom", key: "nombre_de_pages") { value }
`;

// Batch locale query — only locale-sensitive fields, with @inContext
const PRODUCTS_LOCALE_BATCH_QUERY = `
  query getProductsLocale($cursor: String, $language: LanguageCode!, $country: CountryCode!)
  @inContext(language: $language, country: $country) {
    products(first: 50, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      edges { node { ${PRODUCT_LOCALE_FIELDS} } }
    }
  }
`;

// Last-edited locale query
const PRODUCTS_UPDATED_LOCALE_QUERY = `
  query getProductsUpdatedLocale($first: Int!, $language: LanguageCode!, $country: CountryCode!)
  @inContext(language: $language, country: $country) {
    products(first: $first, sortKey: UPDATED_AT, reverse: true) {
      edges { node { ${PRODUCT_LOCALE_FIELDS} } }
    }
  }
`;

// Single product query — full data per locale
const PRODUCT_QUERY = `
  query getProduct($id: ID!, $language: LanguageCode!, $country: CountryCode!)
  @inContext(language: $language, country: $country) {
    product(id: $id) { ${PRODUCT_FULL_FIELDS} }
  }
`;

// ─── Shopify fetch ────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function shopifyFetch(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<any> {
  const res = await fetch(`${SHOPIFY_DOMAIN}/api/2024-01/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_TOKEN,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`Shopify API error: ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

// ─── Fetch single product (all locales) ──────────────────────────────────────

export async function fetchShopifyProduct(id: string): Promise<{
  base: any;
  locale: Record<LocaleKey, LocaleData>;
}> {
  const results = await Promise.all(
    LOCALES.map(({ language, country, key }) =>
      shopifyFetch(PRODUCT_QUERY, {
        id,
        language,
        country,
      }).then((d) => ({ key, data: d.product })),
    ),
  );

  const base = results.find((r) => r.key === "fr")!.data;
  const locale = Object.fromEntries(
    results.map(({ key, data }) => [
      key,
      {
        title: data?.title ?? "",
        descriptionHtml: data?.descriptionHtml ?? "",
        category: data?.category ?? null,
        collections: data?.collections?.nodes ?? [],
        reliure: data?.reliure?.value,
        dimensions: data?.dimensions?.value,
        nombre_de_pages: data?.nombre_de_pages?.value,
        version_linguistique: data?.version_linguistique?.value,
      },
    ]),
  ) as Record<LocaleKey, LocaleData>;

  return { base, locale };
}

// ─── Fetch all products (paginated, all locales) ──────────────────────────────

export async function fetchShopifyProducts(
  opts: { limit?: number; sortByUpdated?: boolean } = {},
): Promise<Array<{ base: any; locale: Record<LocaleKey, LocaleData> }>> {
  const frById = new Map<string, any>();

  if (opts.sortByUpdated && opts.limit) {
    // Fast path: single query for the N most-recently edited products
    const page = await shopifyFetch(PRODUCTS_UPDATED_QUERY, {
      first: opts.limit,
    });
    for (const { node } of page.products.edges) {
      frById.set(node.id, node);
    }
  } else {
    // Paginated path: fetch all products in store default locale (FR)
    let cursor: string | null = null;
    let hasNextPage = true;
    while (hasNextPage) {
      const page = await shopifyFetch(PRODUCTS_BATCH_QUERY, { cursor });
      const { edges, pageInfo } = page.products;
      for (const { node } of edges) frById.set(node.id, node);
      hasNextPage = pageInfo.hasNextPage;
      cursor = pageInfo.endCursor;
      if (opts.limit && frById.size >= opts.limit) break;
    }
  }

  // 2. Fetch each secondary locale's title + description
  const secondaryLocales = LOCALES.slice(1);
  const localeById = new Map<LocaleKey, Map<string, LocaleData>>();

  for (const { key, language, country } of secondaryLocales) {
    const byId = new Map<string, LocaleData>();

    if (opts.sortByUpdated && opts.limit) {
      const page = await shopifyFetch(PRODUCTS_UPDATED_LOCALE_QUERY, {
        first: opts.limit,
        language,
        country,
      });
      for (const { node } of page.products.edges) {
        if (frById.has(node.id)) {
          byId.set(node.id, {
            title: node.title ?? "",
            descriptionHtml: node.descriptionHtml ?? "",
            category: node.category ?? null,
            collections: node.collections?.nodes ?? [],
            reliure: node.reliure?.value,
            dimensions: node.dimensions?.value,
            nombre_de_pages: node.nombre_de_pages?.value,
            version_linguistique: node.version_linguistique?.value,
          });
        }
      }
    } else {
      let lCursor: string | null = null;
      let lHasNextPage = true;
      while (lHasNextPage) {
        const page = await shopifyFetch(PRODUCTS_LOCALE_BATCH_QUERY, {
          cursor: lCursor,
          language,
          country,
        });
        const { edges, pageInfo } = page.products;
        for (const { node } of edges) {
          if (frById.has(node.id)) {
            byId.set(node.id, {
              title: node.title ?? "",
              descriptionHtml: node.descriptionHtml ?? "",
              category: node.category ?? null,
              collections: node.collections?.nodes ?? [],
              reliure: node.reliure?.value,
              dimensions: node.dimensions?.value,
              nombre_de_pages: node.nombre_de_pages?.value,
              version_linguistique: node.version_linguistique?.value,
            });
          }
        }
        lHasNextPage = pageInfo.hasNextPage;
        lCursor = pageInfo.endCursor;
        if (byId.size >= frById.size) break;
      }
    }
    localeById.set(key, byId);
  }

  const primaryKey = LOCALES[0].key;
  const products = Array.from(frById.values()).slice(0, opts.limit);

  return products.map((base) => {
    const primaryData: LocaleData = {
      title: base.title ?? "",
      descriptionHtml: base.descriptionHtml ?? "",
      category: base.category ?? null,
      collections: base.collections?.nodes ?? [],
      reliure: base.reliure?.value,
      dimensions: base.dimensions?.value,
      nombre_de_pages: base.nombre_de_pages?.value,
      version_linguistique: base.version_linguistique?.value,
    };
    const locale = Object.fromEntries(
      LOCALES.map(({ key }) => [
        key,
        key === primaryKey
          ? primaryData
          : (localeById.get(key)?.get(base.id) ?? primaryData),
      ]),
    ) as Record<LocaleKey, LocaleData>;
    return { base, locale };
  });
}

// ─── Image upload ─────────────────────────────────────────────────────────────

export async function uploadShopifyImage(url: string): Promise<string> {
  const client = getSanityClient();
  const existingId: string | null = await client.fetch(
    `*[_type == "sanity.imageAsset" && source.id == $url][0]._id`,
    { url },
  );
  if (existingId) return existingId;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch image: ${url}`);
  const buffer = Buffer.from(await res.arrayBuffer());

  const asset = await client.assets.upload("image", buffer, {
    filename: url.split("/").pop()?.split("?")[0],
    source: { name: "shopify", id: url },
  });
  return asset._id;
}

// ─── Artist matching ──────────────────────────────────────────────────────────

type ArtistRef = { _id: string; name: string };

function findArtistRefByText(
  text: string,
  artists: ArtistRef[],
): ArtistRef | undefined {
  const lower = text.toLowerCase();
  return artists.find((a) => a.name && lower.includes(a.name.toLowerCase()));
}

export function matchArtist(
  p: any,
  artists: ArtistRef[],
): ArtistRef | undefined {
  const artistsValue = p.artists?.value;
  return (
    (artistsValue && findArtistRefByText(artistsValue, artists)) ||
    findArtistRefByText(p.title ?? "", artists)
  );
}

// ─── Metafield utils ──────────────────────────────────────────────────────────

export function parseMetafieldList(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    // not JSON — fall back to comma-separated string
  }
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

// ─── Build Sanity product document ───────────────────────────────────────────

// Builds a `localeString`-shaped object ({ fr, en, ... }) from a per-locale
// metafield, falling back to the primary locale's value for locales where
// the metafield wasn't translated. Returns undefined if no locale has a value.
function buildLocalizedMetafield(
  localeData: Record<LocaleKey, LocaleData>,
  field: "reliure" | "dimensions" | "nombre_de_pages" | "version_linguistique",
): Record<LocaleKey, string> | undefined {
  const primaryKey = LOCALES[0].key;
  const primaryValue = localeData[primaryKey][field];
  if (!primaryValue) return undefined;
  return Object.fromEntries(
    LOCALES.map(({ key }) => [key, localeData[key][field] || primaryValue]),
  ) as Record<LocaleKey, string>;
}

/**
 * `synced` fields are owned by Shopify and overwritten on every sync.
 * `initial` fields are editorial — pre-filled from Shopify on first creation
 * (via setIfMissing) but never overwritten once an editor has set them.
 */
export async function buildProductFields(
  base: any,
  localeData: Record<LocaleKey, LocaleData>,
  artists: ArtistRef[],
) {
  const numericId = base.id.split("/").pop();
  const id = `shopify-product-${numericId}`;

  const images = await Promise.all(
    base.images.edges.map(async ({ node: img }: any, i: number) => ({
      _type: "image",
      _key: `img-${i}`,
      asset: { _type: "reference", _ref: await uploadShopifyImage(img.url) },
      alt: Object.fromEntries(
        LOCALES.map(({ key }) => [key, img.altText ?? ""]),
      ),
    })),
  );
  const [{ _key: _coverKey, ...imageCover } = {} as any, ...restImages] =
    images;

  const matchedArtist = matchArtist(base, artists);

  const reliure = buildLocalizedMetafield(localeData, "reliure");
  const dimensions = buildLocalizedMetafield(localeData, "dimensions");
  const versionLinguistique = buildLocalizedMetafield(
    localeData,
    "version_linguistique",
  );
  const nombreDePages = buildLocalizedMetafield(localeData, "nombre_de_pages");

  // Build localized portable text blocks from each locale's descriptionHtml
  const blocksByLocale = Object.fromEntries(
    LOCALES.map(({ key }) => [
      key,
      descriptionHtmlToBlocks(localeData[key].descriptionHtml ?? ""),
    ]),
  ) as Record<LocaleKey, any[]>;
  const primaryKey = LOCALES[0].key;
  const primaryPlain = blocksByLocale[primaryKey]
    .map((b: any) => b.children[0].text)
    .join(" ")
    .trim();

  const synced = {
    shopifyId: base.id,
    shopifyHandle: base.handle,
    price: parseFloat(base.priceRange.minVariantPrice.amount),
    compareAtPrice:
      parseFloat(base.compareAtPriceRange?.minVariantPrice?.amount ?? "0") ||
      undefined,
    inStock: (base.totalInventory ?? 0) > 0,
    totalInventory: base.totalInventory ?? 0,
    syncedAt: new Date().toISOString(),
    ...(base.isbn?.value ? { isbn: base.isbn.value } : {}),
    ...(base.traducteurs?.value ? { traducteurs: base.traducteurs.value } : {}),
    ...(base.direction_editoriale?.value
      ? { direction_editoriale: base.direction_editoriale.value }
      : {}),
    ...(base.editeur?.value ? { editeur: base.editeur.value } : {}),
    ...(reliure ? { reliure } : {}),
    ...(dimensions ? { dimensions } : {}),
    ...(versionLinguistique
      ? { version_linguistique: versionLinguistique }
      : {}),
    ...(nombreDePages ? { nombre_de_pages: nombreDePages } : {}),
    ...(base.publicationDate?.value
      ? { publicationDate: base.publicationDate.value.slice(0, 10) }
      : {}),
    // Languages derived from variant selectedOptions (option name matches /lang/i)
    languages: [
      ...new Set<string>(
        base.variants.edges
          .flatMap(({ node: v }: any) =>
            (v.selectedOptions ?? []).filter((o: any) => /lang/i.test(o.name)),
          )
          .map((o: any) => o.value as string)
          .filter(Boolean),
      ),
    ],
    ...(base.metas?.value
      ? {
          metas: [
            {
              _type: "keyVal",
              _key: "fiche-technique",
              text: Object.fromEntries(
                LOCALES.map(({ key }) => [key, base.metas.value]),
              ),
            },
          ],
        }
      : {}),
    // La variante "Default Title" (produit sans options) est conservée : c'est son
    // ID qui sert au lien panier /cart/<variantId>:<qty>. Le front la masque
    // (cf. isSimpleProduct dans lib/utils).
    variants: base.variants.edges
      .map(({ node: v }: any) => ({
        _type: "productVariant",
        _key: v.id.split("/").pop(),
        shopifyVariantId: v.id,
        title: v.title,
        sku: v.sku,
        price: parseFloat(v.price.amount),
        compareAtPrice: v.compareAtPrice
          ? parseFloat(v.compareAtPrice.amount)
          : undefined,
        inStock: v.availableForSale,
        selectedOptions: v.selectedOptions.map((o: any, i: number) => ({
          _key: `option-${i}`,
          ...o,
        })),
      })),
    // References to tagProduct documents (upserted before this runs)
    tagsProduct: (base.collections?.nodes ?? []).map((coll: any) => ({
      _type: "reference",
      _key: `col-${coll.id.split("/").pop()}`,
      _ref: `shopify-collection-${coll.id.split("/").pop()}`,
    })),
    // Shopify-owned fields overwritten on every sync
    title: Object.fromEntries(
      LOCALES.map(({ key }) => [key, localeData[key].title]),
    ),
    artistName: base.artists?.value ?? null,
    ...(matchedArtist
      ? {
          artists: [
            {
              _type: "reference",
              _key: matchedArtist._id,
              _ref: matchedArtist._id,
            },
          ],
        }
      : {}),
    slug: { _type: "slug", current: base.handle },
    text: Object.fromEntries(
      LOCALES.map(({ key }) => [key, blocksByLocale[key]]),
    ),
    seo: {
      metaTitle: localeData[primaryKey].title,
      ...(primaryPlain ? { metaDescription: primaryPlain.slice(0, 155) } : {}),
      ...(imageCover._type
        ? { metaImage: { _type: "image", asset: imageCover.asset } }
        : {}),
    },
    ...(imageCover._type ? { imageCover } : {}),
    images: restImages,
  };

  // Empreinte du contenu synchronisé (hors syncedAt) : permet de ne pas
  // réécrire un produit inchangé. Chaque écriture déclenche les webhooks
  // Sanity (revalidation, et tout hook de déploiement éventuel).
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { syncedAt: _syncedAt, ...hashed } = synced;
  const syncHash = createHash("sha1")
    .update(JSON.stringify(hashed))
    .digest("hex");

  return { id, synced: { ...synced, syncHash }, syncHash };
}

// ─── Upsert tagProduct documents for Shopify collections ──────────────────────

type CollectionSyncItem = {
  id: string;
  handle: string;
  localeData: Record<LocaleKey, { title: string }>;
};

function collectionsFromProduct(
  base: any,
  locale: Record<LocaleKey, LocaleData>,
): CollectionSyncItem[] {
  return (base.collections?.nodes ?? []).map((coll: any) => ({
    id: coll.id,
    handle: coll.handle,
    localeData: Object.fromEntries(
      LOCALES.map(({ key }) => [
        key,
        {
          title:
            locale[key].collections?.find((c) => c.handle === coll.handle)
              ?.title ?? coll.title,
        },
      ]),
    ) as Record<LocaleKey, { title: string }>,
  }));
}

async function upsertTagProducts(items: CollectionSyncItem[]): Promise<void> {
  if (items.length === 0) return;
  const client = getSanityClient();
  const transaction = client.transaction();

  // N'écrit que les collections nouvelles ou modifiées : une écriture de
  // tagProduct revalide tout le shop (cf. FANOUT_TAGS du webhook revalidate).
  const docIds = items.map(({ id }) => `shopify-collection-${id.split("/").pop()}`);
  const existing: { _id: string; title?: unknown; handle?: string; shopifyId?: string }[] =
    await client.fetch(`*[_id in $docIds]{ _id, title, handle, shopifyId }`, { docIds });
  const existingById = new Map(existing.map((d) => [d._id, d]));
  let queued = 0;

  for (const { id, handle, localeData } of items) {
    const numericId = id.split("/").pop();
    const docId = `shopify-collection-${numericId}`;
    const title = Object.fromEntries(
      LOCALES.map(({ key }) => [key, localeData[key].title]),
    );
    const current = existingById.get(docId);
    if (
      current &&
      current.handle === handle &&
      current.shopifyId === id &&
      LOCALES.every(
        ({ key }) => (current.title as any)?.[key] === title[key],
      )
    ) {
      continue;
    }
    queued++;
    const slug = { _type: "slug", current: handle };
    transaction
      .createIfNotExists({
        _type: "tagProduct",
        _id: docId,
        title,
        slug,
        handle,
        shopifyId: id,
      })
      .patch(docId, { set: { title, handle, shopifyId: id } });
  }

  if (queued > 0) await transaction.commit();
}

// ─── Sync all products ────────────────────────────────────────────────────────

export async function syncProducts(
  opts: { limit?: number; upsert?: boolean; sortByUpdated?: boolean } = {},
): Promise<{
  synced: number;
  unchanged: number;
  failed: number;
  ids: string[];
}> {
  const products = await fetchShopifyProducts({
    limit: opts.limit,
    sortByUpdated: opts.sortByUpdated,
  });
  const client = getSanityClient();
  const artists: ArtistRef[] = await client.fetch(
    `*[_type == "artist" && defined(name) && !(_id in path("drafts.**"))]{ _id, name }`,
  );

  // Upsert all tagProduct documents for unique collections across all products
  const collectionsMap = new Map<string, CollectionSyncItem>();
  for (const { base, locale } of products) {
    for (const item of collectionsFromProduct(base, locale)) {
      if (!collectionsMap.has(item.id)) collectionsMap.set(item.id, item);
    }
  }
  await upsertTagProducts([...collectionsMap.values()]);

  // By default (upsert: false) only patch documents that already exist in
  // Sanity — this prevents deleted products from being recreated on every sync.
  // Pass upsert: true for the initial go-live import.
  const existing: { _id: string; syncHash?: string }[] = await client.fetch(
    `*[_type == "product" && !(_id in path("drafts.**"))]{ _id, syncHash }`,
  );
  const existingHash = new Map(existing.map((d) => [d._id, d.syncHash]));
  const existingIds = opts.upsert ? null : new Set<string>(existingHash.keys());

  const BATCH_SIZE = 20;
  let synced = 0;
  let failed = 0;
  let unchanged = 0;
  const ids: string[] = [];

  for (let i = 0; i < products.length; i += BATCH_SIZE) {
    const batch = products.slice(i, i + BATCH_SIZE);
    const transaction = client.transaction();
    let queued = 0;

    for (const { base, locale } of batch) {
      try {
        const { id, synced: s, syncHash } = await buildProductFields(
          base,
          locale,
          artists,
        );

        const docExists = existingIds === null || existingIds.has(id);
        if (!docExists) continue; // skip products deleted in Sanity
        if (existingHash.get(id) === syncHash) {
          unchanged++;
          continue; // rien n'a changé côté Shopify : pas d'écriture
        }

        if (existingIds === null) {
          // upsert mode: create if missing
          transaction.createIfNotExists({ _type: "product", _id: id, ...s });
        }
        transaction.patch(id, { set: s });
        ids.push(base.id);
        queued++;
      } catch (err) {
        failed++;
        console.error(
          `[shopify-sync] failed to map product ${base.handle}:`,
          err,
        );
      }
    }

    if (queued > 0) {
      await transaction.commit();
      synced += queued;
    }
  }

  if (failed > 0)
    console.error(`[shopify-sync] ${failed} product(s) failed to sync`);

  return { synced, unchanged, failed, ids };
}

// ─── Sync single product ──────────────────────────────────────────────────────

export async function syncProduct(shopifyId: string): Promise<{
  sanityId: string;
  dataset: string;
  projectId: string;
  tagsProductCount: number;
  collectionsRaw: string[];
}> {
  const client = getSanityClient();
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET ?? "production";
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? "unknown";
  const hasToken = !!process.env.SANITY_API_WRITE_TOKEN;

  if (!hasToken) {
    throw new Error("SANITY_API_WRITE_TOKEN is not configured");
  }

  const artists: ArtistRef[] = await client.fetch(
    `*[_type == "artist" && defined(name) && !(_id in path("drafts.**"))]{ _id, name }`,
  );

  const { base, locale } = await fetchShopifyProduct(shopifyId);
  if (!base) throw new Error(`Product not found in Shopify: ${shopifyId}`);

  await upsertTagProducts(collectionsFromProduct(base, locale));

  const { id, synced, syncHash } = await buildProductFields(
    base,
    locale,
    artists,
  );

  // Shopify envoie souvent plusieurs products/update pour une seule
  // modification : on n'écrit que si le contenu a réellement changé.
  const currentHash: string | null = await client.fetch(
    `*[_id == $id][0].syncHash`,
    { id },
  );
  const changed = currentHash !== syncHash;

  if (changed) {
    await client
      .transaction()
      .createIfNotExists({ _type: "product", _id: id, ...synced })
      .patch(id, { set: synced })
      .commit();
  }

  return {
    sanityId: id,
    dataset,
    projectId,
    tagsProductCount: (synced.tagsProduct ?? []).length,
    collectionsRaw: (base.collections?.nodes ?? []).map(
      (c: any) => `${c.handle} (${c.id})`,
    ),
  };
}

// ─── HMAC validation ──────────────────────────────────────────────────────────

export function verifyShopifyHmac(body: string, hmac: string | null): boolean {
  const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[shopify-sync] SHOPIFY_WEBHOOK_SECRET is not configured");
    return false;
  }
  const digest = createHmac("sha256", webhookSecret)
    .update(body)
    .digest("base64");
  return !!hmac && digest === hmac;
}
