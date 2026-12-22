# PreClick AI

[Open PreClick](https://preclickai.github.io/) to look for common warning signs in links, messages, QR codes, screenshots, and files. Results are estimates. A clean result does not guarantee safety.

## GitHub Pages

The public site runs its checks on your device. No accounts, API keys, or hosted database are needed. A push to `main` runs the tests and publishes the static site using GitHub Actions. Set the repository's Pages source to **GitHub Actions**.

To build the same site locally with Node.js 24, run the following commands.

```sh
npm ci
npm test
node scripts/radar.mjs
npm run build:pages
```

Serve the generated `out/` folder at the root of a static HTTP server. The Pages build excludes the server routes, uses local fonts, and serves the Tesseract worker, OCR engine and English language data from the same site. To install PreClick on a phone, open it in your browser and choose **Add to Home Screen** or **Install**.

- **Links and messages** use built-in rules for suspicious wording and address patterns. The scanner never follows submitted links.
- **QR codes** are decoded locally. Check the destination before visiting it.
- **Screenshots** use English text recognition and the message rules. PreClick can miss small or blurry text and does not verify image authenticity.
- **Files** up to 500 MiB are read in chunks to calculate SHA-256. Checks inspect the name and first 1 KiB. This version has no malware database or antivirus engine.
- **History** keeps up to 50 results and short labels in this browser, including message previews and any links quoted in warnings. You can export or delete them on the History page. Original images and files are never saved in history.

## Shield, Scam Radar and Trust Center

[PreClick Shield](https://preclickai.github.io/shield/) reviews suspicious link clicks on supported pages after you grant site access. Its download checks run independently. Optional browser notifications use the public Radar feed. The Pages build packages the extension directly from the extension folder. On Windows it uses tar.exe and on Linux it uses zip. Unpacked installations require manual updates.

[Scam Radar](https://preclickai.github.io/radar/) lists dated [FTC consumer notices](https://consumer.ftc.gov/consumer-alerts) and [FBI IC3 advisories](https://www.ic3.gov/PSA). Pages is scheduled to refresh twice daily. If a source is unavailable, Radar keeps the previous notices and their last successful check date. Dates and headlines come from the publishers. Guidance is written by PreClick.

Web link and QR checks use an exact-hostname comparison with [Phishunt’s CC0 feed](https://github.com/0xDanielLopez/phishunt-feed). The build converts entries into SHA-256 digests and never visits the reported sites. The browser downloads the same list for every check. Matches are warning signs because hosts can be shared. Missing data or snapshots older than 48 hours trigger a coverage notice.

The [Trust Center](https://preclickai.github.io/trust/) explains storage, permissions, limitations and releases. [History](https://preclickai.github.io/history/) includes a local dashboard and saving preference. [Academy](https://preclickai.github.io/academy/) offers short interactive scam recognition scenarios.

## Windows download monitor and browser extension

[Download the Windows installer](https://github.com/PreClickAI/PreClickAI.github.io/releases/latest/download/PreClick-Setup.exe) or [use the portable ZIP](https://github.com/PreClickAI/PreClickAI.github.io/releases/latest/download/PreClick-Windows.zip). Close any older copy first. Use Windows 10 or 11 with .NET Framework 4.8. The app is unsigned. The personal startup shortcut is opt-in via the setup wizard or the checkbox in the app. Minimize to keep checking. Close the window to stop. Uninstall from Installed apps.

Starting in v1.2.0, the Windows app checks GitHub for stable releases on launch and every 24 hours while open. Checks send no filenames or scan results. Turn off **Check for updates automatically** to use only the manual **Check for updates** button. **View release** opens the release on GitHub. To upgrade, close PreClick and run the new installer or extract the new portable ZIP into your portable folder. PreClick never downloads or installs a new version on its own.

[Get PreClick Shield for Chrome and Edge](https://preclickai.github.io/PreClick-Browser.zip). See the [extension instructions](extension/Readme.txt). Its download permission lets it request a pause while a suspicious transfer is active. Closing a download warning leaves that transfer paused. Browser safety controls still apply.

The app watches newly created or renamed files in the top level of the Windows Downloads folder. It skips temporary downloads and waits for active writers to finish. File type checks run locally. When available, the Windows antimalware interface (AMSI) receives file content up to 32 MiB. The installed provider controls its own settings. Results do not block downloads. See [the desktop guide](desktop/Readme.txt) for limitations.

On Windows run `./desktop/build.ps1` from PowerShell to build and test against a temporary folder. The portable package is written to `build/PreClick-Windows.zip`. The release workflow uses Inno Setup on an isolated Windows runner to build and test the installer for tags starting with `windows-v`. The website requests public release metadata to show installer and portable ZIP downloads across Windows releases, including repeats. This excludes the extension and sends no check inputs.

### Ask PreClick on Windows

1. Open PreClick AI v1.3.0 or newer and enable **Ctrl + Alt + P**. You can also right-click its icon in the Windows tray, sometimes under the up arrow.
2. Highlight suspicious text in another app and press **Ctrl + Alt + P**. When Windows cannot read a selection, drag a box around the words or press **Esc** to cancel. You can also use **Ask PreClick** from the tray to paste text or snip a region. The shortcut works while PreClick is minimized.
3. Review the text. Windows recognizes words in the selected area locally using an installed OCR language pack. The risk meter uses local rules and works without a key. Check the source independently even if the meter finds nothing.
4. For an AI explanation, open **AI settings** and follow [Cloudflare’s Workers AI REST setup](https://developers.cloudflare.com/workers-ai/get-started/rest-api/). Use the account ID and a dedicated Workers AI token scoped to that account. Choose **Save on this PC**. The [Workers Free plan](https://developers.cloudflare.com/workers-ai/platform/pricing/) has a daily allowance. No server or website key is required.
5. Remove personal details and check for OCR mistakes before choosing **Send text to Cloudflare AI**. Only the reviewed text and a safety prompt go to Workers AI. The screen image stays on the device. AI explanations can be wrong. The score always comes from local checks.

The app does not monitor the clipboard, save screenshots or store assistant history. Windows protects the saved token under the current user account. **Forget key** removes the local copy. Revoke unused tokens in Cloudflare. The optional browser extension is independent of this feature.

## Optional server version

The original Next.js server version remains available for a server host. Run `npm run dev` locally or use `npm run build` followed by `npm start` in production. The server version sends submissions to its analysis routes and can call configured third parties. Check provider terms, privacy settings, and pricing before using these features.

For local server development only, copy `.env.example` to `.env.local` beside `package.json` and add only the keys you want to use. Restart the server after changes. On a server host, use the project's private environment variables. Keep secrets out of source control, public assets, client code, and all `NEXT_PUBLIC_` variables. GitHub Pages has no runtime for private API keys.

| Server variables | Feature |
| --- | --- |
| `AI_PROVIDER=openrouter`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Text, URL and screenshot analysis with a compatible model |
| `ANTHROPIC_API_KEY` with `AI_PROVIDER` unset | Anthropic analysis |
| `SAFE_BROWSING_API_KEY` | Google Safe Browsing URL checks |
| `VIRUSTOTAL_API_KEY` | URL and file fingerprint reports |

The server version accepts files up to 20 MiB, subject to hosting limits. It sends only the file fingerprint to VirusTotal. Its rate limiter is per server instance.

## Credits

Browser text recognition uses [Tesseract.js](https://github.com/naptha/tesseract.js) and [English data](https://github.com/tesseract-ocr/tessdata_fast) under Apache 2.0. The interface uses [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans) under the SIL Open Font License.
