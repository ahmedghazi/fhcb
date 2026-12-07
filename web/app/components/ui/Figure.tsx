import website from "@/app/config/website";
import { urlFor } from "@/app/sanity-api/sanity-utils";
import clsx from "clsx";
import Image from "next/image";
import React, { useEffect, useRef } from "react";
// import ImagePixelated from "./ImagePixelated";
import ImageDarkroom from "./ImageDarkRoom4";

type Props = {
  asset: any;
  width?: number;
  alt?: string | any;
  caption?: string;
  author?: string;
  copyright?: string;
  sizes?: string;
  darkroom?: boolean;
};

const Figure = ({
  asset,
  width = 2000,
  alt = website.title,
  caption,
  author,
  copyright,
  sizes = "100vw",
  darkroom = true,
}: Props) => {
  const isLandscape =
    asset?.metadata?.dimensions?.width > asset?.metadata?.dimensions?.height;
  const src = urlFor(asset, width);
  const withCaption = caption || author || copyright;
  const figureRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const figureEl = figureRef.current;
    const wrapper = figureEl?.querySelector(".darkroom-wrapper");
    if (!figureEl || !wrapper) return;
    const sync = () =>
      figureEl.style.setProperty(
        "--fig-img-w",
        wrapper.getBoundingClientRect().width + "px",
      );
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [src]);

  if (!src) return null;
  return (
    <figure
      ref={figureRef}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
      onDragStart={(e) => e.preventDefault()}
      className={clsx(
        "figure",
        isLandscape && "figure--is-landscape",
        !isLandscape && "figure--is-portrait",
        withCaption && "figure--with-caption",
      )}>
      {darkroom && (
        <ImageDarkroom
          duration={200}
          src={urlFor(asset, width)}
          width={asset?.metadata?.dimensions?.width || width}
          height={asset?.metadata?.dimensions?.height || width}
          alt={alt || ""}
          sizes={sizes}
          style={{
            width: "100%",
            height: "auto",
            aspectRatio: `${asset?.metadata?.dimensions?.width} / ${asset?.metadata?.dimensions?.height}`,
          }}
          // placeholder={asset?.metadata?.lqip ? "blur" : "empty"}
          blurDataURL={asset?.metadata?.lqip}
        />
      )}
      {!darkroom && (
        <Image
          src={urlFor(asset, width)}
          width={asset?.metadata?.dimensions?.width || width}
          height={asset?.metadata?.dimensions?.height || width}
          alt={alt || ""}
          sizes={sizes}
          style={{
            width: "100%",
            height: "auto",
            aspectRatio: `${asset?.metadata?.dimensions?.width} / ${asset?.metadata?.dimensions?.height}`,
          }}
          // placeholder={asset?.metadata?.lqip ? "blur" : "empty"}
          blurDataURL={asset?.metadata?.lqip}
        />
      )}
      {withCaption && (
        <figcaption>
          {author && (
            <span className='c-caption figcaption--author'>{author}, </span>
          )}
          <span className='c-caption caption figcaption--caption'>
            {caption}
          </span>

          {author && copyright && (
            <span className='c-credits figcaption--separator'> | </span>
          )}
          {copyright && (
            <span className='c-credits figcaption--copyright'>
              {" "}
              © {copyright}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
};

export default Figure;

{
  /* <Image
        src={urlFor(asset, width)}
        width={asset?.metadata?.dimensions?.width || width}
        height={asset?.metadata?.dimensions?.height || width}
        alt={alt || ""}
        sizes={sizes}
        style={{
          width: "100%",
          height: "auto",
          aspectRatio: `${asset?.metadata?.dimensions?.width} / ${asset?.metadata?.dimensions?.height}`,
          imageRendering: "pixelated",
        }}
        placeholder={asset?.metadata?.lqip ? "blur" : "empty"}
        blurDataURL={asset?.metadata?.lqip}
      /> */
}
{
  /* <ImagePixelated
        src={urlFor(asset, width)}
        width={asset?.metadata?.dimensions?.width || width}
        height={asset?.metadata?.dimensions?.height || width}
        alt={alt || ""}
        sizes={sizes}
        style={{
          width: "100%",
          height: "auto",
          aspectRatio: `${asset?.metadata?.dimensions?.width} / ${asset?.metadata?.dimensions?.height}`,
        }}
        // placeholder={asset?.metadata?.lqip ? "blur" : "empty"}
        blurDataURL={asset?.metadata?.lqip}
      /> */
}
