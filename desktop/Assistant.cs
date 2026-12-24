using System;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media;
using Forms = System.Windows.Forms;

namespace PreClick {
    internal sealed class Assistant : IDisposable {
        readonly Window main;
        readonly AiSettings settings;
        readonly CheckBox enable;
        readonly Forms.ToolStripMenuItem traySwitch;
        Shortcut hotkey;
        ReviewWindow review;
        bool opening,disposed;

        internal Assistant(Window owner, AiSettings config) {
            main=owner;
            settings=config;
            enable=(CheckBox)main.FindName("Shortcut");
            traySwitch=new Forms.ToolStripMenuItem("Enable " + Shortcut.Label);
            traySwitch.Click+=delegate { Toggle(!traySwitch.Checked); };
            enable.Click+=delegate { Toggle(enable.IsChecked==true); };
            ((Button)main.FindName("Assistant")).Click+=delegate { Open(false); };
            main.SourceInitialized+=delegate {
                hotkey=new Shortcut(HwndSource.FromHwnd(new WindowInteropHelper(main).Handle),delegate { if (!disposed && hotkey.Active) Open(true); });
                if (settings.Shortcut) Toggle(true);
            };
            main.Closed+=delegate { Dispose(); };
        }
        internal void AddToTray(Forms.ContextMenuStrip menu) {
            menu.Items.Add("Ask PreClick",null,delegate { Open(false); });
            menu.Items.Add(traySwitch);
            menu.Items.Add(new Forms.ToolStripSeparator());
        }
        void Toggle(bool on) {
            if (hotkey==null || disposed) return;
            bool applied=hotkey.Set(on);
            var status=(TextBlock)main.FindName("ShortcutStatus");
            string notice=applied ? "" : "Shortcut unavailable. Use Ask PreClick from the tray or free up Ctrl + Alt + P.";
            try {
                if (settings.Shortcut!=hotkey.Active) settings.Shortcut=hotkey.Active;
            } catch { notice="Couldn’t save the shortcut setting. This change only applies until you exit."; }
            status.Text=notice;
            status.Visibility=notice.Length>0 ? Visibility.Visible : Visibility.Collapsed;
            enable.IsChecked=traySwitch.Checked=hotkey.Active;
            if (review!=null) review.Hint(hotkey.Active);
        }
        async void Open(bool readSelection) {
            if (disposed || opening) return;
            if (review!=null && (!readSelection || review.Busy)) { review.Focus(); return; }
            opening=true;
            try {
                string text=readSelection && (review==null || !review.View.IsActive) ? await Selection.Read() : "";
                if (disposed) return;
                if (review==null) {
                    review=new ReviewWindow(main,settings);
                    review.Hint(hotkey!=null && hotkey.Active);
                    review.View.Closed+=delegate { review=null; };
                }
                var current=review;
                if (readSelection && String.IsNullOrWhiteSpace(text)) {
                    await current.Capture();
                    return;
                }
                if (readSelection) current.Fill(text,"Highlighted text",null);
                current.Focus();
            } catch {
                if (!disposed) MessageBox.Show("Couldn’t read this selection. Open Ask PreClick and paste the text instead.","PreClick AI");
            } finally { opening=false; }
        }
        public void Dispose() {
            if (disposed) return;
            disposed=true;
            if (hotkey!=null) hotkey.Dispose();
            if (review!=null) review.View.Close();
            traySwitch.Dispose();
        }
    }

    internal sealed class ReviewWindow {
        internal readonly Window View;
        readonly AiSettings settings;
        readonly TextBox input,account;
        readonly PasswordBox password;
        readonly Button ask;
        readonly Border connect;
        readonly ScrollViewer scroll;
        readonly Image preview;
        CancellationTokenSource pending;
        bool closed,capturing;
        internal bool Busy { get { return pending!=null || capturing; } }
        T Find<T>(string id) where T:FrameworkElement { return (T)View.FindName(id); }
        internal ReviewWindow(Window main,AiSettings config) {
            settings=config;
            using (Stream stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Assistant.xaml"))
                View=(Window)XamlReader.Load(stream);
            View.Resources=main.Resources;
            View.Icon=Find<Image>("Mark").Source=main.Icon;
            View.Height=Math.Min(View.Height,Math.Max(View.MinHeight,SystemParameters.WorkArea.Height-16));
            input=Find<TextBox>("Input");
            preview=Find<Image>("Thumbnail");
            password=Find<PasswordBox>("Token");
            account=Find<TextBox>("Account");
            connect=Find<Border>("ConnectBox");
            scroll=Find<ScrollViewer>("ReviewScroll");
            ask=Find<Button>("Ask");
            input.MaxLength=TextRisk.Limit;
            input.TextChanged+=delegate { if (!closed) Refresh(); };
            Find<Button>("Snip").Click+=async delegate { await Capture(); };
            Find<Button>("ClearText").Click+=delegate { Fill("","Review text",null); input.Focus(); };
            Find<Button>("Settings").Click+=delegate { Settings(connect.Visibility!=Visibility.Visible); };
            Find<Button>("ForgetKey").Click+=delegate {
                try { settings.Forget(); Settings(true); }
                catch { KeyMessage("Couldn’t remove the saved key. Revoke it in Cloudflare."); }
            };
            Find<Button>("SaveKey").Click+=delegate {
                string id=account.Text.Trim(), token=password.Password.Trim();
                if (!AiSettings.Valid(id,token)) {
                    KeyMessage("Use a 32-character account ID and a Workers AI API token.");
                    return;
                }
                try { settings.Save(id,token); Settings(false); }
                catch { KeyMessage("Windows couldn’t protect and save this token."); }
                finally { password.Clear(); }
            };
            Find<Button>("Guide").Click+=delegate {
                const string url="https://developers.cloudflare.com/workers-ai/get-started/rest-api/";
                try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(url) { UseShellExecute=true }); }
                catch { KeyMessage("Open "+url); }
            };
            ask.Click+=async delegate {
                if (pending!=null) { pending.Cancel(); return; }
                if (connect.Visibility==Visibility.Visible) { Settings(false); return; }
                if (!settings.Connected) { Settings(true); return; }
                await Send();
            };
            View.PreviewKeyDown+=delegate(object sender,KeyEventArgs e) {
                if (e.Key==Key.Escape) { e.Handled=true; if (pending!=null) pending.Cancel(); else View.Close(); }
            };
            View.Closed+=delegate {
                closed=true;
                if (pending!=null) pending.Cancel();
                input.Clear(); preview.Source=null; password.Clear(); account.Clear();
                Find<TextBlock>("Response").Text="";
            };
            Refresh();
        }
        internal void Hint(bool active) {
            Find<TextBlock>("ShortcutHint").Text=active ? Shortcut.Label+"   ·   Highlight or snip" : "On-demand safety check";
        }
        internal void Focus() {
            if (closed || capturing) return;
            if (View.WindowState==WindowState.Minimized) View.WindowState=WindowState.Normal;
            if (!View.IsVisible) View.Show();
            View.Activate();
            if (connect.Visibility!=Visibility.Visible) input.Focus();
        }
        void KeyMessage(string text) { Find<TextBlock>("KeyState").Text=text; }
        void Settings(bool show) {
            password.Clear(); account.Clear();
            bool linked=settings.Connected;
            KeyMessage(linked ? "Token saved. Save another to replace it, or forget it here." : "Local review works without an account.");
            Find<Button>("ForgetKey").Visibility=linked ? Visibility.Visible : Visibility.Collapsed;
            connect.Visibility=show ? Visibility.Visible : Visibility.Collapsed;
            Find<Button>("Settings").Content=show ? "Done" : "AI settings";
            Refresh();
            scroll.ScrollToTop();
            if (show) account.Focus();
        }
        internal void Fill(string text,string source,Snip snip) {
            Settings(false);
            string warning=snip==null ? null : snip.Error;
            text=text ?? "";
            if (text.Length>TextRisk.Limit) {
                warning="Only the first "+TextRisk.Limit+" characters are shown. Select a shorter passage if needed.";
                text=text.Substring(0,TextRisk.Limit);
                if (Char.IsHighSurrogate(text[text.Length-1])) text=text.Substring(0,text.Length-1);
            }
            Find<TextBlock>("Source").Text=source;
            var status=Find<TextBlock>("CaptureStatus");
            status.Text=warning;
            status.Visibility=String.IsNullOrEmpty(warning) ? Visibility.Collapsed : Visibility.Visible;
            preview.Source=snip==null ? null : snip.Preview;
            preview.Visibility=preview.Source==null ? Visibility.Collapsed : Visibility.Visible;
            input.Text=text;
            input.ScrollToHome();
            Refresh();
        }
        internal async Task Capture() {
            if (closed || Busy) return;
            capturing=true;
            bool wasOpen=View.IsVisible;
            if (wasOpen) View.Hide();
            try {
                Snip snip=await Snip.Pick();
                if (closed) return;
                if (snip!=null) Fill(snip.Text,"Screen text",snip);
                else if (!wasOpen) View.Close();
            } catch {
                if (!closed) Fill("","Review text",new Snip {Error="Couldn't snip this area. Try a smaller region or paste text instead."});
            } finally {
                capturing=false;
                if (!closed) Focus();
            }
        }
        void Refresh() {
            var risk=TextRisk.Inspect(input.Text);
            bool empty=String.IsNullOrWhiteSpace(input.Text);
            Find<TextBlock>("Length").Text=input.Text.Length+" / "+TextRisk.Limit;
            Find<TextBlock>("Grade").Text=empty ? "Local check" : "Local risk  ·  "+risk.Level+"/5";
            Find<TextBlock>("Verdict").Text=risk.Heading;
            Find<TextBlock>("Reasons").Text=risk.Detail;
            var meter=Find<Panel>("Scale");
            meter.Children.Clear();
            Brush color=new SolidColorBrush((Color)ColorConverter.ConvertFromString(risk.Level>=4 ? "#EE634F" : "#ECA32C"));
            for (int i=0; i<5; i++) {
                var bar=new Border { CornerRadius=new CornerRadius(3), Margin=new Thickness(2,0,2,0) };
                if (i<risk.Level) bar.Background=color;
                else bar.SetResourceReference(Border.BackgroundProperty,"Line");
                meter.Children.Add(bar);
            }
            Find<Border>("ResponseBox").Visibility=Visibility.Collapsed;
            Find<TextBlock>("Response").Text="";
            bool linked=settings.Connected;
            bool editing=connect.Visibility==Visibility.Visible;
            bool blocked=risk.Private || input.Text.Length>TextRisk.Limit;
            var disclosure=Find<TextBlock>("Disclosure");
            disclosure.SetResourceReference(TextBlock.ForegroundProperty,blocked ? "Alert" : "Muted");
            disclosure.Text=blocked ? "Possible private data or oversized text. Remove it before sending. Local checks still work."
                : editing ? "Saving a token doesn’t send your text. You decide when to share it."
                : linked ? "Only the text above goes to Cloudflare when you send. The image stays here. AI can make mistakes."
                : "This review uses local rules. Connect Workers AI for an optional explanation. Nothing is sent automatically.";
            ask.Content=editing ? "Back to review" : linked ? "Send text to Cloudflare AI" : "Connect AI";
            ask.IsEnabled=editing || !linked || (!empty && !blocked);
            ask.Opacity=ask.IsEnabled ? 1 : 0.55;
        }
        void SetBusy(bool value) {
            input.IsReadOnly=value;
            foreach (string name in new[]{"Settings","Snip","ClearText"}) Find<Button>(name).IsEnabled=!value;
            ask.Content=value ? "Cancel request" : "Send text to Cloudflare AI";
        }
        async Task Send() {
            string text=input.Text;
            if (String.IsNullOrWhiteSpace(text) || TextRisk.Inspect(text).Private || text.Length>TextRisk.Limit) return;
            using (var request=new CancellationTokenSource()) {
                pending=request;
                SetBusy(true);
                var title=Find<TextBlock>("ResponseTitle");
                var content=Find<TextBlock>("Response");
                title.Text="Reviewing with AI…";
                content.Text="Looking for warning signs in the text.";
                Find<Border>("ResponseBox").Visibility=Visibility.Visible;
                scroll.ScrollToBottom();
                try {
                    string explanation=await Advice.Ask(settings,text,request.Token);
                    if (!closed && !request.IsCancellationRequested) {
                        title.Text="AI explanation";
                        content.Text=explanation;
                    }
                } catch (Exception e) {
                    if (!closed) {
                        title.Text="AI review unavailable";
                        content.Text=e is AdviceException ? e.Message : "Couldn’t reach Workers AI. The local review is still available.";
                    }
                } finally {
                    pending=null;
                    if (!closed) {
                        if (request.IsCancellationRequested) {
                            title.Text="Review canceled";
                            content.Text="The text may already have reached Cloudflare.";
                        }
                        SetBusy(false);
                        scroll.ScrollToBottom();
                    }
                }
            }
        }
    }
}
