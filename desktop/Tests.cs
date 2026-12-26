using System;
using System.IO;
using System.Collections.Concurrent;
using System.Threading;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Controls;

namespace PreClick {
    internal static partial class Tests {
        static void Expect(bool ok, string note) {
            if (!ok) throw new Exception("Failed test: " + note);
            Console.WriteLine("OK  " + note);
        }
        static void Render(MonitorWindow app, string name, bool dark) {
            app.Theme(dark);
            RenderWindow(app.View, name, 675, 713);
        }
        static void RenderWindow(Window window, string name, int width, int height) {
            var root = (FrameworkElement)window.Content;
            root.Measure(new Size(width,height));
            root.Arrange(new Rect(0,0,width,height));
            root.UpdateLayout();
            var render = new RenderTargetBitmap(width,height,96,96,PixelFormats.Pbgra32);
            render.Render(root);
            var png = new PngBitmapEncoder();
            png.Frames.Add(BitmapFrame.Create(render));
            using(var output = File.Create(name)) png.Save(output);
        }
        [STAThread]
        public static void Main(string[] args) {
            if (Array.IndexOf(args, "--probe-updates") >= 0) {
                Console.WriteLine("Installed version  " + Updates.Current);
                Console.WriteLine("GitHub stable version  " + Updates.Latest(CancellationToken.None).GetAwaiter().GetResult());
                return;
            }
            const string sampleRelease = "{\"tag_name\":\"windows-v1.10.0\",\"prerelease\":false,\"draft\":false,\"assets\":[{\"name\":\"PreClick-Setup.exe\",\"state\":\"uploaded\"}]}";
            var latest = Updates.ReadVersion(System.Text.Encoding.UTF8.GetBytes(sampleRelease));
            Expect(latest > new Version("1.2.0") && latest == new Version("1.10.0"), "Numeric release version comparison");
            Expect(Updates.ReviewPage(latest) == "https://github.com/VexScan/vexscan.github.io/releases/tag/windows-v1.10.0", "Release page is restricted to VexScan");
            Expect(Updates.ReadVersion(System.Text.Encoding.UTF8.GetBytes(sampleRelease.Replace("PreClick-Setup.exe", "VexScan-Setup.exe"))) == latest, "Renamed installer is accepted");
            foreach (var invalid in new[] { sampleRelease.Replace("false","true"), sampleRelease.Replace("uploaded","pending"),
                sampleRelease.Replace("1.10.0","1.10.0-beta"), sampleRelease.Replace("1.10.0","../other"), sampleRelease.Replace("Setup","Other") }) {
                bool rejected = false;
                try { Updates.ReadVersion(System.Text.Encoding.UTF8.GetBytes(invalid)); }
                catch (InvalidDataException) { rejected = true; }
                Expect(rejected, "Ignore unpublished, malformed or incomplete release");
            }
            var folder = Path.GetFullPath(Path.Combine("build","test-" + Guid.NewGuid().ToString("N")));
            Directory.CreateDirectory(folder);
            var prior = Path.Combine(folder, "existing.txt");
            File.WriteAllText(prior, "existing");
            string partial = Path.Combine(folder,"sample.txt.crdownload");
            string final = Path.Combine(folder, "sample.txt");
            var list = new BlockingCollection<Finding>();
            Finding item;
            var messages = new ConcurrentQueue<string>();
            using(var watch = new FolderWatch(folder,delegate(Finding f) { messages.Enqueue("done " + f.Name); list.Add(f); },
                delegate(string name) { messages.Enqueue("checking " + name); })) {
                File.WriteAllText(partial,"Harmless PreClick test document.");
                Directory.CreateDirectory(Path.Combine(folder,"sub"));
                File.WriteAllText(Path.Combine(folder,"sub","child.txt"),"not watched");
                Expect(!list.TryTake(out item,2700),"No previous, nested or partial downloads checked");
                File.Move(partial, final);
                Expect(list.TryTake(out item,15000) && item.Name=="sample.txt" && !item.Warning, "Rename triggers one automatic check");
                Console.WriteLine(item.Detail);
                string step;
                Expect(messages.TryDequeue(out step) && step == "checking sample.txt" && messages.TryDequeue(out step) && step == "done sample.txt", "Checking is announced before the result");
                var path = Path.Combine(folder,"writing.txt");
                using (var stream = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None)) {
                    stream.WriteByte(65);
                    Expect(!list.TryTake(out item,3000),"Wait for writer to close");
                }
                Expect(list.TryTake(out item,12000) && item.Name=="writing.txt","Check completed file");
            }
            File.WriteAllText(Path.Combine(folder,"paused.txt"),"no check");
            Expect(!list.TryTake(out item,2800),"Stopping the watcher stops checks");
            var sample = new byte[]{65,66};
            var risk = Checks.Describe("receipt.pdf.exe",sample,1,false);
            Expect(risk.Warning, "Double extension warning");
            Expect(Checks.Describe("demo.pdf",sample,32768,false).Warning, "Threat result warning");
            Expect(Checks.Describe("large.pdf",sample,-1,true).Status == "Limited check", "Large files get limited results");
            Expect(Checks.Describe("demo.pdf",sample,-1,false).Status == "Limited check", "Antimalware failure is visible");
            var scratch = Path.Combine(folder,"test-shortcuts");
            Directory.CreateDirectory(scratch);
            var preference = new StartPreference(scratch, Path.GetFullPath("build/PreClick.exe"));
            Expect(!preference.Enabled, "Sign-in is opt-in");
            preference.Set(true);
            Expect(preference.Enabled, "Minimized shortcut verified in scratch folder");
            preference.Set(false);
            Expect(!preference.Enabled && Directory.GetFiles(scratch).Length == 0, "Opt-out removes the test shortcut");
            Expect(risk.Risk == 4 && Checks.Describe("demo.pdf",sample,32768,false).Risk == 5 && Checks.Describe("note.txt",sample,-1,true).Risk == 0, "Risk scale distinguishes threats and incomplete checks");
            var updates = new UpdatePreference(Path.Combine(folder,"settings"));
            Expect(updates.Enabled, "Automatic updates check defaults on");
            updates.Set(false);
            Expect(!new UpdatePreference(Path.Combine(folder,"settings")).Enabled, "Opt-out survives a restart");
            updates.Set(true);
            using (var app = new MonitorWindow(folder,preference,updates)) {
                AssistantChecks(app,Path.Combine(folder,"assistant"));
                app.ShowUpdate(Updates.Current, true);
                Expect(((Button)app.View.FindName("ReviewUpdate")).Visibility == Visibility.Collapsed, "No update offered for same version");
                app.ShowUpdate(new Version(1,0,0), false);
                Expect(((DockPanel)app.View.FindName("UpdatePanel")).Visibility == Visibility.Collapsed, "No automatic downgrade");
                app.ShowUpdate(new Version(Updates.Current.Major,Updates.Current.Minor+1,0), false);
                Expect(((Button)app.View.FindName("ReviewUpdate")).Visibility == Visibility.Visible, "Stable update has a release link");
                app.Start();
                Expect(((TextBlock)app.View.FindName("State")).Text=="Monitoring downloads", "Start");
                app.Add(item ?? Checks.Describe("sample.txt",sample,1,false));
                app.Add(risk);
                Render(app,"build/monitor-light.png",false);
                var notices = new Notices(app.View, app.View.Icon);
                var progress = notices.Create("receipt.pdf.exe", null);
                Expect(((TextBlock)progress.FindName("Headline")).Text.Contains("Checking download"), "Checking notification");
                progress.Close();
                var warning = notices.Create(risk.Name, risk);
                Expect(((Panel)warning.FindName("Meter")).Children.Count == 5, "Warning meter rendered");
                RenderWindow(warning, "build/risk-light.png",424,345);
                warning.Close();
                app.Stop();
                app.ShowUpdate(Updates.Current, true);
                Expect(((TextBlock)app.View.FindName("State")).Text=="Monitoring paused", "Pause");
                Render(app,"build/monitor-dark.png",true);
                var darkWarning = notices.Create(risk.Name, risk);
                RenderWindow(darkWarning, "build/risk-dark.png",424,345);
                darkWarning.Close();
            }
            Console.WriteLine("Desktop checks passed");
        }
    }
}
