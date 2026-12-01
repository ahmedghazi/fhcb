import Script from "next/script";
import website from "../config/website";

const ScriptGA = () => {
  //<script type="text/javascript" src="https://widget.weezevent.com/weez.js"  async defer></script>
  const GA4 = website.googleAnalyticsID;
  return (
    <>
      <Script
        defer
        src='https://www.googletagmanager.com'
        strategy='afterInteractive'
      />
      <Script id='google-analytics'>
        {`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());

        gtag('config', '${GA4}');
        `}
      </Script>
    </>
  );
};

export default ScriptGA;
