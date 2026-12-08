import { Fragment } from "react";
import website from "@/app/config/website";
import { Metadata, NextPage } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { getClient } from "@/app/sanity-api/sanity.client";
import { PROGRAMME_QUERY_RESULT } from "@/app/sanity-api/types/sanity.types";
import { getProgramme, PROGRAMME_QUERY } from "@/app/sanity-api/sanity-queries";
import PageHeader from "@/app/components/PageHeader";
import CardExhibition from "@/app/components/ui/cards/CardExhibition";
import CardEvent from "@/app/components/ui/cards/CardEvent";
import Modules from "@/app/components/modules";
import {
  ExhibitionExpanded,
  EventExpanded,
} from "@/app/sanity-api/types/sanity-expanded.types";

type Params = Promise<{ slug: string }>;
type PageProps = { params: Params };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProgramme(slug);
  return {
    title: `${data?.seo?.metaTitle || data?.title?.fr || ""}`,
    description: data?.seo?.metaDescription,
    openGraph: {
      images: data?.seo?.metaImage?.asset?.url || website.image,
    },
  };
}

const ArtistTemplate: NextPage<PageProps> = async ({ params }) => {
  const { isEnabled } = await draftMode();
  const { slug } = await params;

  const data: PROGRAMME_QUERY_RESULT = isEnabled
    ? await getClient({ token: process.env.SANITY_API_READ_TOKEN }).fetch(
        PROGRAMME_QUERY,
        { slug },
      )
    : await getProgramme(slug);

  if (!data) return notFound();

  return (
    <div
      className='template template--programme'
      data-template='programme'
      data-slug={data.slug?.current || ""}>
      <PageHeader h1={data.title} />
      {data.modules && <Modules modules={data.modules as any} />}
    </div>
  );
};

export default ArtistTemplate;

// Pas de pré-rendu au build : chaque page est générée à la première visite
// puis servie depuis le cache ISR (revalidée par le webhook Sanity).
// Sans cette fonction, la route serait rendue à chaque requête.
export async function generateStaticParams() {
  return [];
}
