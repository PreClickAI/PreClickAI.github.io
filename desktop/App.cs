using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;
using Forms = System.Windows.Forms;

namespace PreClick {
    internal sealed class MonitorWindow : IDisposable {
        [DllImport("shell32.dll")]
        private static extern int SHGetKnownFolderPath(ref Guid id, uint flags, IntPtr token, out IntPtr path);
        internal static string Downloads() {
            Guid id = new Guid("374DE290-123F-4565-9164-39C4925E467B");
            IntPtr ptr;
            int status = SHGetKnownFolderPath(ref id, 0, IntPtr.Zero, out ptr);
            if (status != 0) return null;
            try { return Marshal.PtrToStringUni(ptr); }
            finally { Marshal.FreeCoTaskMem(ptr); }
        }

        internal readonly Window View;
        private readonly string folder;
        private readonly StackPanel rows;
        private readonly Forms.NotifyIcon tray = new Forms.NotifyIcon();
        private readonly Notices notices;
        private readonly StartPreference preference;
        private FolderWatch watch;
        private bool? dark;
        private int generation;
        private T Control<T>(string id) where T:FrameworkElement { return (T)View.FindName(id); }
        private static SolidColorBrush ColorOf(string hex) {
            return new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));
        }
        private static bool DarkTheme() {
            try {
                return (int)Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme", 1) == 0;
            } catch { return false; }
        }
        internal void Theme(bool night) {
            if (night == dark) return;
            dark = night;
            View.Resources["Canvas"] = ColorOf(night ? "#0E1229" : "#F2F4FF");
            View.Resources["Card"] = ColorOf(night ? "#191F39" : "#FFFFFF");
            View.Resources["Ink"] = ColorOf(night ? "#F6F7FF" : "#141B38");
            View.Resources["Line"] = ColorOf(night ? "#363D58" : "#DFE3F5");
            View.Resources["Muted"] = ColorOf(night ? "#BBC2DE" : "#535C76");
            View.Resources["Soft"] = ColorOf(night ? "#2A3155" : "#E5E9FF");
            View.Resources["Accent"] = ColorOf(night ? "#B5B1FF" : "#4545CC");
            View.Resources["Alert"] = ColorOf(night ? "#FFBB97" : "#AE381F");
        }
        public MonitorWindow(string dir, StartPreference startup = null) {
            folder = dir;
            preference = startup;
            Assembly assembly = Assembly.GetExecutingAssembly();
            using (Stream s = assembly.GetManifestResourceStream("Window.xaml")) View = (Window)XamlReader.Load(s);
            BitmapImage brand = new BitmapImage();
            using (Stream s = assembly.GetManifestResourceStream("Logo.png")) {
                brand.BeginInit();
                brand.CacheOption = BitmapCacheOption.OnLoad;
                brand.StreamSource = s;
                brand.EndInit();
            }
            Control<Image>("Logo").Source = brand;
            View.Icon = brand;
            notices = new Notices(View, brand);
            Theme(DarkTheme());
            rows = Control<StackPanel>("Results");
            Control<TextBlock>("Folder").Text = dir ?? "Downloads folder unavailable";
            Control<Button>("Pause").Click += delegate { if (watch == null) Start(); else Stop(); };
            var startupBox = Control<CheckBox>("Startup");
            if (preference != null) {
                startupBox.IsChecked = preference.Enabled;
                startupBox.Click += delegate {
                    try { preference.Set(startupBox.IsChecked == true); }
                    catch {
                        startupBox.IsChecked = preference.Enabled;
                        MessageBox.Show(View, "Could not change the startup shortcut. Check your Windows startup permissions.", "PreClick AI");
                    }
                };
            } else { startupBox.IsEnabled = false; }
            Control<Button>("Clear").Click += delegate {
                rows.Children.Clear();
                Control<StackPanel>("Empty").Visibility = Visibility.Visible;
            };
            Control<Button>("OpenWeb").Click += delegate {
                try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://preclickai.github.io/") { UseShellExecute = true }); }
                catch { MessageBox.Show(View, "Visit https://preclickai.github.io/ in your browser.", "PreClick AI"); }
            };
            SystemEvents.UserPreferenceChanged += ThemeChanged;
        }
        private void ThemeChanged(object sender, UserPreferenceChangedEventArgs e) {
            View.Dispatcher.BeginInvoke(new Action(delegate { Theme(DarkTheme()); }));
        }
        private void SetState(string state, string button, string color, string hint) {
            Control<TextBlock>("State").Text = state;
            Control<Button>("Pause").Content = button;
            Control<System.Windows.Shapes.Ellipse>("Dot").Fill = ColorOf(color);
            Control<TextBlock>("Hint").Text = hint;
            tray.Text = "PreClick AI - " + state;
        }
        internal void Start() {
            if (watch != null) return;
            try {
                if (!Directory.Exists(folder)) throw new DirectoryNotFoundException();
                int session = ++generation;
                watch = new FolderWatch(folder, delegate(Finding f) {
                    View.Dispatcher.BeginInvoke(new Action(delegate {
                        if (session == generation) {
                            Add(f);
                            notices.Finish(f);
                        }
                    }));
                }, delegate(string name) {
                    View.Dispatcher.BeginInvoke(new Action(delegate {
                        if (session == generation) notices.Checking(name);
                    }));
                });
                SetState("Watching Downloads", "Pause", "#16B88B",
                    "Checks new files in this folder while open or minimized. Closing the window stops monitoring.");
            } catch {
                SetState("Folder unavailable", "Retry", "#F59536", "Check that your Downloads folder exists and is accessible.");
            }
        }
        internal void Stop() {
            generation++;
            notices.Clear();
            if (watch != null) { watch.Dispose(); watch = null; }
            SetState("Monitoring paused", "Resume", "#F59A36", "New files will be checked after you resume. Files added while paused are skipped.");
        }
        internal void Add(Finding f) {
            Control<StackPanel>("Empty").Visibility = Visibility.Collapsed;
            var item = new StackPanel { Margin = new Thickness(8,10,8,10) };
            var heading = new DockPanel();
            var status = new TextBlock { Text = f.Status + (f.Risk > 0 ? "  ·  " + f.Risk + "/5" : ""), FontWeight = FontWeights.SemiBold, Margin = new Thickness(10,0,0,0) };
            status.SetResourceReference(TextBlock.ForegroundProperty, f.Warning ? "Alert" : "Accent");
            DockPanel.SetDock(status, Dock.Right);
            heading.Children.Add(status);
            heading.Children.Add(new TextBlock { Text = f.Name, FontWeight = FontWeights.SemiBold,
                TextWrapping = TextWrapping.NoWrap, TextTrimming = TextTrimming.CharacterEllipsis, ToolTip = f.Name });
            item.Children.Add(heading);
            var detail = new TextBlock { Text = DateTime.Now.ToShortTimeString() + "  ·  " + f.Detail,
                FontSize = 13, Margin = new Thickness(0,4,0,0) };
            detail.SetResourceReference(TextBlock.ForegroundProperty, "Muted");
            item.Children.Add(detail);
            rows.Children.Insert(0,item);
            if (rows.Children.Count > 50) rows.Children.RemoveAt(50);
        }
        public void Run(bool minimized) {
            tray.Icon = System.Drawing.Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            tray.DoubleClick += delegate { View.WindowState = WindowState.Normal; View.Activate(); };
            var menu = new Forms.ContextMenuStrip();
            menu.Items.Add("Show PreClick AI", null, delegate { View.WindowState = WindowState.Normal; View.Activate(); });
            menu.Items.Add("Pause or resume checks", null, delegate { if (watch == null) Start(); else Stop(); });
            menu.Items.Add("Exit", null, delegate { View.Close(); });
            tray.ContextMenuStrip = menu;
            tray.Visible = true;
            Start();
            if (minimized && watch != null) View.WindowState = WindowState.Minimized;
            View.ShowDialog();
        }
        public void Dispose() {
            Stop();
            SystemEvents.UserPreferenceChanged -= ThemeChanged;
            tray.Visible = false;
            if (tray.ContextMenuStrip != null) tray.ContextMenuStrip.Dispose();
            tray.Dispose();
        }
        [STAThread]
        public static void Main(string[] args) {
            bool first;
            bool minimized = Array.IndexOf(args, "--minimized") >= 0;
            using (var mutex = new System.Threading.Mutex(true, @"Local\PreClickAI_Downloads_v1", out first)) {
                if (!first) { if (!minimized) MessageBox.Show("PreClick AI is already open. Check the taskbar.", "PreClick AI"); return; }
                var startup = new StartPreference(Environment.GetFolderPath(Environment.SpecialFolder.Startup),
                    Assembly.GetExecutingAssembly().Location);
                using (var app = new MonitorWindow(Downloads(), startup)) app.Run(minimized);
            }
        }
    }
}
