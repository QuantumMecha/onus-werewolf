/**
 * Three players on one page, for trying a game by yourself. Also works on the
 * live site: every visit gets a room of its own, so it can't touch other games.
 *
 * Each iframe loads the real site at /?devPlayer=N, which sets itself up:
 * player 1 creates the room, the others wait for its code and join.
 *
 * Usage: open /dev, on the live site or after npm run dev
 */
import { useEffect, useState } from "react";
import type { NextPage } from "next";
import Head from "next/head";
import { v4 as uuidv4 } from "uuid";
import { DEV_ROOM_KEY } from "~/hooks/useDevSetup";
import { DEV_RUN_KEY } from "~/hooks/useSession";

// Change to test with more players. Remember: you need playerCount + 3 roles.
const PANEL_COUNT = 3;

const FRAME_W = 390;
const FRAME_H = 820;

const DevPage: NextPage = () => {
  // Iframes are only rendered after this effect runs, guaranteeing that the old
  // room code is gone before any iframe can read it. The frames share this
  // tab's sessionStorage, and nobody else's.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    sessionStorage.removeItem(DEV_ROOM_KEY);
    sessionStorage.setItem(DEV_RUN_KEY, uuidv4());
    setReady(true);
  }, []);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a0a0a",
        padding: "12px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <Head>
        <title>Test table · One Night Werewolf</title>
        <meta name="robots" content="noindex" />
      </Head>
      <p style={{ color: "#8a8a8a", fontSize: "11px", fontFamily: "monospace", margin: 0 }}>
        🧪 test table — {PANEL_COUNT} players — reload the page for a new game
      </p>

      <div style={{ display: "flex", gap: "12px", overflowX: "auto", alignItems: "flex-start" }}>
        {ready && Array.from({ length: PANEL_COUNT }, (_, i) => (
          <div key={i} style={{ flexShrink: 0 }}>
            <p style={{ color: "#8a8a8a", fontSize: "10px", fontFamily: "monospace", textAlign: "center", margin: "0 0 4px" }}>
              Player {i + 1}{i === 0 ? " (host)" : ""}
            </p>
            <iframe
              src={`/?devPlayer=${i + 1}`}
              width={FRAME_W}
              height={FRAME_H}
              style={{ display: "block", border: "1px solid #222", borderRadius: "16px" }}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

export default DevPage;
