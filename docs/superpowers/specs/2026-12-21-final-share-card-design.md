# Share card: what I need on my final

**Why:** in finals season students already post "I need a 94 on this final". A card they can send
puts 4pointO in the group chat, and the page behind it is useful to whoever opens it, even without
an account. It is the second sharing loop, after class invite links.

**What a student gets**
- A **Share** button by the answer in the Finals widget. Visitors looking at the sample student
  don't see it: those grades are made up.
- A small window: a preview of the picture, a **Show the class** switch (off), **Share link** and
  **Save picture**.
- The card says "What I need on my final", then "72%" and "for an A in CS 146", or that they keep
  the letter even with a 0, or that it isn't happening on the final alone.
- The link opens `/final`: the friend's result, then "What do you need?" with three fields (grade
  now, what the final is worth, the letter). It answers right there. Signing up comes after.
  Without a result in the link, `/final` is just the calculator, for people who type the address
  they saw on a picture.

**Privacy**
- The card and the link never carry the current grade or the final's weight. A classmate who knows
  the weight could still work the grade out, so the class is off until the student turns it on, and
  the window says so.
- Everything is in the link. Nothing is saved, and what a friend types stays in their browser.

**Approaches considered**
1. **Link plus picture (picked).** Links work in group chats and Discord, pictures on Instagram.
2. Link only: simpler, but a link does little in an Instagram post.

**Not in this change:** counting shares on the numbers page. It needs another migration; opening the
page counts as an ordinary visit.

## Plan (builder's calls)

1. `components/dashboard/finals.ts`: `asNeed(needed)` gives a whole percent, `"safe"` or `"out"`,
   and `needLabel` / `needLine` word it. The widget, the card and the page all use them, so they
   can't disagree. `asNeed` ignores floating point dust (27 / 0.3 must read 90%, not 91%).
2. `components/dashboard/finalShare.ts`: `finalParams`, `finalHref`, `readFinal`, `cardCopy`.
   `/final?need=72&for=A&class=CS+146`; anything that isn't a real letter, percent or class code is
   dropped, so a made-up link can't put other words on the card.
3. `app/final/image/route.tsx`: 1200×630 for link previews, 1080×1350 with `shape=tall` to save.
   The tall one prints the address, since a picture can't be tapped.
4. `app/final/page.tsx` and `components/FinalResult.tsx`: the page. `utils/siteOrigin.ts` and
   `utils/shareLink.ts` are shared with class invites.
5. `components/dashboard/ShareFinal.tsx`: the button and window. On a phone both buttons use the
   share sheet; elsewhere the link is copied and the picture downloaded.
6. Tests: unit tests for 1 and 2; `e2e/final.e2e.ts` for the page, picture and window; `/final` in
   the accessibility scan.
