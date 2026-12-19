import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format, parseISO } from "date-fns";
import { campusDay } from "@/utils/funnel/steps";
import { cleanRows, funnelOrder, sampleFunnel, stepLabels, summarize, type FunnelRow } from "@/utils/funnel/report";
import { isLocalPreview } from "@/utils/preview";
import { createClient, getAuthUser } from "@/utils/supabase/server";

export const metadata: Metadata = { title: "Numbers · 4pointO", robots: { index: false, follow: false } };

const columns = [...funnelOrder, "invite_view"] as const;
const shortLabels: Record<(typeof columns)[number], string> = { visit: "Visited", sample: "Looked around", signup: "Signed up", setup: "Set up", return: "Came back", invite_view: "Invites opened" };

/** The signup funnel for the club: only admins (see the funnel_counts migration) get past the 404. */
export default async function NumbersPage() {
  const today = campusDay();
  const preview = isLocalPreview();
  let rows: FunnelRow[];
  if (preview) rows = sampleFunnel(today);
  else {
    if (!(await getAuthUser())) notFound();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("funnel_report", { p_days: 30 });
    if (error) notFound();
    rows = cleanRows(data);
  }
  const { funnel, invites, days } = summarize(rows, today);
  const top = Math.max(1, funnel[0].count);
  return (
    <div className="app-window">
      <nav className="app-window-bar" aria-label="Window">
        <Link href="/" className="window-close" aria-label="Close and return to your desktop"><span aria-hidden="true">←</span> Desktop</Link>
        <span className="window-title"><strong>Numbers</strong></span>
      </nav>
      <div className="app-window-body">
        <main className="app-pane numbers">
          <header className="pane-heading">
            <div>
              <h1>Numbers</h1>
              <p>The last 30 days, counted on campus time. Only totals are kept, never who did what. A browser counts each step once a day.</p>
            </div>
          </header>
          {preview && <p className="numbers-sample" role="note">Sample numbers. The live site shows real ones.</p>}

          <section aria-labelledby="numbers-funnel">
            <h2 id="numbers-funnel">From first visit to coming back</h2>
            <ol className="numbers-funnel">
              {funnel.map((item) => <li key={item.step}>
                <span className="numbers-label">{item.label}</span>
                <span className="numbers-bar" aria-hidden="true"><span style={{ "--fill": item.count / top } as CSSProperties} /></span>
                <strong>{item.count.toLocaleString("en-US")}</strong>
                <span className="numbers-rate">{item.ofBefore === null ? "" : `${item.ofBefore}% of the step before`}</span>
              </li>)}
            </ol>
            <p className="numbers-note">Visits and looking around count visitors who aren&apos;t signed in. Sign-ups include accounts not yet confirmed by email.</p>
          </section>

          <section aria-labelledby="numbers-invites">
            <h2 id="numbers-invites">Invite links</h2>
            <div className="numbers-stats">
              <p><strong>{invites.opened.toLocaleString("en-US")}</strong>{stepLabels.invite_view}</p>
              <p><strong>{invites.added.toLocaleString("en-US")}</strong>{stepLabels.invite_added}</p>
            </div>
            {invites.classes.length > 0
              ? <table className="numbers-table">
                <caption className="sr-only">Invite links by class</caption>
                <thead><tr><th scope="col">Class</th><th scope="col">Opened</th><th scope="col">Added</th></tr></thead>
                <tbody>{invites.classes.map((item) => <tr key={item.code}><th scope="row">{item.code}</th><td>{item.opened}</td><td>{item.added}</td></tr>)}</tbody>
              </table>
              : <p className="numbers-note">No invite links opened yet.</p>}
          </section>

          <section aria-labelledby="numbers-days">
            <h2 id="numbers-days">Last two weeks</h2>
            <div className="numbers-scroll">
              <table className="numbers-table">
                <caption className="sr-only">Each step by day, newest first</caption>
                <thead><tr><th scope="col">Day</th>{columns.map((step) => <th key={step} scope="col">{shortLabels[step]}</th>)}</tr></thead>
                <tbody>{days.map((row) => <tr key={row.day}><th scope="row">{format(parseISO(row.day), "EEE, MMM d")}</th>{columns.map((step) => <td key={step}>{row.counts[step]}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
