using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Threading;

namespace PreClick {
    internal sealed class Notices {
        private readonly Window main;
        private readonly ImageSource mark;
        private readonly Queue<Finding> warnings = new Queue<Finding>();
        private Window current;
        private bool alert;
        private readonly DispatcherTimer timer = new DispatcherTimer();
        private DateTime started;
        private Finding result;
        private string activeName;

        internal Notices(Window view, ImageSource logo) {
            main = view;
            mark = logo;
            timer.Tick += delegate {
                timer.Stop();
                if (result != null) ShowResult();
                else Dismiss();
            };
        }
        internal Window Create(string name, Finding finding) {
            Window window;
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Notice.xaml"))
                window = (Window)XamlReader.Load(stream);
            window.Resources = main.Resources;
            window.Width = Math.Min(SystemParameters.WorkArea.Width - 24, 424);
            ((Image)window.FindName("Logo")).Source = mark;
            bool busy = finding == null;
            bool risk = !busy && finding.Risk > 0;
            bool warning = !busy && finding.Warning;
            ((TextBlock)window.FindName("Headline")).Text = busy ? "Checking download…" :
                risk ? "Are you sure you want to continue?" : finding.Status;
            ((TextBlock)window.FindName("Filename")).Text = name.Replace('\u202e', '?').Replace('\u202d', '?');
            ((FrameworkElement)window.FindName("Progress")).Visibility = busy ? Visibility.Visible : Visibility.Collapsed;
            ((FrameworkElement)window.FindName("RiskBox")).Visibility = risk ? Visibility.Visible : Visibility.Collapsed;
            ((FrameworkElement)window.FindName("Scope")).Visibility = risk ? Visibility.Visible : Visibility.Collapsed;
            ((FrameworkElement)window.FindName("Actions")).Visibility = warning ? Visibility.Visible : Visibility.Collapsed;
            var detail = (TextBlock)window.FindName("Details");
            detail.Visibility = busy ? Visibility.Collapsed : Visibility.Visible;
            if (!busy) detail.Text = (risk ? "Possible risks detected. " : "") + finding.Detail;
            if (risk) {
                string label = finding.Risk >= 5 ? "Critical" : finding.Risk >= 4 ? "High" : "Caution";
                Brush color = new SolidColorBrush((Color)ColorConverter.ConvertFromString(
                    finding.Risk >= 5 ? "#EE4259" : finding.Risk >= 4 ? "#ED693B" : "#E6A028"));
                ((TextBlock)window.FindName("Risk")).Text = finding.Status;
                ((TextBlock)window.FindName("Score")).Text = label + "   " + finding.Risk + "/5";
                var bar = (Panel)window.FindName("Meter");
                for (int i = 0; i < 5; ++i) bar.Children.Add(new Border {
                    Background = i < finding.Risk ? color : (Brush)main.Resources["Line"],
                    CornerRadius = new CornerRadius(4), Margin = new Thickness(2,0,2,0)
                });
            }
            ((Button)window.FindName("CloseButton")).Click += delegate { Dismiss(); };
            ((Button)window.FindName("Dismiss")).Click += delegate { Dismiss(); };
            ((Button)window.FindName("Review")).Click += delegate {
                main.WindowState = WindowState.Normal;
                main.Activate();
                Dismiss();
            };
            window.Loaded += delegate {
                var area = SystemParameters.WorkArea;
                window.Left = area.Right - window.ActualWidth - 14;
                window.Top = Math.Max(area.Top + 8, area.Bottom - window.ActualHeight - 14);
            };
            window.PreviewKeyDown += delegate(object s, System.Windows.Input.KeyEventArgs e) {
                if (e.Key == System.Windows.Input.Key.Escape) Dismiss();
            };
            return window;
        }
        private void Display(string name, Finding finding, int seconds) {
            timer.Stop();
            if (current != null) current.Close();
            alert = finding != null && finding.Warning;
            var popup = Create(name, finding);
            current = popup;
            popup.Closed += delegate {
                if (current == popup) {
                    current = null;
                    alert = false;
                }
            };
            popup.Show();
            if (seconds > 0) Later(TimeSpan.FromSeconds(seconds));
        }
        private void Later(TimeSpan delay) {
            timer.Stop();
            timer.Interval = delay;
            timer.Start();
        }
        internal void Checking(string name) {
            if (alert) return;
            if (result != null && result.Warning) { ShowResult(); return; }
            activeName = name;
            result = null;
            started = DateTime.UtcNow;
            Display(name, null, 12);
        }
        internal void Finish(Finding f) {
            if (alert || (result != null && result.Warning)) {
                if (f.Warning && warnings.Count < 50) warnings.Enqueue(f);
                return;
            }
            result = f;
            var remaining = TimeSpan.FromMilliseconds(1200) - (DateTime.UtcNow - started);
            if (activeName == f.Name && remaining.TotalMilliseconds > 0) Later(remaining);
            else ShowResult();
        }
        private void ShowResult() {
            var f = result;
            result = null;
            activeName = null;
            Display(f.Name, f, f.Warning ? 0 : 5);
        }
        private void Dismiss() {
            timer.Stop();
            if (current != null) current.Close();
            if (result != null && result.Warning) ShowResult();
            else if (warnings.Count > 0) { result = warnings.Dequeue(); ShowResult(); }
            else result = null;
        }
        internal void Clear() {
            warnings.Clear();
            result = null;
            activeName = null;
            Dismiss();
        }
    }
}
