"use client";
import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import CardType from "./ui/cards/CardType";
import { _localizeText } from "../sanity-api/utils";

/**
 * Sur la 404, propose des contenus proches de l'URL demandée
 * (ex. ancienne URL /expositions/susan-meiselas → exposition de Susan Meiselas).
 */
const NotFoundSuggestions = () => {
  const pathname = usePathname();
  const [items, setItems] = useState<any[] | null>(null);
  const title = _localizeText("maybeLookingFor");

  useEffect(() => {
    if (!pathname || pathname === "/") return;
    const controller = new AbortController();
    fetch(`/api/search-404?path=${encodeURIComponent(pathname)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch(() => {});
    return () => controller.abort();
  }, [pathname]);

  if (!items || items.length === 0) return null;

  return (
    <section className='not-found-suggestions mt-lg'>
      <h2 className='c-h1_5 text-center'>{title}</h2>
      <div className='grid--centered'>
        {items.map((item, i) => (
          <CardType key={item._id || i} input={item} context='search' />
        ))}
      </div>
    </section>
  );
};

export default NotFoundSuggestions;
