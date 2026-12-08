import { ActiveFilters, SanityFilterDef } from "./filters.types";
import {
  ARTIST_NAME_ID_PREFIX,
  isLanguageOptionName,
  normalizeLanguageValue,
  parseArtistNames,
} from "./collectFilterOptions";
import { _parseJsonStringArray } from "@/app/sanity-api/utils";

const localize = (field: any, locale: string): string => {
  if (!field) return "";
  if (typeof field === "string") return field;
  return field[locale] ?? field["fr"] ?? "";
};

const matchesSearch = (
  item: any,
  fields: string[],
  term: string,
  locale: string,
): boolean => {
  const lower = term.toLowerCase();
  return fields.some((field) => {
    if (field === "title" || field === "subTitle") {
      return localize(item[field], locale).toLowerCase().includes(lower);
    }
    if (field === "index" || field === "speaker") {
      return String(item[field] ?? "")
        .toLowerCase()
        .includes(lower);
    }
    if (field === "tags") {
      return (
        item.tags?.some((t: any) =>
          localize(t?.title, locale).toLowerCase().includes(lower),
        ) ?? false
      );
    }
    if (field === "artists") {
      const matchesArtistRef =
        item.artists?.some((a: any) =>
          String(a?.last_name ?? a?.name ?? "")
            .toLowerCase()
            .includes(lower),
        ) ?? false;
      // Some products have no linked artist page and store the name(s) as
      // free text in artistName instead — a Shopify-synced JSON-array string.
      const matchesArtistName = _parseJsonStringArray(item.artistName)
        .toLowerCase()
        .includes(lower);
      return matchesArtistRef || matchesArtistName;
    }
    if (field === "chercheur") {
      const c = item.chercheur;
      return c
        ? String(c.last_name ?? c.name ?? "")
            .toLowerCase()
            .includes(lower)
        : false;
    }
    return false;
  });
};

// Matches a linked artist by _id, or a free-text artistName entry by its
// synthetic id (see collectArtistsWithNames).
const matchesArtist = (item: any, id: string): boolean => {
  if (id.startsWith(ARTIST_NAME_ID_PREFIX)) {
    const name = id.slice(ARTIST_NAME_ID_PREFIX.length).toLowerCase();
    return parseArtistNames(item.artistName).some(
      (n) => n.toLowerCase() === name,
    );
  }
  return item.artists?.some((a: any) => a?._id === id) ?? false;
};

export const applyFilters = <T extends Record<string, any>>(
  items: T[],
  filterDefs: SanityFilterDef[],
  activeFilters: ActiveFilters,
  locale: string,
): T[] => {
  let result = [...items];
  for (const def of filterDefs) {
    if (def._type === "filterSort") {
      const value = activeFilters["sort"];
      if (value) {
        const dashIdx = value.lastIndexOf("-");
        const field = value.substring(0, dashIdx);
        const direction = value.substring(dashIdx + 1) as "asc" | "desc";
        const dir = direction === "asc" ? 1 : -1;

        result.sort((a, b) => {
          let valA: string | number = 0;
          let valB: string | number = 0;

          if (field === "index") {
            valA = parseInt(a.index ?? "0", 10) || 0;
            valB = parseInt(b.index ?? "0", 10) || 0;
          } else if (field === "title") {
            valA = localize(a.title, locale);
            valB = localize(b.title, locale);
          } else if (field === "dateStart") {
            valA = a.dates?.[0]?.du ?? "";
            valB = b.dates?.[0]?.du ?? "";
          } else if (field === "_createdAt") {
            valA = a._createdAt ?? "";
            valB = b._createdAt ?? "";
          } else if (field === "publicationDate") {
            valA = a.publicationDate ?? "";
            valB = b.publicationDate ?? "";
          } else if (field === "speaker") {
            valA = a.speaker ?? "";
            valB = b.speaker ?? "";
          }

          if (valA < valB) return -dir;
          if (valA > valB) return dir;
          return 0;
        });
      }
    }

    if (def._type === "filterSearch") {
      const term = activeFilters["search"] ?? "";
      if (term && def.searchIn?.length) {
        result = result.filter((item) =>
          matchesSearch(item, def.searchIn!, term, locale),
        );
      }
    }

    // filterList — single select: exact match
    if (def._type === "filterList") {
      const id = activeFilters[def.filterKey];
      if (id) {
        result = result.filter((item) => {
          if (def.filterKey === "artist") {
            return matchesArtist(item, id);
          }
          if (def.filterKey === "tag") {
            return item.tags?.some((t: any) => t?._id === id) ?? false;
          }
          if (def.filterKey === "tagProduct") {
            return item.tagsProduct?.some((t: any) => t?._id === id) ?? false;
          }
          if (def.filterKey === "chercheur") {
            return item.chercheur?._id === id;
          }
          if (def.filterKey === "language") {
            return (
              item.variants?.some((v: any) =>
                v?.selectedOptions?.some(
                  (o: any) =>
                    isLanguageOptionName(o.name) &&
                    o.value &&
                    normalizeLanguageValue(o.value) === id,
                ),
              ) ?? false
            );
          }
          return true;
        });
      }
    }
    if (def._type === "filterCheckbox") {
      const id = activeFilters[def.filterKey];
      if (id) {
        result = result.filter((item) => {
          if (def.filterKey === "artist") {
            return matchesArtist(item, id);
          }
          if (def.filterKey === "tag") {
            return item.tags?.some((t: any) => t?._id === id) ?? false;
          }
          if (def.filterKey === "chercheur") {
            return item.chercheur?._id === id;
          }
          return true;
        });
      }
    }

    // filterRadio — single select: exact match (===)
    if (def._type === "filterRadio") {
      const id = activeFilters[def.filterKey];
      if (id) {
        result = result.filter((item) => {
          if (def.filterKey === "artist") {
            return matchesArtist(item, id);
          }
          if (def.filterKey === "tag") {
            return item.tags?.some((t: any) => t?._id === id) ?? false;
          }
          if (def.filterKey === "chercheur") {
            return item.chercheur?._id === id;
          }
          return true;
        });
      }
    }

    // filterToggle — single boolean checkbox
    if (def._type === "filterToggle") {
      const checked = activeFilters[def.filterKey] === "true";
      if (checked) {
        result = result.filter((item) => {
          if (def.filterKey === "inStock") {
            return item.totalInventory > 0;
            return !!item.inStock;
          }
          return true;
        });
      }
    }
  }

  return result;
};
