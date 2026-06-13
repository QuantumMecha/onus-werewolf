/**
 * Dev-only multi-player test harness — not available in production.
 *
 * Each iframe loads the real site at /?devPlayer=N, which triggers auto
 * setup: player 1 creates the room, players 2+ wait for the room code via
 * BroadcastChannel then auto-join.
 *
 * Usage: npm run dev → open http://localhost:3000/dev
 */
import { useEffect, useState } from "react";
import type { GetServerSideProps, NextPage } from "next";

export const getServerSideProps: GetServerSideProps = () => {
  if (process.env.NODE_ENV !== "development") {
    return Promise.resolve({ notFound: true as const });
  }
  return Promise.resolve({ props: {} });
};

// Change to test with more players. Remember: you need playerCount + 3 roles.
const PANEL_COUNT = 3;

const FRAME_W = 390;
const FRAME_H = 820;

const DevPage: NextPage = () => {
  // Iframes are only rendered after this effect runs, guaranteeing that
  // dev_room_code is cleared before any iframe can read it.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    localStorage.removeItem("dev_room_code");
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
      <p style={{ color: "#555", fontSize: "11px", fontFamily: "monospace", margin: 0 }}>
        🧪 dev harness — {PANEL_COUNT} players — auto-setup on load — 404 in production
      </p>

      <div style={{ display: "flex", gap: "12px", overflowX: "auto", alignItems: "flex-start" }}>
        {ready && Array.from({ length: PANEL_COUNT }, (_, i) => (
          <div key={i} style={{ flexShrink: 0 }}>
            <p style={{ color: "#444", fontSize: "10px", fontFamily: "monospace", textAlign: "center", margin: "0 0 4px" }}>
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
