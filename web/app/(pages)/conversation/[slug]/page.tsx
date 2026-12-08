import React from "react";
import website from "@/app/config/website";
import { Metadata, NextPage } from "next";
import {
  getConversation,
  CONVERSATION_QUERY,
} from "@/app/sanity-api/sanity-queries";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { getClient } from "@/app/sanity-api/sanity.client";
import PageHeader from "@/app/components/PageHeader";
import { _localizeField } from "@/app/sanity-api/utils";
import { CONVERSATION_QUERY_RESULT } from "@/app/sanity-api/types/sanity.types";
import ContentConversation from "@/app/components/ContentConversation";
import Rebonds from "@/app/components/Rebonds";

type Params = Promise<{ slug: string }>;

type PageProps = {
  params: Params;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getConversation(slug);
  return {
    title: `${data?.seo?.metaTitle || data?.title?.fr || ""}`,
    description: data?.seo?.metaDescription,
    openGraph: {
      images: data?.seo?.metaImage?.asset?.url || website.image,
    },
  };
}

const ConversationTemplate: NextPage<PageProps> = async ({ params }) => {
  const { isEnabled } = await draftMode();
  const { slug } = await params;
  let data: CONVERSATION_QUERY_RESULT;
  if (isEnabled) {
    data = await getClient({ token: process.env.SANITY_API_READ_TOKEN }).fetch(
      CONVERSATION_QUERY,
      { slug },
    );
  } else {
    data = await getConversation(slug);
  }

  if (!data) return notFound();

  return (
    <div
      className='template template--conversation'
      data-template='conversation'
      data-slug={data.slug?.current || ""}>
      <PageHeader h1={data.title} subTitle={data.subTitle} />
      {/* <div className='container-fluid'>
        {data.video && <EmbedVideo embedUrl={data.video.embedUrl} />}
      </div> */}
      <ContentConversation input={data} />
      {data?.related && <Rebonds input={data?.related} />}
      {data?.rebonds && <Rebonds input={data?.rebonds} />}
      {/* <ContentModulaire input={data} /> */}
      {/* {data.related && <Rebonds input={data.related} />}
      {data.rebonds && <Rebonds input={data.rebonds} />} */}
    </div>
  );
};

export default ConversationTemplate;

// Pas de pré-rendu au build : chaque page est générée à la première visite
// puis servie depuis le cache ISR (revalidée par le webhook Sanity).
// Sans cette fonction, la route serait rendue à chaque requête.
export async function generateStaticParams() {
  return [];
}
