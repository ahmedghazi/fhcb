# FHCB — Fondation Henri Cartier-Bresson

## URLs

| Quoi | URL |
|---|---|
| Site (Vercel client) | https://fhcb-seven.vercel.app |
| Ancienne preprod (Vercel perso) | https://fhcb-preprod.vercel.app |
| Studio Sanity | https://backoffice--fhcb.sanity.studio |
| Gestion Sanity (webhooks, CORS, tokens) | https://www.sanity.io/manage/project/e07ih8cz |
| Repo | https://github.com/ahmedghazi/fhcb |
| Local front | http://localhost:3000 |
| Local studio | http://localhost:3333 |

## Stack

- **Front** (`web/`) : Next.js 16 (App Router), React 19, TypeScript, SCSS + Tailwind 4, next-sanity 13
- **CMS** (`studio/`) : Sanity v5 (projet `e07ih8cz`, dataset `production`), volontairement pas encore en v6
- **Vidéo** : Mux (`sanity-plugin-mux-input`, `@mux/mux-player-react`)
- **Boutique** : Shopify (Storefront API) + sync des produits vers Sanity
- **Emails** : SMTP (formulaire de contact)
- **Hébergement** : Vercel (front), Sanity (studio)
- **Package manager** : pnpm

## Commandes

```bash
# Front
cd web && pnpm install
pnpm dev          # http://localhost:3000
pnpm build
pnpm lint

# Studio
cd studio && pnpm install
pnpm dev          # lance typegen puis sanity dev
pnpm typegen      # régénère web/app/sanity-api/types/sanity.types.ts
pnpm deploy       # déploie le studio sur backoffice--fhcb.sanity.studio
```

`sanity-expanded.types.ts` est maintenu à la main : il faut le mettre à jour quand les schémas ou les queries changent.

## Cache / revalidation

- Les pages publiées sont en ISR (TTL 1h) et invalidées par tag via le webhook Sanity. Détails dans `doc/isr-caching.md`.
- Webhook Sanity : `POST https://fhcb-seven.vercel.app/api/sanity/revalidate`
  - Filtre : `_type in ["settings","home","pageModulaire","programme","exhibition","event","artist","imageImages","feuilletage","serieThematique","conversation","article","library","product","tagProduct"]`
  - Projection : `{_type}`
  - Secret : `SANITY_REVALIDATE_SECRET`
- Le mode preview (draftMode) n'utilise pas le cache.

## Routes API (`web/app/api`)

| Route | Rôle |
|---|---|
| `sanity/revalidate` | Webhook Sanity → `revalidateTag` |
| `shopify/sync/product-id` | Webhook Shopify (products/create, products/update, orders/paid) → sync d'un produit |
| `shopify/sync/products` | Sync complète des produits (`?length=N`, `?upsert=true`), header `Authorization: Bearer <SHOPIFY_WEBHOOK_SECRET>`. Voir `doc/shopify-sync.md` |
| `shopify/order/[id]` | Lecture d'une commande |
| `shopify/del` | Désactivée (reset de tous les produits) |
| `cron/update-exhibition-tags` | Cron Vercel, tous les jours à 00:00 |
| `cron/update-event-tags` | Cron Vercel, tous les jours à 00:05 |
| `contact-form` | Envoi du formulaire par SMTP |
| `search`, `news-items`, `library/items`, `exhibitions-current` | Données pour le front |
| `test-email` | Dev uniquement |

## Variables d'environnement (`web/.env.local` + Vercel)

- **Sanity** : `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`, `NEXT_PUBLIC_SANITY_STUDIO_URL`, `SANITY_API_READ_TOKEN`, `SANITY_API_WRITE_TOKEN`, `SANITY_REVALIDATE_SECRET`
- **Site** : `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_ID`, `CRON_SECRET`
- **Shopify** : `NEXT_PUBLIC_SHOPIFY_DOMAIN`, `NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN`, `SHOPIFY_STOREFRONT_PRIVATE_TOKEN`, `SHOPIFY_WEBHOOK_SECRET`, `SHOPIFY_SYNC_DEBUG`
- **SMTP** : `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

## URL du site écrite en dur

Si le domaine change, il faut le modifier ici :

- `studio/sanity.config.ts` (`remoteURL`, origine du preview)
- `studio/src/actions/resolveProductionUrlAction.ts` (`remoteURL`, bouton « Voir sur le site »)
- `web/app/config/website.ts` (valeur par défaut si `NEXT_PUBLIC_SITE_URL` n'est pas défini)
- Webhooks Sanity et Shopify, plus les origines CORS dans la gestion Sanity

## Docs

Le dossier `doc/` contient : `isr-caching.md`, `shopify-sync.md`, `rebond-scenarios-howto.md`, `schema.md`, `system.md` et les to-do.
