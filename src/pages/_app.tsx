import type { AppProps } from "next/app";
import Head from "next/head";
import "@fontsource/grenze-gotisch/500.css";
import "@fontsource/grenze-gotisch/700.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "~/styles/globals.css";
import { GameSky } from "~/components/GameSky";
import { Toast } from "~/components/ui";
import { GameProvider } from "~/hooks/useGame";

export default function App({ Component, pageProps, router }: AppProps) {
  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#0c1226" />
        <meta name="description" content="One Night Werewolf where everybody acts at the same time." />
        <title>One Night Werewolf</title>
      </Head>
      {/* The dev page only holds frames, each with a game of its own */}
      {router.pathname === "/dev" ? (
        <Component {...pageProps} />
      ) : (
        <GameProvider>
          <GameSky />
          <Component {...pageProps} />
          <Toast />
        </GameProvider>
      )}
    </>
  );
}
