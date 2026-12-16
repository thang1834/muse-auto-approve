# Architecture

Muse Auto Approve is a Manifest V3 Chrome extension written in plain JavaScript with no build step and no dependencies. Its only permission is `storage`, its content scripts run only on `muse.ai` pages, and it makes no network requests of its own.

## Module map

| File | World | Responsibility |
| --- | --- | --- |
| `src/rules.js` | shared | Pure decision logic: parsing a card into site/action/chat, matching trust rules, recognizing checkout/purchase cards, and choosing which button may be clicked. No DOM, no `chrome.*` calls, so it is unit-testable in Node. |
| `src/bridge.js` | MAIN (page) | Reads approval data the muse.ai page already holds — approval ID, permission type, upload destination, host field, per-button options, and the list of pending approvals — and publishes it as DOM attributes for the isolated-world script. |
| `src/content.js` | isolated | Scans the page for approval cards, applies the rules, clicks Allow / Always allow when allowed, opens approvals that arrive from other chats or scheduled tasks, and records activity and waiting requests. |
| `src/background.js` | service worker | Keeps the toolbar badge (number of waiting requests) up to date, handles first-install setup and the welcome page, and tracks pending requests per tab. |
| `src/i18n.js` | shared | Loads the English or Vietnamese message catalog, picks the language from settings or the browser, and formats dates and relative times. |
| `ui/` | extension pages | Popup (waiting requests, trust choices, recent activity), options page (mode, trust lists, activity log, backup export/import, language), and the first-install welcome page. |

`src/rules.js` is the single source of truth for every allow/deny decision. The UI pages and the content script both ask it; neither re-implements matching on its own.

## Why two content scripts

An isolated-world content script cannot see the page's own JavaScript state, and the most reliable description of an approval — its ID, permission type, and what each button actually grants — lives in that state, not in the visible text. So the work is split:

- `src/bridge.js` runs in the page's MAIN world. It locates approval cards, reads their structured approval data, and writes the facts it finds onto the DOM as attributes. It never clicks anything and never sends data anywhere.
- `src/content.js` runs in the isolated world, where `chrome.storage` is available. It reads those attributes, combines them with the user's settings and trust rules, and performs the click.

Button text matching exists only as a fallback for surfaces where structured data is unavailable (for example the side panel). The data-driven path does not depend on the interface language; the text fallback covers English and Vietnamese wording.

## Data flow

1. The bridge observes page changes and annotates each approval card and its buttons with the approval facts it can read, plus the set of approval IDs still pending anywhere in the account.
2. The content script scans on page changes and on a short interval. For each card it builds a normalized request — site or action, permission type, upload destination, source chat, purchase flag — and asks `src/rules.js` whether the current settings allow an automatic click, and if so, which button.
3. Immediately before clicking, the content script asks the bridge for a fresh read of that card and re-checks the decision against it. If the card changed, the data is missing, or the two reads disagree, the click is abandoned and the card is listed as waiting instead.
4. Approvals from other chats or scheduled tasks may be hidden behind a review banner or a collapsed panel row. When the pending list shows approvals that are not on screen, the content script opens the banner or panel so those cards enter the same scan; a set of untrusted approvals is not reopened repeatedly.
5. Every outcome is written to the activity log, and the waiting set is reported per tab so the background worker can maintain the badge. The popup reads the waiting set and the log; choosing a trust scope there saves a rule and lets the next scan click the card.

## Storage schema

### `chrome.storage.sync` — settings and trust lists

Synced by Chrome between the user's signed-in browsers.

| Key | Shape | Meaning |
| --- | --- | --- |
| `enabled` | boolean | Master on/off switch. |
| `mode` | `"trusted"` \| `"all"` | Trusted-only (default) or allow-everything. |
| `preferAlways` | boolean | Prefer a single-site "Always allow" button over one-time Allow. |
| `openBackground` | boolean | Open approvals arriving from other chats or scheduled tasks. |
| `includeActions` | boolean | In allow-everything mode, also approve action cards. |
| `lang` | `"auto"` \| `"en"` \| `"vi"` | Interface language. |
| `sites` | array of `{ id, host, sub, chats, on }` | Trusted sites; `sub` includes subdomains, `chats` limits the rule to named chats (empty means any chat), `on` pauses a rule without deleting it. |
| `actions` | array of `{ id, title, policy, site, sub, chats, on }` | Trusted actions, matched by permission type (`policy`) and, for browser uploads, destination `site`. |
| `chats` | array of `{ id, name, on }` | Chats whose every request is approved (except purchases). |

Imported settings are sanitized field by field before saving: unknown fields are dropped, hosts are normalized, and malformed rules are discarded rather than trusted.

### `chrome.storage.local` — device-only state

| Key | Shape | Meaning |
| --- | --- | --- |
| `log` | array, newest first, capped at 200 | Activity entries: time, site or action, chat, permission type, approval ID, and result (allowed, waiting, skipped, answered in muse). |
| `allowOnce` | array of request keys | "Just this once" approvals granted from the popup and not yet spent. |
| `dismissed` | array of request keys | Waiting requests the user hid from the popup. |
| `approvals` | number | Lifetime count of automatic approvals. |
| `museChats` | array of strings | Side-chat names seen on the page, offered as choices when editing chat limits. |
| `installedAt`, `welcomeShown` | number, boolean | First-install bookkeeping for the welcome page. |

### `chrome.storage.session` — per-browser-session state

| Key | Shape | Meaning |
| --- | --- | --- |
| `pendingByTab` | object mapping tab ID to waiting requests | Each muse.ai tab reports its own waiting set; the background worker merges them into the badge count. Entries are dropped when a tab closes or reloads. |

## Safety invariants

These are enforced in `src/rules.js` and re-checked at click time; no setting can override them.

1. **Purchases are never auto-approved.** A card is treated as a purchase from its structured approval data (checkout/purchase/payment fields), with card wording only as a fallback. The single exception is a "just this once" choice the user clicks in the popup.
2. **Unknown means wait.** If a card's purchase status cannot be confirmed from fresh data and the card is not plainly a website request, it is not clicked.
3. **"Always allow" is a whitelist.** Only options that grant a single site (or the plain always-allow option) may be picked automatically. Wider grants — all actions of a connector, all web access for a task — are never chosen; the one-time Allow is clicked instead, or nothing.
4. **Fail closed on disagreement.** If the card's data reads inconsistently, a button cannot be matched to the card's options, or the pre-click re-read differs from the scan, at most a confirmed one-time Allow may be clicked — never "Always allow" — and usually nothing is.
5. **One approval, one click.** Approvals are deduplicated by ID across the chat and side panel, combined cards are approved one item at a time with a settle delay, and repeat clicks on the same card are cooled down.
6. **Only approval cards.** Clicks happen only inside recognized approval cards; if the page marker ever disappears, the fallback requires both an Allow and a Deny button plus approval-related wording before it will consider a block.
7. **No exfiltration surface.** The extension holds no host permissions beyond its muse.ai content scripts, requests only `storage`, and contains no code that sends data anywhere.

## Known limits

- A muse.ai tab must stay open. The extension acts on cards rendered in that tab; with no tab open, approvals wait.
- Detection depends on muse.ai's page structure and approval data. A redesign can break card detection or the bridge's reads; the text fallback covers some of that, and unreadable cards are surfaced in the popup instead of being guessed at.
- Vietnamese approval-card wording is still being verified against live muse.ai cards. The data-driven path is language-independent, but the text fallback for Vietnamese is based on expected phrasing and may miss variants until real card samples confirm it.
- Action trust is by permission type, not by content: trusting "post to Threads" approves every such post, whatever it says and whichever account it uses. Chat-wide trust is broader still. Both are deliberate, and both deserve care.
- Trust lists sync through the user's Google account, so every signed-in browser with the extension installed applies the same rules.
