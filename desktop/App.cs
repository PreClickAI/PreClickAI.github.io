using System;
using System.IO;
using System.Threading;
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
        private readonly Assistant assistant;
        private readonly UpdatePreference updatePreference;
        private bool downloading;
        private int sessionChecks, sessionWarnings;
        private Window updateWindow;
        private Version notifiedVersion;
        private string pendingInstaller;
        private readonly DispatcherTimer daily = new DispatcherTimer { Interval = TimeSpan.FromDays(1) };
        private readonly System.Threading.CancellationTokenSource lifetime = new System.Threading.CancellationTokenSource();
        private Version offered;
        private bool checking;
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
        public MonitorWindow(string dir, StartPreference startup = null, UpdatePreference updateSettings = null, AiSettings ai = null) {
            folder = dir;
            preference = startup;
            updatePreference = updateSettings;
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
            View.Height = Math.Min(View.Height, Math.Max(View.MinHeight,SystemParameters.WorkArea.Height - 12));
            if (ai != null) assistant = new Assistant(View, ai);
            Control<TextBlock>("AppVersion").Text = "v" + Updates.Current;
            var auto = Control<CheckBox>("AutoCheck");
            auto.IsChecked = updatePreference != null && updatePreference.Enabled;
            auto.Click += delegate {
                if (updatePreference == null) return;
                try { updatePreference.Set(auto.IsChecked == true); }
                catch {
                    auto.IsChecked = updatePreference.Enabled;
                    MessageBox.Show(View, "Could not save the update preference.", "VexScan");
                    return;
                }
                if (auto.IsChecked == true) { daily.Start(); CheckForUpdate(false); }
                else daily.Stop();
            };
            Control<Button>("UpdateCheck").Click += delegate { CheckForUpdate(true); };
            Control<Button>("UpdateCenter").Click += delegate { Navigate("Updates"); };
            Control<Button>("ManualRelease").Click += delegate {
                try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://github.com/VexScan/vexscan.github.io/releases/latest") { UseShellExecute = true }); }
                catch { MessageBox.Show(View, "Open the VexScan GitHub releases page in your browser.", "VexScan"); }
            };
            Control<Button>("NotesButton").Click += delegate { OpenUpdateCenter(); };
            Control<Button>("HistoryButton").Click += async delegate {
                var button = Control<Button>("HistoryButton");
                var log = Control<TextBlock>("HistoryText");
                button.IsEnabled = false;
                log.Text = "Loading release history…";
                try { log.Text = await Updates.History(lifetime.Token); }
                catch (Exception) { if (!lifetime.IsCancellationRequested) log.Text = "Could not load release history. Try again."; }
                finally { button.IsEnabled = true; }
            };
            Control<Button>("QuickActivity").Click += delegate { Navigate("Activity"); };
            Control<Button>("QuickAssistant").Click += delegate { Control<Button>("Assistant").RaiseEvent(new RoutedEventArgs(Button.ClickEvent)); };
            foreach (string section in new[] { "Overview", "Activity", "Updates", "Settings" }) {
                string target = section;
                Control<Button>("Nav" + target).Click += delegate { Navigate(target); };
            }
            Navigate("Overview");
            daily.Tick += delegate { if (auto.IsChecked == true) CheckForUpdate(false); };
            Control<Button>("ReviewUpdate").Content = "Download update";
            Control<Button>("ReviewUpdate").Click += async delegate {
                if (offered == null || downloading) return;
                downloading = true;
                Navigate("Updates");
                var bar = Control<ProgressBar>("UpdateProgress");
                bar.Visibility = Visibility.Visible;
                bar.IsIndeterminate = true;
                bar.Value = 0;
                var version = offered;
                var updateButton = Control<Button>("ReviewUpdate");
                updateButton.IsEnabled = false;
                updateButton.Content = "Downloading…";
                Control<TextBlock>("UpdateStatus").Text = "Downloading and verifying version " + version + "…";
                try {
                    string installer = await Updates.Download(version, lifetime.Token, new Progress<int>(percent => {
                        if (!downloading || lifetime.IsCancellationRequested) return;
                        bar.IsIndeterminate = percent < 0;
                        if (percent >= 0) bar.Value = percent;
                        Control<TextBlock>("UpdateStatus").Text = percent == 100 ? "Download verified." : percent < 0 ? "Downloading update…" : "Downloading update… " + percent + "%";
                    }));
                    if (lifetime.IsCancellationRequested) return;
                    if (MessageBox.Show(View, "Download verified. Close VexScan and open the Windows installer now?", "VexScan update", MessageBoxButton.YesNo) == MessageBoxResult.Yes) {
                        pendingInstaller = installer;
                        View.Close();
                    } else {
                        try { Directory.Delete(Path.GetDirectoryName(installer), true); } catch { }
                    }
                } catch (Exception) {
                    if (!lifetime.IsCancellationRequested)
                        MessageBox.Show(View, "Update could not be downloaded or verified. Please try again later.", "VexScan update");
                } finally {
                    downloading = false;
                    bar.Visibility = Visibility.Collapsed;
                    if (!lifetime.IsCancellationRequested && pendingInstaller == null) ShowUpdate(version, false);
                    updateButton.Content = "Download update";
                    updateButton.IsEnabled = true;
                }
            };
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
                        MessageBox.Show(View, "Could not change the startup shortcut. Check your Windows startup permissions.", "VexScan");
                    }
                };
            } else { startupBox.IsEnabled = false; }
            Control<Button>("Clear").Click += delegate {
                rows.Children.Clear();
                Control<StackPanel>("Empty").Visibility = Visibility.Visible;
            };
            Control<Button>("OpenWeb").Click += delegate {
                try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://vexscan.github.io/") { UseShellExecute = true }); }
                catch { MessageBox.Show(View, "Visit https://vexscan.github.io/ in your browser.", "VexScan"); }
            };
            SystemEvents.UserPreferenceChanged += ThemeChanged;
        }
        private void Navigate(string section) {
            foreach (string name in new[] { "Overview", "Activity", "Updates", "Settings" }) {
                bool selected = name == section;
                Control<FrameworkElement>(name + "Page").Visibility = selected ? Visibility.Visible : Visibility.Collapsed;
                var nav = Control<Button>("Nav" + name);
                if (selected) { nav.Background = ColorOf("#6845E8"); nav.Foreground = Brushes.White; }
                else { nav.SetResourceReference(System.Windows.Controls.Control.BackgroundProperty, "Soft"); nav.SetResourceReference(System.Windows.Controls.Control.ForegroundProperty, "Accent"); }
            }
        }
        private void OpenUpdateCenter() {
            if (!View.IsLoaded || View.WindowState == WindowState.Minimized) return;
            if (updateWindow != null) { updateWindow.Activate(); return; }
            var popup = new Window { Owner = View, Title = "VexScan · Updates", Width = 510, Height = 480,
                MinWidth = 390, MinHeight = 350, WindowStartupLocation = WindowStartupLocation.CenterOwner,
                Background = (Brush)View.Resources["Canvas"], Foreground = (Brush)View.Resources["Ink"],
                FontFamily = View.FontFamily, ShowInTaskbar = false };
            updateWindow = popup;
            var root = new DockPanel { Margin = new Thickness(24), LastChildFill = true };
            var top = new StackPanel();
            DockPanel.SetDock(top, Dock.Top);
            root.Children.Add(top);
            top.Children.Add(new TextBlock { Text = "VEXSCAN  /  SOFTWARE UPDATES", FontSize = 12, FontWeight = FontWeights.Bold, Foreground = (Brush)View.Resources["Accent"] });
            top.Children.Add(new TextBlock { Text = offered == null ? "Updates center" : "A new version is available", FontSize = 25, FontWeight = FontWeights.Bold, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0,8,0,8) });
            top.Children.Add(new TextBlock { Text = "Installed: v" + Updates.Current + (offered == null ? "" : "    →    Available: v" + offered), Foreground = (Brush)View.Resources["Muted"], Margin = new Thickness(0,0,0,18) });
            var actions = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, Margin = new Thickness(0,18,0,0) };
            DockPanel.SetDock(actions, Dock.Bottom);
            root.Children.Add(actions);
            var later = new Button { Content = offered == null ? "Close" : "Remind me later", Padding = new Thickness(18,10,18,10), Margin = new Thickness(0,0,8,0), IsCancel = true };
            later.Click += delegate { popup.Close(); };
            actions.Children.Add(later);
            var install = new Button { Content = offered == null ? "Check for updates" : "Download update", Padding = new Thickness(18,10,18,10), Background = ColorOf("#6845E8"), Foreground = Brushes.White, IsEnabled = !downloading };
            install.Click += delegate {
                popup.Close();
                if (offered == null) CheckForUpdate(true);
                else Control<Button>("ReviewUpdate").RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            };
            actions.Children.Add(install);
            var notes = new StackPanel();
            notes.Children.Add(new TextBlock { Text = "What's new", FontSize = 17, FontWeight = FontWeights.SemiBold, Margin = new Thickness(0,0,0,10) });
            notes.Children.Add(new TextBlock { Text = Updates.LatestNotes ?? "Check for updates to load the latest release notes.", TextWrapping = TextWrapping.Wrap, Foreground = (Brush)View.Resources["Muted"] });
            var card = new Border { Background = (Brush)View.Resources["Card"], BorderBrush = (Brush)View.Resources["Line"], BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(16), Padding = new Thickness(16), Child = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Content = notes } };
            root.Children.Add(card);
            popup.Content = root;
            popup.Closed += delegate { updateWindow = null; };
            popup.Show();
        }
        internal void ShowUpdate(Version latest, bool manual) {
            bool fresh = latest > Updates.Current;
            bool notify = fresh && latest != offered;
            offered = fresh ? latest : null;
            Control<DockPanel>("UpdatePanel").Visibility = fresh || manual ? Visibility.Visible : Visibility.Collapsed;
            Control<Button>("ReviewUpdate").Visibility = fresh ? Visibility.Visible : Visibility.Collapsed;
            Control<TextBlock>("UpdateStatus").Text = fresh
                ? "Version " + latest + " is available. Download the update directly here."
                : "You’re up to date. Installed version " + Updates.Current + ".";
            if (fresh && View.IsLoaded && View.WindowState != WindowState.Minimized && (manual || (notify && notifiedVersion != latest))) {
                notifiedVersion = latest;
                OpenUpdateCenter();
            }
            if (notify && tray.Visible && View.WindowState == WindowState.Minimized)
                tray.ShowBalloonTip(6000, "VexScan update available", "Open VexScan to review version " + latest + ".", Forms.ToolTipIcon.Info);
        }
        private async void CheckForUpdate(bool manual) {
            if (checking || downloading || lifetime.IsCancellationRequested) return;
            var button = Control<Button>("UpdateCheck");
            checking = true;
            button.Content = "Checking…";
            if (manual) {
                Control<DockPanel>("UpdatePanel").Visibility = Visibility.Visible;
                Control<TextBlock>("UpdateStatus").Text = "Connecting to the release service…";
            }
            button.IsEnabled = false;
            try {
                var latest = await Updates.Latest(lifetime.Token);
                if (!lifetime.IsCancellationRequested && (manual || Control<CheckBox>("AutoCheck").IsChecked == true))
                    ShowUpdate(latest, manual);
            } catch (Exception error) {
                if (manual && !lifetime.IsCancellationRequested) {
                    Control<DockPanel>("UpdatePanel").Visibility = Visibility.Visible;
                    Control<TextBlock>("UpdateStatus").Text = offered == null ? "Update check failed (" + error.GetBaseException().GetType().Name + "). " + (error is System.Net.Http.HttpRequestException ? error.Message : "Try again or use the manual release page.")
                        : "Couldn’t refresh. Last known update was version " + offered + ".";
                }
            } finally {
                checking = false;
                button.Content = "Check for updates";
                button.IsEnabled = true;
            }
        }
        private void ThemeChanged(object sender, UserPreferenceChangedEventArgs e) {
            View.Dispatcher.BeginInvoke(new Action(delegate { Theme(DarkTheme()); }));
        }
        private void SetState(string state, string button, string color, string hint) {
            Control<TextBlock>("State").Text = state;
            Control<Button>("Pause").Content = button;
            Control<System.Windows.Shapes.Ellipse>("Dot").Fill = ColorOf(color);
            Control<TextBlock>("Hint").Text = hint;
            tray.Text = "VexScan - " + state;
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
                SetState("Monitoring downloads", "Pause", "#16B88B",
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
            sessionChecks++;
            if (f.Warning) sessionWarnings++;
            Control<TextBlock>("SessionChecks").Text = sessionChecks.ToString();
            Control<TextBlock>("SessionWarnings").Text = sessionWarnings.ToString();
            rows.Children.Insert(0,item);
            if (rows.Children.Count > 50) rows.Children.RemoveAt(50);
        }
        public void Run(bool minimized) {
            tray.Icon = System.Drawing.Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            tray.DoubleClick += delegate { View.WindowState = WindowState.Normal; View.Activate(); };
            var menu = new Forms.ContextMenuStrip();
            menu.Items.Add("Show VexScan", null, delegate { View.WindowState = WindowState.Normal; View.Activate(); });
            if (assistant != null) assistant.AddToTray(menu);
            menu.Items.Add("Pause or resume checks", null, delegate { if (watch == null) Start(); else Stop(); });
            menu.Items.Add("Exit", null, delegate { View.Close(); });
            tray.ContextMenuStrip = menu;
            tray.Visible = true;
            Start();
            if (minimized && watch != null) View.WindowState = WindowState.Minimized;
            View.Loaded += delegate {
                if (Control<CheckBox>("AutoCheck").IsChecked == true) {
                    daily.Start();
                    CheckForUpdate(false);
                }
            };
            View.ShowDialog();
        }
        public void Dispose() {
            if (assistant != null) assistant.Dispose();
            daily.Stop();
            lifetime.Cancel();
            lifetime.Dispose();
            Stop();
            SystemEvents.UserPreferenceChanged -= ThemeChanged;
            tray.Visible = false;
            if (tray.ContextMenuStrip != null) tray.ContextMenuStrip.Dispose();
            tray.Dispose();
        }
        [STAThread]
        public static void Main(string[] args) {
            string installer = null;
            bool first;
            bool minimized = Array.IndexOf(args, "--minimized") >= 0;
            using (var mutex = new System.Threading.Mutex(true, @"Local\PreClickAI_Downloads_v1", out first)) {
                if (!first) { if (!minimized) MessageBox.Show("VexScan is already open. Check the taskbar.", "VexScan"); return; }
                var startup = new StartPreference(Environment.GetFolderPath(Environment.SpecialFolder.Startup),
                    Assembly.GetExecutingAssembly().Location);
                string config = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PreClick AI");
                using (var app = new MonitorWindow(Downloads(), startup, new UpdatePreference(config), new AiSettings(config))) {
                    app.Run(minimized);
                    installer = app.pendingInstaller;
                }
            }
            if (installer != null) {
                try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(installer) { UseShellExecute = true }); }
                catch { MessageBox.Show("Could not open the installer. Reopen VexScan and try again.", "VexScan update"); }
            }
        }
    }
}
