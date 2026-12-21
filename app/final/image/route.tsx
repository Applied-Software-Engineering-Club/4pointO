import { ImageResponse } from "next/og";
import { petals } from "@/components/Brand";
import { cardCopy, readFinal } from "@/components/dashboard/finalShare";
import { siteHost } from "@/utils/siteOrigin";

/**
 * The card for a shared final result: wide for the preview a chat app shows, or `shape=tall` to
 * save and post. A picture can't be tapped, so the tall one prints the address.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const tall = params.get("shape") === "tall";
  const result = readFinal(params);
  const copy = result ? cardCopy(result) : null;
  const muted = "#5d625c";
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: tall ? "104px 88px 88px" : "72px 80px", background: "#f4f1ea", color: "#222322", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", fontSize: tall ? 46 : 34, color: muted }}>{copy ? "What I need on my final" : "Know before finals week"}</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: copy ? (tall ? (copy.big.length > 4 ? 270 : 320) : 210) : tall ? 130 : 100, fontWeight: 700, letterSpacing: copy ? -10 : -4, lineHeight: 1 }}>{copy?.big ?? "What do you need on your final?"}</div>
        {copy && <div style={{ fontSize: tall ? 66 : 50, marginTop: tall ? 36 : 14, lineHeight: 1.2 }}>{copy.mine}</div>}
      </div>
      <div style={{ display: "flex", flexDirection: tall ? "column" : "row", alignItems: tall ? "flex-start" : "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width={tall ? 66 : 52} height={tall ? 70 : 55} viewBox="0 0 40 42">
            {petals.map((petal) => <path key={petal.fill} d={petal.d} fill={petal.fill} />)}
            <circle cx="20" cy="23" r="6" fill="#FF5543" />
          </svg>
          <div style={{ fontSize: tall ? 52 : 40, fontWeight: 700 }}>4pointO</div>
        </div>
        <div style={{ fontSize: tall ? 36 : 28, color: muted, marginTop: tall ? 22 : 0 }}>{tall ? `What do you need? ${siteHost}/final` : copy ? "What do you need on yours?" : "Free for SJSU students."}</div>
      </div>
    </div>,
    tall ? { width: 1080, height: 1350 } : { width: 1200, height: 630 },
  );
}
