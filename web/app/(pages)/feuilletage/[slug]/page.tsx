import React from "react";
import website from "@/app/config/website";
import { Metadata, NextPage } from "next";
import {
  FEUILLETAGE_QUERY,
  getFeuilletage,
  getImageImages,
  IMAGE_IMAGES_QUERY,
} from "@/app/sanity-api/sanity-queries";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import ContentModulaire from "@/app/components/ContentModulaire";
import { getClient } from "@/app/sanity-api/sanity.client";
import PageHeader from "@/app/components/PageHeader";
import {
  _localizeField,
  _localizeText,
  _pickDocsRelated,
} from "@/app/sanity-api/utils";
import Embed from "@/app/components/ui/Embed";
// import CardImageImages from "@/app/components/ui/cards/CardImageImages";
// import RelatedImageImages from "@/app/components/RebondsImageImages";
// import { ImageImagesExpanded } from "@/app/sanity-api/types/sanity-expanded.types";
import { FEUILLETAGE_QUERY_RESULT } from "@/app/sanity-api/types/sanity.types";
// import Related from "@/app/components/Rebonds";
import Rebonds from "@/app/components/Rebonds";
import EmbedVideo from "@/app/components/ui/EmbedVideo";
import VideoJsonLd from "@/app/components/ui/VideoJsonLd";
import { getYouTubeNoCookieUrl, getYouTubeThumbnails } from "@/app/lib/utils";
import { urlFor } from "@/app/sanity-api/sanity-utils";

type Params = Promise<{ slug: string }>;

type PageProps = {
  params: Params;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getFeuilletage(slug);
  return {
    title: `${data?.seo?.metaTitle || data?.title?.fr || ""}`,
    description: data?.seo?.metaDescription,
    openGraph: {
      images: data?.seo?.metaImage?.asset?.url || website.image,
    },
  };
}

const FeuilletageTemplate: NextPage<PageProps> = async ({ params }) => {
  const { isEnabled } = await draftMode();
  const { slug } = await params;

  let data: FEUILLETAGE_QUERY_RESULT;
  if (isEnabled) {
    data = await getClient({ token: process.env.SANITY_API_READ_TOKEN }).fetch(
      FEUILLETAGE_QUERY,
      { slug },
    );
  } else {
    data = await getFeuilletage(slug);
  }

  if (!data) return notFound();

  let placeholderUrl: string | undefined;
  if (data.video) {
    if (data.imageCover) {
      placeholderUrl = urlFor(data.imageCover.asset);
    } else if (data.video.placeholder) {
      placeholderUrl = urlFor(data.video.placeholder.asset);
    }
  }

  return (
    <div
      className='template template--image-images'
      data-template='image-images'
      data-slug={data.slug?.current || ""}>
      <PageHeader
        tag={`FEUILLETAGE #${data.index}`}
        h1={data.subTitle || ""}
        subTitle={data.title}
      />
      <div className='container-fluid'>
        {data.video && (
          <EmbedVideo
            embedUrl={data.video.embedUrl}
            placeholderUrl={placeholderUrl}
          />
        )}
      </div>
      {data.video?.embedUrl && (
        <VideoJsonLd
          name={`FEUILLETAGE #${data.index} — ${data.title?.fr}`}
          description={data.seo?.metaDescription}
          thumbnailUrl={getYouTubeThumbnails(data.video.embedUrl)}
          uploadDate={data._createdAt}
          embedUrl={
            getYouTubeNoCookieUrl(data.video.embedUrl) || data.video.embedUrl
          }
        />
      )}
      <ContentModulaire input={data} />
      {/* {/* {data.related && <Rebonds input={data.related} />} */}
      {data.rebonds && <Rebonds input={data.rebonds} />}
      {/* {data.related && <Rebonds input={data.related} />} */}
      {/* <pre>{JSON.stringify(data.rebondsAuto, null, 2)}</pre> */}
      {data.rebondsAuto?.map((rebond, i) => {
        const isDocsRelated =
          rebond?.items?.includes("docs-hcb-related") ||
          rebond?.items?.includes("docs-mf-related");
        const input: any = isDocsRelated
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
    </div>
  );
};

export default FeuilletageTemplate;

// Pas de pré-rendu au build : chaque page est générée à la première visite
// puis servie depuis le cache ISR (revalidée par le webhook Sanity).
// Sans cette fonction, la route serait rendue à chaque requête.
export async function generateStaticParams() {
  return [];
}
