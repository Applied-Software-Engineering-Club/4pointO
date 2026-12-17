import { ImageResponse } from "next/og";
import { petals } from "@/components/Brand";
import { inviteWhen, professorName, readInvite } from "@/apps/syllabus-tracker/backend/courses/invite";

/** The picture a chat app shows when an invite link is pasted: the class, big, and what 4pointO is. */
export async function GET(request: Request) {
  const invite = readInvite(new URL(request.url).searchParams);
  const facts = invite ? [invite.professor ? `Prof. ${professorName(invite.professor)}` : "", inviteWhen(invite)].filter(Boolean).join("  ·  ") : "";
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", background: "#f4f1ea", color: "#222322", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 30, color: "#5d625c" }}>{invite ? "A classmate shared a class" : "Your SJSU classes on one desktop"}</div>
        <div style={{ fontSize: invite ? 150 : 120, fontWeight: 700, letterSpacing: -4, marginTop: 18, lineHeight: 1 }}>{invite?.code ?? "4pointO"}</div>
        {invite?.title && <div style={{ fontSize: 50, marginTop: 22, lineHeight: 1.15 }}>{invite.title.length > 46 ? `${invite.title.slice(0, 45)}…` : invite.title}</div>}
        {facts && <div style={{ fontSize: 32, color: "#5d625c", marginTop: 20 }}>{facts}</div>}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="52" height="55" viewBox="0 0 40 42">
            {petals.map((petal) => <path key={petal.fill} d={petal.d} fill={petal.fill} />)}
            <circle cx="20" cy="23" r="6" fill="#FF5543" />
          </svg>
          <div style={{ fontSize: 40, fontWeight: 700 }}>4pointO</div>
        </div>
        <div style={{ fontSize: 28, color: "#5d625c" }}>Classes, due dates, grades and professors. Free for SJSU.</div>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
