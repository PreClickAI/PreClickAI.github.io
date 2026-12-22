PreClick Shield 1.4.0 for Chrome and Edge

This optional unpacked extension is separate from the desktop apps. It uses Downloads and Storage for transfer reviews, Scripting for optional link checks, and Alarms for optional Radar notifications. Use it only on a device that permits unpacked extensions. Leave browser and operating system safety protections enabled.

1. Extract PreClick-Browser.zip to a folder you will keep.
2. Open chrome://extensions in Chrome or edge://extensions in Edge.
3. If permitted, enable Developer mode and choose Load unpacked. Select the extracted folder containing manifest.json.
4. Pin the PreClick Shield icon. To update an older download checker, disable the old copy before loading Shield. Unpacked extensions require manual updates. Replace the extracted files and choose Reload. To uninstall, select Remove.

Optional link warnings

Open the toolbar panel, choose Turn on next to Link warnings, then review the access request for HTTP and HTTPS pages. Reload existing tabs. Shield checks ordinary top-level link clicks locally, including misleading labels, shortened URLs, lookalike domains and suspicious downloads. A separate window shows the actual hostname. Stay here, Esc or closing the review leaves the destination unopened. Open in new tab requests the original destination, which might still be unsafe. Reviews expire after two minutes.

This feature cannot cover every click. Typed addresses, browser pages, private windows, frames, context menus, scripts, redirects and pages already open before permission was granted may escape checking. Text on a page can be misleading. Turn the feature off from the same toolbar panel.

Optional Radar alerts

Turn on Scam Radar alerts and approve the notification permission to check https://preclickai.github.io/radar.json every six hours while the browser is running. The first check sets a baseline. The extension remembers public alert IDs and the last check time locally. Notifications link to the Radar page. Turn off alerts to clear this data.

While enabled, PreClick uses the browser's downloads API to check new download names and source addresses. It skips private windows. A risky file type, a disguised file name, a misleading address or unencrypted HTTP can trigger a pause. The score is a rule-based warning level. It does not measure malware probability.

Cancel stops that transfer. Resume asks the browser to continue an active transfer that PreClick paused. Closing the popup leaves it paused. Reopen the toolbar panel or review your browser's downloads page to manage it. Fast downloads can finish first. The extension cannot bypass browser security checks.

Download and link checks run locally. The extension keeps temporary download IDs and status in session storage. A paused link stays in the original tab's memory during review. Shield does not keep a browsing history, send clicked addresses to a scanning service, or read file contents. The optional Windows companion checks completed files separately.
