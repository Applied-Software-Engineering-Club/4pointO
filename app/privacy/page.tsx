import type { Metadata } from "next";
import Link from "next/link";
import { DeleteAccount } from "@/components/DeleteAccount";
import { isLocalPreview } from "@/utils/preview";
import { getAuthUser } from "@/utils/supabase/server";

export const metadata: Metadata = { title: "Privacy · 4pointO" };

const updated = "December 16, 2026";
const issues = "https://github.com/Applied-Software-Engineering-Club/4pointO/issues";

/** What 4pointO keeps, where it goes, and how to delete it. Keep it in step with the database and the APIs. */
export default async function PrivacyPage() {
  const user = isLocalPreview() ? null : await getAuthUser();
  return (
    <div className="app-window">
      <nav className="app-window-bar" aria-label="Window">
        <Link href="/" className="window-close" aria-label="Close and return to your desktop"><span aria-hidden="true">←</span> Desktop</Link>
        <span className="window-title"><strong>Privacy</strong></span>
      </nav>
      <div className="app-window-body">
        <main className="app-pane privacy">
          <header className="pane-heading">
            <div>
              <h1>Privacy</h1>
              <p>What 4pointO keeps, who else handles it, and how to delete it. Last updated {updated}.</p>
            </div>
          </header>

          <p className="privacy-lead">4pointO is built by students in SJSU’s Applied Software Engineering Club. It isn’t an official SJSU service. We don’t sell your data, show ads, or share what you save with SJSU or your professors.</p>

          <section className="pane-section" aria-labelledby="privacy-account">
            <h2 id="privacy-account" className="pane-title">Saved with your account</h2>
            <ul className="privacy-list">
              <li><strong>Who you are.</strong> Your SJSU email and first name. If you sign in with Google, your name and profile photo from Google.</li>
              <li><strong>Your classes.</strong> Course numbers and names, meeting times, and your progress.</li>
              <li><strong>Assignments and calendar events.</strong> The ones you add, and the ones imported from a syllabus or from Canvas.</li>
              <li><strong>Grades.</strong> The courses and grades you add in Grades, or bring in from a screenshot or transcript.</li>
              <li><strong>Your Canvas calendar link.</strong> We use it only to copy your due dates. It’s a private link, so you can disconnect Canvas in Courses at any time, and we delete it.</li>
              <li><strong>Reminders.</strong> The browsers and phones where you turned on morning reminders.</li>
              <li><strong>Professor reviews.</strong> Reviews you write and your votes. Other students see reviews without your name.</li>
            </ul>
          </section>

          <section className="pane-section" aria-labelledby="privacy-device">
            <h2 id="privacy-device" className="pane-title">Kept only on this device</h2>
            <p className="privacy-text">Your notes, widget layout, wallpaper, checked-off items, what-if grades and tour progress stay in this browser. We never see them. Clearing this site’s data in your browser removes them.</p>
          </section>

          <section className="pane-section" aria-labelledby="privacy-counts">
            <h2 id="privacy-counts" className="pane-title">Counted, not tracked</h2>
            <p className="privacy-text">To see whether 4pointO is working for students, we count how many people visit, look around, sign up, finish setup and come back in their first week. We keep only the total for each day, never who did what. Your browser remembers which steps it already counted, so a reload doesn’t count twice. Invite links count how often they’re opened and used, along with the class code.</p>
          </section>

          <section className="pane-section" aria-labelledby="privacy-read">
            <h2 id="privacy-read" className="pane-title">Read, then thrown away</h2>
            <ul className="privacy-list">
              <li><strong>Syllabus PDFs and transcripts</strong> are read on our server to find due dates or the classes you’ve taken. The files aren’t kept. Only the results you choose to save are.</li>
              <li><strong>Canvas grade screenshots</strong> are read in your own browser and never uploaded.</li>
              <li><strong>Your degree plan</strong> isn’t saved after you leave the Degree page.</li>
            </ul>
          </section>

          <section className="pane-section" aria-labelledby="privacy-others">
            <h2 id="privacy-others" className="pane-title">Who else handles it</h2>
            <ul className="privacy-list">
              <li><strong>Supabase</strong> stores your account and the data above, and handles signing in.</li>
              <li><strong>Vercel</strong> hosts 4pointO and runs the server that reads syllabi and transcripts.</li>
              <li><strong>Google</strong>, if you choose to sign in with Google.</li>
              <li><strong>Canvas</strong>, which we ask for your calendar when you connect it.</li>
              <li><strong>Your browser’s notification service</strong> (Apple, Google or Mozilla) delivers morning reminders. The message is encrypted on the way, so the service can’t read what’s due.</li>
            </ul>
          </section>

          <section className="pane-section" aria-labelledby="privacy-delete">
            <h2 id="privacy-delete" className="pane-title">Delete your account</h2>
            <p className="privacy-text">This removes everything saved with your account right away, and clears your notes and layout from this browser. You can turn off reminders in the account menu, or disconnect Canvas in Courses, without deleting anything else.</p>
            {user
              ? <DeleteAccount userId={user.id} email={user.email ?? null} />
              : <p className="pane-note">Sign in to delete your account.</p>}
          </section>

          <section className="pane-section" aria-labelledby="privacy-questions">
            <h2 id="privacy-questions" className="pane-title">Questions</h2>
            <p className="privacy-text">Open an issue on <a href={issues} target="_blank" rel="noreferrer">our GitHub page</a>. Issues there are public, so please leave out your email and anything personal.</p>
          </section>
        </main>
      </div>
    </div>
  );
}
