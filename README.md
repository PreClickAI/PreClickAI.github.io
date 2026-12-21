# PreClick AI

[Open PreClick](https://preclickai.github.io/) to look for common warning signs in links, messages, QR codes, screenshots, and files. Results are estimates. A clean result does not guarantee safety.

## GitHub Pages

The public site runs its checks on your device. No accounts, API keys, or hosted database are needed. A push to `main` runs the tests and publishes the static site using GitHub Actions. Set the repository's Pages source to **GitHub Actions**.

To build the same site locally with Node.js 24, run the following commands.

```sh
npm ci
npm test
npm run build:pages
```

Serve the generated `out/` folder at the root of a static HTTP server. The Pages build excludes the server routes, uses local fonts, and serves the Tesseract worker, OCR engine and English language data from the same site. To install PreClick on a phone, open it in your browser and choose **Add to Home Screen** or **Install**.

- **Links and messages** use built-in rules for suspicious wording and address patterns. The scanner never follows submitted links.
- **QR codes** are decoded locally. Check the destination before visiting it.
- **Screenshots** use English text recognition and the message rules. PreClick can miss small or blurry text and does not verify image authenticity.
- **Files** up to 500 MiB are read in chunks to calculate SHA-256. Checks inspect the name and first 1 KiB. This version has no malware database or antivirus engine.
- **History** keeps up to 50 results and short labels in this browser, including message previews and any links quoted in warnings. You can export or delete them on the History page. Original images and files are never saved in history.

## Windows download monitor and browser extension

[Download the Windows installer](https://github.com/PreClickAI/PreClickAI.github.io/releases/latest/download/PreClick-Setup.exe) or [use the portable ZIP](https://github.com/PreClickAI/PreClickAI.github.io/releases/latest/download/PreClick-Windows.zip). Close any older copy first. Use Windows 10 or 11 with .NET Framework 4.8. The app is unsigned. The personal startup shortcut is opt-in via the setup wizard or the checkbox in the app. Minimize to keep checking. Close the window to stop. Uninstall from Installed apps.

Starting in v1.2.0, the Windows app checks GitHub for stable releases on launch and every 24 hours while open. Checks send no filenames or scan results. Turn off **Check for updates automatically** to use only the manual **Check for updates** button. **View release** opens the release on GitHub. To upgrade, close PreClick and run the new installer or extract the new portable ZIP into your portable folder. PreClick never downloads or installs a new version on its own.

[Get the optional Chrome and Edge extension](https://github.com/PreClickAI/PreClickAI.github.io/releases/latest/download/PreClick-Browser.zip). See the [extension instructions](extension/Readme.txt). Its download permission lets it request a pause while a suspicious transfer is active. Closing a warning leaves that transfer paused. Browser safety controls still apply.

The app watches newly created or renamed files in the top level of the Windows Downloads folder. It skips temporary downloads and waits for active writers to finish. File type checks run locally. When available, the Windows antimalware interface (AMSI) receives file content up to 32 MiB. The installed provider controls its own settings. Results do not block downloads. See [the desktop guide](desktop/Readme.txt) for limitations.

On Windows run `./desktop/build.ps1` from PowerShell to build and test against a temporary folder. The portable package is written to `build/PreClick-Windows.zip`. The release workflow uses Inno Setup on an isolated Windows runner to build and test the installer for tags starting with `windows-v`. The website requests public release metadata to show installer and portable ZIP downloads across Windows releases, including repeats. This excludes the extension and sends no check inputs.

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
