import type { Signal } from "./verdict";

export type Lesson = {
  title: string;
  /** What the scammer is doing and why it works. */
  why: string;
  /** How to recognize it yourself next time. */
  spot: string;
};

export const LESSONS: Record<string, Lesson> = {
  "url.invalid": {
    title: "Malformed address",
    why: "Scammers sometimes mangle a link so that filters can't read it, while some apps and browsers still guess where it goes.",
    spot: "Real links look like https://name.com/page. If it has odd spaces, missing dots or stray symbols, don't open it.",
  },
  "url.scheme": {
    title: "Unusual link type",
    why: "Links don't have to start with http. Some start with things like javascript: or file:, which can run code or open apps on your device instead of loading a website.",
    spot: "Normal links start with https:// or http://. Anything else in a message you didn't expect is a red flag.",
  },
  "url.http": {
    title: "No encryption (http)",
    why: "https encrypts what you type and proves you've reached the right server. Plain http gives neither, so anyone on the network can read or alter the page. Many scam sites skip it.",
    spot: "Look for https:// and the padlock. Never enter a password or card number on a plain http page.",
  },
  "url.userinfo": {
    title: "The @ trick",
    why: "In a web address, everything before an @ is ignored as a username. A link like https://paypal.com@evil.com actually goes to evil.com, but the start of it looks trustworthy.",
    spot: "Find the first single slash after https://. The real site is the part just before it, after any @.",
  },
  "url.ip": {
    title: "Numbers instead of a name",
    why: "Real companies use a domain name they own. Throwaway scam servers are often reached by their raw IP address because registering a name leaves a paper trail.",
    spot: "If the address is mostly numbers (like http://203.0.113.5/login), treat it as untrustworthy.",
  },
  "url.punycode": {
    title: "Look-alike letters",
    why: "Some letters from other alphabets look identical to Latin ones (a Cyrillic \"а\" versus a Latin \"a\"). Scammers register a domain with such letters so it looks exactly like a real brand. These domains start with \"xn--\" behind the scenes.",
    spot: "Don't trust a link just because it looks right. Type the company's address yourself or use a saved bookmark.",
  },
  "url.badtld": {
    title: "Risky domain ending",
    why: "Endings like .xyz, .top or .tk are very cheap or free, so scammers register thousands of them. The ending alone doesn't prove a scam, but a high share of these domains are abused.",
    spot: "Be extra careful when a well-known company's message points to an unusual ending. Big brands use .com or their country's ending.",
  },
  "url.subdomains": {
    title: "Too many subdomains",
    why: "Only the last two parts of the host (like example.com) show who owns a site. Scammers stack many words in front to bury it, for example login.account.update.verify-me.example.com.",
    spot: "Read the address from right to left. Stop at the first single slash and look at the last two parts before it.",
  },
  "url.shortener": {
    title: "Shortened link",
    why: "Services like bit.ly turn any address into a short one, which hides where it goes. Scammers use them to disguise bad destinations and to dodge filters.",
    spot: "If someone you don't know sends a short link, don't open it. Ask for the full address, or use a link-expander that doesn't visit the page.",
  },
  "url.lookalike": {
    title: "Imitating a real brand",
    why: "Scammers register names that are one character off from a real brand (paypa1 instead of paypal, or extra words like paypal-secure). A quick glance reads them as the real thing.",
    spot: "Read the domain letter by letter. The real site is the exact name followed by .com (or its usual ending) right before the first single slash.",
  },
  "url.brand-subdomain": {
    title: "Brand name in the wrong place",
    why: "In paypal.secure-login.xyz the owner is secure-login.xyz, not PayPal. Putting a famous name at the start makes the link look official.",
    spot: "The owner of a site is the last two parts of the host. A brand name anywhere else in front is decoration.",
  },
  "url.keywords": {
    title: "Login or account wording",
    why: "Words like login, verify and secure appear in phishing links because they make the page feel like a real account step. Real sites use them too, so this is only a hint.",
    spot: "Don't log in through a link someone sent. Open the app or type the site's address yourself, then check your account there.",
  },
  "text.urgency": {
    title: "Artificial urgency",
    why: "Scammers rush you so that you act before you think. Deadlines and threats (\"within 24 hours\", \"final notice\") are used to stop you checking.",
    spot: "Real organisations rarely demand instant action by message. Pause, and verify through an official number or website you look up yourself.",
  },
  "text.account-problem": {
    title: "\"There's a problem with your account\"",
    why: "A scary account problem is the most common bait for phishing. You are meant to click a link and enter your details to \"fix\" it.",
    spot: "Don't use the link in the message. Log in the normal way and see if there is any real notice there.",
  },
  "text.payment": {
    title: "Payment that can't be undone",
    why: "Gift cards, wire transfers, cryptocurrency and apps like Zelle are hard or impossible to reverse. Scammers ask for them because the money is gone as soon as you send it.",
    spot: "No genuine company or government agency will ask you to pay with gift cards or crypto. That request alone means it's a scam.",
  },
  "text.credentials": {
    title: "Asking for codes or passwords",
    why: "One-time codes, PINs and passwords are the keys to your accounts. Scammers ask for them directly, or trick you into typing them into a fake site.",
    spot: "Never share a verification code with anyone who contacts you. A real company never needs it from you.",
  },
  "text.prize": {
    title: "Prize you didn't enter for",
    why: "\"You've won!\" messages bait you into paying a fee or giving personal details to collect something that doesn't exist.",
    spot: "You can't win a contest you never entered. If you have to pay or share details to claim a prize, it's a scam.",
  },
  "text.secrecy": {
    title: "Told to keep it secret",
    why: "Scammers isolate you so that nobody can say \"that's a scam\". Secrecy is a classic sign in romance, investment and impersonation fraud.",
    spot: "Anyone who asks you to hide a request from family, friends or your bank is a red flag. Talk to someone you trust first.",
  },
  "text.combo": {
    title: "Several warning signs together",
    why: "One sign can be a coincidence. Urgency plus a link plus a request for codes is the signature pattern of a phishing message.",
    spot: "When you notice two or more signs in a single message, stop and treat it as a scam until proven otherwise.",
  },
  "file.eicar": {
    title: "Antivirus test file",
    why: "EICAR is a harmless string that security tools are built to flag, so people can test them. It's not dangerous, but it shows the scanner is working.",
    spot: "If you didn't create or download it on purpose to test antivirus software, ask yourself where it came from.",
  },
  "file.disguised-exe": {
    title: "Program disguised as a document",
    why: "Attackers rename a program so that it looks like a PDF, photo or document. When you open it, it installs malware instead.",
    spot: "Be suspicious of any \"document\" that behaves oddly, asks for permission to run, or comes from someone you don't know.",
  },
  "file.executable": {
    title: "This is a program",
    why: "Executable files run code on your device with your permissions. Malware is delivered this way.",
    spot: "Only run programs you downloaded from the official source on purpose. Never run one that arrived by email or message.",
  },
  "file.risky-ext": {
    title: "File type that can run code",
    why: "Files such as .exe, .js, .bat and Office files with macros can run instructions the moment you open them.",
    spot: "Check the ending of the file name. If the sender says it's a document but it ends in .exe, .js or .scr, don't open it.",
  },
  "file.double-ext": {
    title: "Double file extension",
    why: "A name like invoice.pdf.exe shows \"invoice.pdf\" at first glance, but it's really a program. Systems that hide known extensions make this trick more convincing.",
    spot: "Always read the file name to the very end. Whatever comes after the last dot is the real type.",
  },
  "file.rtl": {
    title: "Hidden text-direction character",
    why: "An invisible character can reverse part of the file name so that a .exe looks like a harmless .txt or .pdf.",
    spot: "If a file name looks odd or backwards, or a file type doesn't match what you expected, don't open it.",
  },
  "vt.malicious": {
    title: "Flagged by security vendors",
    why: "VirusTotal combines dozens of security products. When several independently flag the same item as malicious, it is almost never a false alarm.",
    spot: "You can look something up on virustotal.com yourself, as a quick second opinion before you click or open it.",
  },
  "vt.suspicious": {
    title: "Flagged by some vendors",
    why: "One or two vendors flagging an item can be a false positive, but it's still a reason to be careful.",
    spot: "When security tools disagree, take the safer path and don't open it unless you really have to and trust the sender.",
  },
  "vt.unknown-file": {
    title: "Never seen before",
    why: "Common, legitimate files have usually been scanned many times. A file nobody has seen before may be brand new malware, or simply something private.",
    spot: "An unknown file from an unknown sender isn't proven safe. Check with the sender through another channel.",
  },
  "sb.listed": {
    title: "On Google's blocklist",
    why: "Google Safe Browsing keeps a list of sites known for phishing, malware and unwanted software, and browsers use it to show warnings.",
    spot: "If your browser shows a red warning page, believe it. Don't click through.",
  },
  "qr.hidden-destination": {
    title: "QR codes hide the destination",
    why: "You can't read a QR code with your eyes, so you can't see where it leads until you scan it. Scammers paste fake codes over real ones (on parking meters, menus, posters) and send them in emails to dodge link scanners. This is known as \"quishing\".",
    spot: "Check the address your phone shows before you open it. Be wary of stickers placed over another code, and don't scan codes from unexpected emails or letters.",
  },
};

/** Conservative fallback so AI findings (which have no code) can still teach. */
const AI_PATTERNS: [RegExp, string][] = [
  [/typosquat|look-?alike|imitat|impersonat|spoof|mimic/i, "url.lookalike"],
  [/urgen|deadline|pressure|threat/i, "text.urgency"],
  [/gift ?card|wire transfer|crypto|bitcoin|zelle|western union/i, "text.payment"],
  [/password|credential|one.?time code|otp|\bpin\b|verification code/i, "text.credentials"],
  [/prize|lottery|winner|windfall|inheritance/i, "text.prize"],
  [/unencrypted|not encrypted|http instead of https|plain http/i, "url.http"],
  [/shorten/i, "url.shortener"],
  [/qr code/i, "qr.hidden-destination"],
];

export function lessonFor(signal: Pick<Signal, "source" | "code" | "message">): Lesson | null {
  if (signal.code && LESSONS[signal.code]) return LESSONS[signal.code];
  if (signal.source === "ai" || signal.source === "claude") {
    for (const [re, code] of AI_PATTERNS) if (re.test(signal.message)) return LESSONS[code];
  }
  return null;
}
