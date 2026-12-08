import { SidebarGeneriqueExpanded } from "@/app/sanity-api/types/sanity-expanded.types";
import {
  _linkResolver,
  _localizeField,
  _localizeText,
} from "@/app/sanity-api/utils";
import React from "react";
import Figure from "./Figure";
import Link from "next/link";
import BtnAddToCart from "../shop/BtnAddToCart";

type Props = {
  input: SidebarGeneriqueExpanded;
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
      {coProduction && (
        <div className='sidebar__item sidebar__coproduction'>
          <h3 className='c-tag underline'>{_localizeText("coProduction")}</h3>
          {/* <pre>{JSON.stringify(coProduction, null, 2)}</pre> */}
          <ul>
            {coProduction.map((item, i) => (
              <li key={i}>
                <>
                  {item?.text && (
                    <div className='c-body--tight'>
                      {_localizeField(item?.text)}
                    </div>
                  )}
                  {item?._type === "partenaire" &&
                    item?.imageCover &&
                    item?.imageCover?.asset && (
                      <Figure
                        asset={item.imageCover.asset}
                        width={288}
                        sizes='96px'
                      />
                    )}
                </>
              </li>
            ))}
          </ul>
        </div>
      )}
      {partenaires && (
        <div className='sidebar__item sidebar__partenaires'>
          <h3 className='c-tag underline'>{_localizeText("partenaires")}</h3>
          <ul>
            {partenaires.map((item: any, i: number) => (
              <li key={i}>
                {item && (
                  <>
                    {item.title && (
                      <div>{_localizeField(item.title) || ""}</div>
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
      {partenairesMedia && (
        <div className='sidebar__item'>
          <h3 className='c-tag underline'>
            {_localizeText("partenairesMedia")}
          </h3>
          {/* <pre>{JSON.stringify(partenairesMedia, null, 2)}</pre> */}
          <ul>
            {partenairesMedia.map((item: any, i: number) => (
              <li key={i}>
                {item && (
                  <>
                    {/* <pre>{JSON.stringify(item, null, 2)}</pre> */}
                    {item && item.title && (
                      <div>{_localizeField(item.title) || ""}</div>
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
