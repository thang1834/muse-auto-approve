# Muse Auto Approve

<p align="center"><a href="README.vi.md">Tiếng Việt</a></p>

Muse Auto Approve is a Chrome extension that clicks **Allow** or **Always allow** on muse.ai approval cards, so your tasks keep running instead of stalling while they wait for you — scheduled tasks most of all. You decide how much it may approve: only the sites, actions, and chats you trust, or everything.

When a card offers an "Always allow" option that covers a single site, the extension prefers it, so the same site stops asking.

> **Unofficial tool.** This extension is not affiliated with Meta or muse.ai.
>
> **Warning:** auto-approving skips the human check that stands between the assistant and the websites, messages, and posts it wants to touch. Only enable it if you are comfortable with that trade-off, and keep your trust rules as narrow as you can.

Current version: **1.0.1**. Source code: https://github.com/thang1834/muse-auto-approve

## Install

### Install script

macOS / Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/thang1834/muse-auto-approve/main/install.sh | bash
```

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/thang1834/muse-auto-approve/main/install.ps1 | iex
```

The script downloads the latest release (`muse-auto-approve.zip`) into `~/muse-auto-approve` (`%USERPROFILE%\muse-auto-approve` on Windows), unpacks it there, opens the browser's extensions page, and copies the folder path to your clipboard. Browsers do not let scripts install extensions directly, so you still finish the last steps yourself:

1. Turn on **Developer mode** on the extensions page.
2. Click **Load unpacked** and paste the copied folder path into the picker.
3. Reload any open muse.ai tabs, then pin the extension icon from the puzzle-piece menu.

Run the same command again to update to a newer release; your settings stay intact. After updating, click the reload icon on the extension card.

### Manual install

1. Download the release zip from https://github.com/thang1834/muse-auto-approve/releases, or clone the repository:
   ```bash
   git clone https://github.com/thang1834/muse-auto-approve.git
   ```
   If you downloaded the zip, unpack it first.
2. Open `chrome://extensions` (Coc Coc: `coccoc://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.
4. Reload any open muse.ai tabs and pin the extension icon so you can see its badge.

Install only one copy. Running two copies at once makes both of them react to the same approval cards.

The interface is available in English and Vietnamese, following your browser language by default; you can change it in Settings.

## Modes and trust rules

On first install, a welcome page asks which mode to use:

- **Trusted only** (recommended, and the default): a site, action, or chat the extension has not seen before waits for you. The toolbar icon shows a red badge with the number of waiting requests.
- **Allow everything**: every website request is approved. Action cards — posting, sending a message, and similar things that cannot be taken back — still wait, unless you turn on **Include actions** in Settings.

In trusted-only mode, open the popup when the badge appears and pick how far to trust the waiting request:

- **This site, from any chat** — approve this website no matter which chat asks.
- **This site, only from this chat** — approve this website only when this chat asks.
- **This action, from any chat / only from this chat** — for action cards, trust is stored by permission type (for example, sending email), so the same kind of action is recognized even when the card wording differs. Browser-upload cards are tied to their destination site, so trusting an upload only covers uploads to that site.
- **Everything from this chat** — approve every request from this chat, including actions. Save this for scheduled tasks you are sure about.
- **Just this once** — approve this one card and remember nothing.

The waiting card is clicked right away, and later cards that match a saved rule are approved automatically. In Settings you can review every rule, limit a site or action to specific chats, pause a rule without deleting it, read the activity log, and export or import your settings as a file.

Approvals that arrive from another chat or a scheduled task are opened for you (through the review banner or the approvals panel) and then handled by the same rules. A muse.ai tab must stay open for any of this to work; with no tab open, nothing is approved.

## Safety rules

These limits hold in every mode and cannot be switched off:

- **Checkout and purchase cards are never auto-approved.** If a card spends money, the popup only offers "Just this once", which you click yourself.
- **"Always allow" is only picked when it covers one site.** Broader options — every action of a connector, all web access for a task — are never chosen automatically; the extension clicks the one-time Allow instead, or nothing if there is no such button.
- **Only approval cards are clicked.** Buttons elsewhere on the page are left alone, and unrelated dialogs (delete confirmations and the like) are ignored.
- **When in doubt, it waits.** If a card's approval data cannot be read cleanly, or two reads of the same card disagree, the extension does not guess: the card stays waiting for you.
- **No double clicks.** The same approval is never clicked twice, even when it appears in both the chat and the side panel, and combined cards with several items are approved one item at a time.

## Privacy

The extension has no server and makes no network requests of its own. Its only permission is `storage`, and its content scripts run only on muse.ai pages.

- Settings and trust lists live in `chrome.storage.sync`, so Chrome syncs them between your own signed-in browsers through your Google account.
- The activity log (the most recent 200 approval cards) lives in `chrome.storage.local` on your computer and can be cleared at any time.
- Exporting settings creates a file on your computer; nothing is uploaded anywhere.

See [PRIVACY.md](PRIVACY.md) for the full policy.

## Development

The extension is plain JavaScript with no build step: `manifest.json` at the root, logic in `src/`, pages in `ui/`. See [docs/architecture.md](docs/architecture.md) for the module map, data flow, storage schema, and safety invariants.

Run the tests:

```bash
node --test tests/*.test.js
```

Package a release zip into `dist/`:

```bash
bash scripts/pack.sh
```

This writes `dist/muse-auto-approve-<version>.zip` and `dist/muse-auto-approve.zip`, containing only `manifest.json`, `src/`, `ui/`, and `icons/`.

Release history is in [CHANGELOG.md](CHANGELOG.md); open phase issues are listed in [docs/issue-catalog.md](docs/issue-catalog.md) (GĐ2 card-state testing and GĐ3 packaging/install docs/UI-change updates).

## License

MIT. See [LICENSE](LICENSE).
