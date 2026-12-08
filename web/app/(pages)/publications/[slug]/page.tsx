import website from "@/app/config/website";
import { Metadata, NextPage } from "next";
import { draftMode } from "next/headers";

import { getClient } from "@/app/sanity-api/sanity.client";
import {
  getProduct,
  getRandomProducts,
  PRODUCT_QUERY,
} from "@/app/sanity-api/sanity-queries";
import { notFound } from "next/navigation";
import ContentProduct from "@/app/components/ContentProduct";
import RebondsProducts from "@/app/components/RebondsProducts";
import Rebonds from "@/app/components/Rebonds";
import { _pickRelatedWithQuota } from "@/app/lib/utils";
import { _pickDocsRelated } from "@/app/sanity-api/utils";

type Params = Promise<{ slug: string }>;

type PageProps = {
  params: Params;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;

  const data = await getProduct(slug);
  return {
    title: `${data?.seo?.metaTitle || data?.title?.fr || ""}`,
    description: data?.seo?.metaDescription,
    openGraph: {
      images: data?.seo?.metaImage?.asset?.url || website.image,
    },
  };
}

const ProductPage: NextPage<PageProps> = async ({ params }) => {
  const { isEnabled } = await draftMode();
  const { slug } = await params;
  const data = isEnabled
    ? await getClient({ token: process.env.SANITY_API_READ_TOKEN }).fetch(
        PRODUCT_QUERY,
        { slug },
      )
    : await getProduct(slug);

  if (!data) return notFound();
  const randomProducts = await getRandomProducts(slug);
  const related = _pickRelatedWithQuota(
    [data.relatedProductsByArtist, data.relatedProductsByTag, randomProducts],
    [2, 1, 1],
    4,
  );
  return (
    <div className='template template--product' data-template='product'>
      {/* <PageHeader h1={data.title} /> */}
      <ContentProduct input={data} />
      {data.rebondsAuto?.map((rebond: any, i: number) => {
        const isDocsRelated =
          rebond?.items?.includes("docs-hcb-related") ||
          rebond?.items?.includes("docs-mf-related");
        const input = isDocsRelated
          ? [
              ...(rebond?.resolvedItems ?? []),
              ..._pickDocsRelated(rebond?.docsRelatedPool),
            ]
          : rebond?.resolvedItems;
        return (
          <Rebonds
            key={i}
            input={input}
            title={rebond?.title || undefined}
            items={rebond?.items}
          />
        );
      })}

      {related && related.length > 0 && (
        <Rebonds input={related} title='discoverToo' />
      )}
      {/* <RebondsProducts input={randomProducts} /> */}
      {/* <pre>{JSON.stringify(data.rebondsType?.items, null, 2)}</pre> */}
      {/* <Rebonds
        input={data.rebondsType?.resolvedItems}
        title={data.rebondsType?.title || undefined}
        items={data.rebondsType?.items}
      /> */}
    </div>
  );
};

export default ProductPage;

// Pas de pré-rendu au build : chaque page est générée à la première visite
// puis servie depuis le cache ISR (revalidée par le webhook Sanity).
// Sans cette fonction, la route serait rendue à chaque requête.
export async function generateStaticParams() {
  return [];
}
