using System;
using System.IO;
using System.Runtime.InteropServices;

namespace PreClick {
    // A visible, per-user Windows shortcut. The checkbox is the only writer in the app.
    internal sealed class StartPreference {
        private readonly string link, program;
        internal StartPreference(string directory, string executable) {
            if (!String.IsNullOrWhiteSpace(directory))
                link = Path.Combine(directory, "PreClick AI.lnk");
            program = Path.GetFullPath(executable);
        }
        internal bool Enabled {
            get {
                if (!File.Exists(link)) return false;
                try { return Shortcut(false); } catch { return false; }
            }
        }
        private bool Shortcut(bool save) {
            var type = Type.GetTypeFromProgID("WScript.Shell", true);
            dynamic shell = Activator.CreateInstance(type);
            try {
                dynamic item = shell.CreateShortcut(link);
                try {
                    if (save) {
                        item.TargetPath = program;
                        item.Arguments = "--minimized";
                        item.WorkingDirectory = Path.GetDirectoryName(program);
                        item.Description = "Start PreClick AI minimized at sign-in";
                        item.Save();
                    }
                    return String.Equals((string)item.TargetPath, program, StringComparison.OrdinalIgnoreCase)
                        && (string)item.Arguments == "--minimized";
                } finally { Marshal.FinalReleaseComObject(item); }
            } finally { Marshal.FinalReleaseComObject(shell); }
        }
        internal void Set(bool enabled) {
            if (link == null) throw new IOException("Startup folder unavailable.");
            if (enabled) {
                if (File.Exists(link) && !Enabled) throw new IOException("A different shortcut already exists.");
                if (!Shortcut(true)) throw new IOException("Shortcut could not be verified.");
            } else if (Enabled) {
                File.Delete(link);
            }
        }
    }
}
