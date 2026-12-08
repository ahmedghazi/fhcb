"use client";
import React, {
  createContext,
  useContext,
  ReactNode,
  useState,
  useLayoutEffect,
} from "react";
import { LOCALE_COOKIE_NAME, LOCALE_COOKIE_MAX_AGE } from "@/app/config/cookies";

interface LocaleContextProps {
  children: ReactNode;
  initialLocale?: string;
}

type ContextProps = {
  locale: string;
  dispatch: React.Dispatch<React.SetStateAction<string>>;
};

const LocaleContext = createContext<ContextProps>({} as ContextProps);

export const LocaleContextProvider = ({
  children,
  initialLocale = "fr",
}: LocaleContextProps) => {
  const [locale, setLocale] = useState<string>(initialLocale);

  // Le serveur rend toujours en "fr" (pages statiques) : on applique ici la
  // langue enregistrée, avant le premier affichage côté client. Le script
  // inline du layout masque la page (html.locale-pending) en attendant.
  useLayoutEffect(() => {
    const saved = document.cookie.match(
      new RegExp(`(?:^|; )${LOCALE_COOKIE_NAME}=([^;]*)`),
    )?.[1];
    if (saved === "en" && locale !== "en") {
      // Voulu : synchro unique depuis le cookie, avant le premier affichage
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocale("en");
      return;
    }
    document.documentElement.lang = locale;
    document.documentElement.classList.remove("locale-pending");
  }, [locale]);

  const dispatch: React.Dispatch<React.SetStateAction<string>> = (value) => {
    setLocale((prev) => {
      const next = typeof value === "function" ? value(prev) : value;
      if (typeof document !== "undefined") {
        document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax`;
      }
      return next;
    });
  };

  return (
    <LocaleContext.Provider value={{ locale, dispatch }}>
      {children}
    </LocaleContext.Provider>
  );
};

export default function useLocale() {
  return useContext(LocaleContext);
}
