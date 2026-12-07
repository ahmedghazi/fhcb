# Mémo — redirections ancien site → nouveau site

Généré le 2026-12-03. **Pas encore branché dans Next.js.**

## Contexte

Depuis la mise en ligne, les anciennes URLs (henricartierbresson.org) arrivent sur fhcb.paris avec le même chemin (redirection de domaine), puis finissent en 404 :

```
henricartierbresson.org/expositions/susan-meiselas
→ fhcb.paris/expositions/susan-meiselas      (404)
   au lieu de fhcb.paris/exhibition/nicaragua-histoire-memoire
```

Deux réponses :

1. **Suggestions sur la 404** (déjà en place) : `web/app/components/NotFoundSuggestions.tsx` + `web/app/api/search-404/route.ts`. Le slug de l'URL est découpé en mots-clés et cherché dans Sanity (slug, titre, nom, artistes, tags). Le premier segment donne le type à chercher en priorité (`expositions` → exhibition, `publications` → product, etc.).
2. **Redirections 301** (ce mémo) : générées en comparant `doc/old-sitemap.xml` avec `https://fhcb.paris/sitemap.xml`.

## Fichiers

| Fichier | Rôle |
|---|---|
| `web/scripts/build-legacy-redirects.mjs` | Script générateur |
| `doc/redirects-legacy.csv` | Tableau de relecture : ancienne URL, nouvelle URL, méthode, confiance, note |
| `web/redirects-legacy.json` | Redirections au format Next.js (`source` / `destination` / `permanent`) |

Régénérer (après une correction dans Sanity ou dans les règles du script) :

```sh
cd web && node --env-file=.env.local scripts/build-legacy-redirects.mjs
```

## Comment le script décide

- **manual** : table `MANUAL` dans le script, pour les pages de structure (`/hcb/biographie` → `/chronologie-hcb`, `/presse` → `/espace-presse`…), plus des préfixes entiers (`/partenaire/*` → `/mecenes-et-partenaires`, `/type-publication/*` → `/librairie`…).
- **recherche** : même logique que la 404, en plus strict.
  - Les slugs `image-images-N-…` sont cherchés uniquement dans le type imageImages, et `feuilletage-…` dans feuilletage et event.
  - **high** : tous les mots-clés sont retrouvés et il n'y a qu'un seul candidat.
  - **medium** : au moins la moitié des mots-clés (et au moins 2) sont retrouvés, sans égalité entre candidats.
  - **medium (artiste)** : plusieurs contenus du même artiste sont à égalité → on renvoie vers la page de l'artiste (ex. `/expositions/sergio-larrain` → `/artist/sergio-larrain`).
- **low** : rien de fiable. Une page liste de repli est indiquée dans le CSV (`/programme/evenements`, `/librairie`, `/toutes-les-ressources`…), avec le meilleur candidat en note. **Exclu du JSON.**
- **skip** : même URL dans l'ancien et le nouveau site, rien à faire.

Toutes les destinations du JSON existent dans le nouveau sitemap. `/artist/henri-cartier-bresson` et `/artist/martine-franck` sont réécrites directement vers `/henri-cartier-bresson` et `/martine-franck`, pour éviter une double redirection.

## Résultat (2026-12-03)

| Confiance | Nb | Dans le JSON |
|---|---|---|
| manual | 103 | oui |
| high | 224 | oui |
| medium | 84 | oui |
| low | 294 | non |
| identiques | 35 | non |

Total : **411 redirections** dans le JSON. Les « low » sont surtout d'anciennes rencontres (121), des actualités (94) et des livres (73) sans équivalent clair.

## À faire avant de brancher

- [ ] Relire les lignes `medium` du CSV. Ce sont des 301 : les navigateurs les gardent en cache, une erreur est difficile à corriger après coup.
- [ ] Parcourir les `low` : certaines se corrigent à la main en ajoutant une entrée dans `MANUAL`. Exemples :
  - `/laureats/david-golbdlatt` : faute de frappe dans l'ancien slug → `/artist/david-goldblatt`
  - `/publications/masahisa-fukase` : deux livres possibles
- [ ] Décider si les `low` vont vers leur page liste (meilleur pour les visiteurs, mais Google peut les traiter comme des « soft 404 ») ou restent en 404 avec suggestions.
- [ ] Corriger `NEXT_PUBLIC_SITE_URL` en prod sur Vercel : le sitemap sort actuellement `https://fhcb-preprod.vercel.app/...` au lieu de `https://fhcb.paris/...`. Redéployer ensuite.

## Brancher

Dans `web/next.config.ts` :

```ts
import legacyRedirects from "./redirects-legacy.json";

async redirects() {
  return [
    ...legacyRedirects,
    { source: "/artist/henri-cartier-bresson", destination: "/henri-cartier-bresson", permanent: true },
    { source: "/artist/martine-franck", destination: "/martine-franck", permanent: true },
  ];
},
```

Ce qui se passe alors pour une ancienne URL :

1. `henricartierbresson.org/expositions/susan-meiselas/` → `fhcb.paris/expositions/susan-meiselas/` (redirection de domaine)
2. Next.js retire le `/` final (308, comportement par défaut)
3. La redirection du JSON s'applique → `/exhibition/nicaragua-histoire-memoire`

Ça fait 2 à 3 sauts : ça marche, et Google les suit. Pour n'en faire qu'un, on peut écrire les sources avec un `/` final optionnel.

## À tester en dev après branchement

- [ ] Sources contenant des caractères encodés, comme `%ef%bd%9c` (le « ｜ » des feuilletages). Pas sûr que Next.js les reconnaisse telles quelles ; il faudra peut-être les écrire décodées dans le JSON.
- [ ] Le nombre de redirections : 411, sous la limite de 1024 de Vercel. À surveiller si on ajoute les `low`.
- [ ] Quelques URLs témoins :
  - `/expositions/susan-meiselas`
  - `/rencontres/feuilletage-24%ef%bd%9cpia-paulina-guilmoth-at-night-gardens-grow/`
  - `/hcb/biographie/`
  - `/partenaire/ratp/`
