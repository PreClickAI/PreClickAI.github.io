using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

namespace PreClick {
    internal sealed class Finding {
        public readonly string Name, Status, Detail;
        public readonly bool Warning;

        // Ordinal warning levels. A missing scan has no score.
        public int Risk {
            get {
                switch (Status) {
                    case "Threat detected": return 5;
                    case "Blocked by policy": return 4;
                    case "Disguised file": return 4;
                    case "Double extension": return 4;
                    case "Review first": return 3;
                    default: return 0;
                }
            }
        }

        public Finding(string name, string status, string detail, bool warning) {
            Name = name.Replace('\u202e', '?').Replace('\u202d', '?');
            Status = status;
            Detail = detail;
            Warning = warning;
        }
    }

    internal static class Checks {
        private static readonly HashSet<string> Risky = new HashSet<string>(
            ".exe .scr .bat .cmd .msi .com .pif .js .jse .vbs .vbe .wsf .ps1 .jar .lnk .hta .iso .docm .xlsm .pptm .reg .cpl .dll .msix .appx .url .chm".Split(' '),
            StringComparer.OrdinalIgnoreCase);
        private static readonly HashSet<string> Docs = new HashSet<string>(
            ".pdf .doc .docx .xls .xlsx .jpg .jpeg .png .txt .mp3 .mp4 .gif .zip .csv .pptx".Split(' '),
            StringComparer.OrdinalIgnoreCase);
        private static readonly HashSet<string> Partial = new HashSet<string>(
            ".crdownload .tmp .partial .part .download .opdownload .filepart .crswap .aria2".Split(' '),
            StringComparer.OrdinalIgnoreCase);

        public static bool Temporary(string name) {
            return name.StartsWith("~$") || Partial.Contains(Path.GetExtension(name));
        }

        // Use Windows' documented antimalware interface. Do not execute the file or change system settings.
        [DllImport("amsi.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
        private static extern int AmsiInitialize(string name, out IntPtr context);
        [DllImport("amsi.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
        private static extern int AmsiScanBuffer(IntPtr context, byte[] buffer, uint length,
            string name, IntPtr session, out int result);
        [DllImport("amsi.dll", ExactSpelling = true)]
        private static extern void AmsiUninitialize(IntPtr context);

        private static int WindowsCheck(byte[] bytes, string name) {
            IntPtr ctx = IntPtr.Zero;
            try {
                if (AmsiInitialize("PreClick AI", out ctx) != 0) return -1;
                try {
                    int result;
                    return AmsiScanBuffer(ctx, bytes, (uint)bytes.Length, name, IntPtr.Zero, out result) == 0 ? result : -1;
                } finally { AmsiUninitialize(ctx); }
            } catch (DllNotFoundException) { return -1; }
              catch (EntryPointNotFoundException) { return -1; }
        }

        internal static Finding Describe(string name, byte[] data, int result, bool large) {
            string extension = Path.GetExtension(name);
            bool disguised = data.Length > 1 && data[0] == 'M' && data[1] == 'Z' && !Risky.Contains(extension);
            if (result >= 32768)
                return new Finding(name, "Threat detected", "Windows flagged this content. Keep it closed and review Windows Security.", true);
            if (result >= 16384 && result <= 20479)
                return new Finding(name, "Blocked by policy", "The antimalware provider flagged a policy restriction. Keep this file closed.", true);
            if (name.IndexOf('\u202e') >= 0 || name.IndexOf('\u202d') >= 0 || disguised)
                return new Finding(name, "Disguised file", "The file name may hide its actual type. Do not run it.", true);
            if (Risky.Contains(extension) && Docs.Contains(Path.GetExtension(Path.GetFileNameWithoutExtension(name))))
                return new Finding(name, "Double extension", "A document name hides an active file type. Do not run it.", true);
            string coverage = large ? "Over 32 MiB. Name and header only." : result < 0 ?
                "Windows check unavailable. Name and header only." : "Windows AMSI and file type checked.";
            if (Risky.Contains(extension))
                return new Finding(name, "Review first", "This file type can run code or open a link. Verify its source. " + coverage, true);
            if (large || result < 0)
                return new Finding(name, "Limited check", coverage + " Scan with your antivirus.", false);
            return new Finding(name, "No flags found", coverage + " No check guarantees safety.", false);
        }

        public static Finding Inspect(string path) {
            string name = Path.GetFileName(path);
            if ((File.GetAttributes(path) & (FileAttributes.ReparsePoint | FileAttributes.Directory | FileAttributes.Offline)) != 0)
                return new Finding(name, "Skipped", "Links, folders and cloud placeholders are skipped.", false);
            using (var s = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read)) {
                if (s.Length == 0) return new Finding(name, "Empty file", "No data to check.", false);
                bool large = s.Length > 32L * 1024 * 1024;
                int length = large ? 1024 : (int)s.Length;
                var bytes = new byte[length];
                int read = 0;
                while (read < length) {
                    int n = s.Read(bytes, read, length - read);
                    if (n == 0) throw new IOException("File changed during check");
                    read += n;
                }
                return Describe(name, bytes, large ? -1 : WindowsCheck(bytes, name), large);
            }
        }
    }

    // New and renamed files only. Coalesce updates, skip browser temporary files,
    // and wait for two quiet seconds plus a handle that excludes active writers.
    internal sealed class FolderWatch : IDisposable {
        private sealed class Pending {
            public DateTime LastChange = DateTime.UtcNow;
            public int Attempts;
        }
        private readonly Action<string> checking;
        private readonly Dictionary<string, Pending> pending = new Dictionary<string, Pending>(StringComparer.OrdinalIgnoreCase);
        private readonly FileSystemWatcher watcher;
        private readonly Timer timer;
        private readonly Action<Finding> report;
        private volatile bool disposed;
        private int processing;

        public FolderWatch(string folder, Action<Finding> reportResult, Action<string> onChecking = null) {
            report = reportResult;
            checking = onChecking;
            watcher = new FileSystemWatcher(folder);
            watcher.IncludeSubdirectories = false;
            watcher.NotifyFilter = NotifyFilters.FileName | NotifyFilters.Size | NotifyFilters.LastWrite;
            watcher.Created += Enqueue;
            watcher.Renamed += delegate(object s, RenamedEventArgs e) {
                lock (pending) pending.Remove(e.OldFullPath);
                Enqueue(s, e);
            };
            watcher.Deleted += delegate(object s, FileSystemEventArgs e) { lock (pending) pending.Remove(e.FullPath); };
            watcher.Changed += delegate(object s, FileSystemEventArgs e) {
                lock (pending) {
                    Pending item;
                    if (pending.TryGetValue(e.FullPath, out item)) item.LastChange = DateTime.UtcNow;
                }
            };
            watcher.Error += delegate { Report(new Finding("Downloads", "Watch interrupted", "Some files may have been missed. Pause and resume to reconnect.", true)); };
            watcher.EnableRaisingEvents = true;
            timer = new Timer(Tick, null, 500, 500);
        }
        private void Enqueue(object sender, FileSystemEventArgs e) {
            if (disposed || Checks.Temporary(e.Name) || Directory.Exists(e.FullPath)) return;
            lock (pending) pending[e.FullPath] = new Pending();
        }
        private void Report(Finding result) { if (!disposed) report(result); }
        private void Tick(object unused) {
            if (disposed || Interlocked.Exchange(ref processing, 1) != 0) return;
            try {
                var ready = new List<string>();
                lock (pending) {
                    foreach (var pair in pending) {
                        if ((DateTime.UtcNow - pair.Value.LastChange).TotalSeconds >= 2) ready.Add(pair.Key);
                    }
                }
                foreach (var path in ready) {
                    if (disposed) break;
                    Pending item;
                    lock (pending) {
                        if (!pending.TryGetValue(path, out item) || (DateTime.UtcNow - item.LastChange).TotalSeconds < 2) continue;
                        pending.Remove(path);
                    }
                    try {
                        if (checking != null && item.Attempts == 0) checking(Path.GetFileName(path));
                        Report(Checks.Inspect(path));
                    }
                    catch (FileNotFoundException) { }
                    catch (DirectoryNotFoundException) { }
                    catch (IOException) {
                        if (++item.Attempts <= 80) {
                            item.LastChange = DateTime.UtcNow;
                            lock (pending) { if (!pending.ContainsKey(path)) pending[path] = item; }
                        } else Report(new Finding(Path.GetFileName(path), "Still busy", "Could not read this file. Check it manually after the transfer ends.", true));
                    }
                    catch (Exception) { Report(new Finding(Path.GetFileName(path), "Check failed", "Could not read or check this file. No verdict was produced.", true)); }
                }
            } finally { Interlocked.Exchange(ref processing, 0); }
        }
        public void Dispose() {
            disposed = true;
            watcher.Dispose();
            timer.Dispose();
            lock (pending) pending.Clear();
        }
    }
}
