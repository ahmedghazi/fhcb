import { SidebarGeneriqueExpanded } from "@/app/sanity-api/types/sanity-expanded.types";
import {
  _linkResolver,
  _localizeField,
  _localizeText,
} from "@/app/sanity-api/utils";
import React from "react";
import clsx from "clsx";
import Figure from "./Figure";
import Link from "next/link";
import BtnAddToCart from "../shop/BtnAddToCart";

type Props = {
  input: SidebarGeneriqueExpanded;
};

// keyVal ou partenaire référencé, normalisé par le fragment sidebarPartner
type PartnerItem = {
  title?: unknown;
  text?: unknown;
  image?: { asset?: unknown } | null;
} | null;

type PartnerListProps = {
  items?: ReadonlyArray<unknown> | null;
  label: string;
  className?: string;
};

const PartnerList = ({ items, label, className }: PartnerListProps) => {
  if (!items || items.length === 0) return null;
  return (
    <div className={clsx("sidebar__item", className)}>
      <h3 className='c-tag underline'>{label}</h3>
      <ul>
        {(items as PartnerItem[]).map((item, i) =>
          item ? (
            <li key={i}>
              {Boolean(item.title) && (
                <div>{_localizeField(item.title) || ""}</div>
              )}
              {Boolean(item.text) && (
                <div className='c-body--tight'>
                  {_localizeField(item.text) || ""}
                </div>
              )}
              {Boolean(item.image?.asset) && (
                <Figure
                  asset={item.image?.asset}
                  width={288}
                  sizes='96px'
                />
              )}
            </li>
          ) : null,
        )}
      </ul>
    </div>
  );
};

const Sidebar = ({ input }: Props) => {
  const {
    commissariat,
    coProduction,
    partenaires,
    partenairesMedia,
    products,
    keyVal,
  } = input;
  console.log("Sidebar", input);
  return (
    <aside className='sidebar'>
      {commissariat && (
        <div className='sidebar__item sidebar__commissariat'>
          <h3 className='c-tag underline'>{_localizeText("commissariat")}</h3>
          <ul>
            {commissariat.map((item, i) => (
              <li key={i}>
                {item.title && <div>{_localizeField(item.title) || ""}</div>}
                {item.text && (
                  <div className='c-body--tight'>
                    {_localizeField(item.text) || ""}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <PartnerList
        items={coProduction}
        label={_localizeText("coProduction")}
        className='sidebar__coproduction'
      />
      <PartnerList
        items={partenaires}
        label={_localizeText("partenaires")}
        className='sidebar__partenaires'
      />
      <PartnerList
        items={partenairesMedia}
        label={_localizeText("partenairesMedia")}
      />
      {products && (
        <div className='sidebar__item sidebar__products'>
          <ul>
            {products.map((item, i) => (
              <li key={i} className='mb-md' title={_localizeField(item.title)}>
                {item && (
                  <div className='flex flex-col gap-xs'>
                    <Figure
                      asset={item?.imageCover?.asset}
                      // width={200}
                      sizes='(max-width: 767px) 100vw, 25vw'
                    />

                    <BtnAddToCart input={item} />
                    {/* <Link className='btn' href={_linkResolver(item)}>
                      {_localizeText("buy")}
                    </Link> */}
                    {/* {item.exhibition && (
                      <Link
                        className='btn'
                        href={_linkResolver(item.exhibition)}>
                        {_localizeText("discoverTheExhibition")}
                      </Link>
                    )} */}
                    {/* <pre>{JSON.stringify(item, null, 2)}</pre> */}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {keyVal && (
        <div className='sidebar__item sidebar__keyVal'>
          {/* <pre>{JSON.stringify(keyVal, null, 2)}</pre> */}
          {/* <h3 className='c-tag underline'>{_localizeText("keyVal")}</h3> */}
          <ul>
            {keyVal.map((item, i) => (
              <li key={i}>
                {item.title && _localizeField(item.title) && (
                  <>
                    {item.title && (
                      // <div>{_localizeField(item.title) || ""}</div>
                      <h3 className='c-tag underline'>
                        {_localizeField(item.title)}
                      </h3>
                    )}
                    {item.text && (
                      <div className='c-body--tight'>
                        {_localizeField(item.text) || ""}
                      </div>
                    )}
                    {item.image && item.image.asset && (
                      <Figure
                        asset={item.image.asset}
                        width={288}
                        sizes='96px'
                      />
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* <pre>{JSON.stringify(products, null, 2)}</pre> */}
    </aside>
  );
};

export default Sidebar;
