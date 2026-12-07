import useCart from "@/app/context/CartContext";
import { urlFor } from "@/app/sanity-api/sanity-utils";
import { ProductExpanded } from "@/app/sanity-api/types/sanity-expanded.types";
import {
  PRODUCT_QUERY_RESULT,
  ProductVariant,
} from "@/app/sanity-api/types/sanity.types";
import {
  _linkResolver,
  _localizeField,
  _localizeText,
} from "@/app/sanity-api/utils";
import { artistsToString, isSimpleProduct as _isSimpleProduct } from "@/app/lib/utils";
import clsx from "clsx";
import React, { useEffect, useState } from "react";
import VariantsList from "./VariantsList";

type Props = {
  input: ProductExpanded;
};

const BtnAddToCart = ({ input }: Props) => {
  const { addToCart } = useCart();
  const { imageCover, title, price, variants } = input;
  const isSimpleProduct = _isSimpleProduct(variants);
  const localizedTitle = (_localizeField(title) as string) || "";
  const [variant, setVariant] = useState<ProductVariant | null>(null);

  const _handleAddToCart = () => {
    const activeVariant = isSimpleProduct ? variants?.[0] : variant;
    // Pas de repli sur l'ID produit : Shopify n'accepte que des IDs de variante
    // dans /cart/… (sinon 410 au checkout).
    const variantId = activeVariant?.shopifyVariantId;
    if (!variantId) {
      console.error("[cart] aucune variante Shopify pour", input.slug?.current);
      return;
    }
    addToCart({
      id: variantId.split("/").pop()!,
      title: localizedTitle,
      variant: !isSimpleProduct
        ? (activeVariant?.title ?? undefined)
        : undefined,
      price: activeVariant?.price ?? price ?? 0,
      image: imageCover?.asset ? urlFor(imageCover.asset, 200) : undefined,
      href: _linkResolver(input),
      artists: input.artistName
        ? input.artistName
        : artistsToString(input.artists),
    });
  };

  return (
    <div className='form-add-to-cart'>
      {!isSimpleProduct && (
        <VariantsList input={variants || []} onChange={setVariant} />
      )}
      <button
        className={clsx(
          "add-to-cart btn",
          !isSimpleProduct && !variant && "disabled",
        )}
        onClick={_handleAddToCart}>
        {_localizeText("addToCart")}
      </button>
    </div>
  );
};

export default BtnAddToCart;
