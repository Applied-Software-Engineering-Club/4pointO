import { Suspense } from "react";
import Link from "next/link";
import { AccountMenu } from "@/components/AccountMenu";
import { AuthDialog } from "@/components/AuthDialog";
import { getAuthUser } from "@/utils/supabase/server";
import { isLocalPreview } from "@/utils/preview";
import { Brand } from "./Brand";
import { HeaderTools } from "./HeaderTools";
import { WorkspaceNav } from "./WorkspaceNav";

function accountAvatar(metadata: Record<string, unknown> | undefined) {
  const value = metadata?.avatar_url ?? metadata?.picture;
  return typeof value === "string" && value.startsWith("https://") ? value : null;
}

export async function NavBar() {
  const preview = isLocalPreview();
  const user = preview ? null : await getAuthUser();

  return (
    <header className="workspace-header" style={{ viewTransitionName: "os-header" }}>
      <div className="header-brand">
        <Link
          href="/"
          className="wordmark"
          aria-label="4pointO desktop"
          transitionTypes={["app-close"]}
        >
          <Brand />
        </Link>
        <span className="semester-context">{preview ? "Fall 2026 · Week 8" : `${new Date().getMonth() < 6 ? "Spring" : "Fall"} ${new Date().getFullYear()}`}</span>
      </div>
      <Suspense fallback={<div className="workspace-tabs" />}><WorkspaceNav /></Suspense>
        <div className="header-account"><HeaderTools />
          {preview ? <span className="profile-circle" aria-label="Sample profile for Maya" title="Sample workspace">MC</span> : user ? (
            <AccountMenu
              avatarUrl={accountAvatar(user.user_metadata)}
              email={user.email ?? null}
            />
          ) : (
            <Suspense fallback={null}>
              <AuthDialog />
            </Suspense>
          )}
        </div>
    </header>
  );
}
