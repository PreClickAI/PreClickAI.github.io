using System;
using System.IO;
using System.Collections.Concurrent;
using System.Threading;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Controls;

namespace PreClick {
    internal static class Tests {
        static void Expect(bool ok, string note) {
            if (!ok) throw new Exception("Failed test: " + note);
            Console.WriteLine("OK  " + note);
        }
        static void Render(MonitorWindow app, string name, bool dark) {
            app.Theme(dark);
            var root = (FrameworkElement)app.View.Content;
            root.Measure(new Size(675,580));
            root.Arrange(new Rect(0,0,675,580));
            root.UpdateLayout();
            var render = new RenderTargetBitmap(675,580,96,96,PixelFormats.Pbgra32);
            render.Render(root);
            var png = new PngBitmapEncoder();
            png.Frames.Add(BitmapFrame.Create(render));
            using(var output = File.Create(name)) png.Save(output);
        }
        [STAThread]
        public static void Main() {
            var folder = Path.GetFullPath(Path.Combine("build","test-" + Guid.NewGuid().ToString("N")));
            Directory.CreateDirectory(folder);
            var prior = Path.Combine(folder, "existing.txt");
            File.WriteAllText(prior, "existing");
            string partial = Path.Combine(folder,"sample.txt.crdownload");
            string final = Path.Combine(folder, "sample.txt");
            var list = new BlockingCollection<Finding>();
            Finding item;
            using(var watch = new FolderWatch(folder,list.Add)) {
                File.WriteAllText(partial,"Harmless PreClick test document.");
                Directory.CreateDirectory(Path.Combine(folder,"sub"));
                File.WriteAllText(Path.Combine(folder,"sub","child.txt"),"not watched");
                Expect(!list.TryTake(out item,2700),"No previous, nested or partial downloads checked");
                File.Move(partial, final);
                Expect(list.TryTake(out item,15000) && item.Name=="sample.txt" && !item.Warning, "Rename triggers one automatic check");
                Console.WriteLine(item.Detail);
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
            using (var app = new MonitorWindow(folder)) {
                app.Start();
                Expect(((TextBlock)app.View.FindName("State")).Text=="Watching Downloads", "Start");
                app.Add(item ?? Checks.Describe("sample.txt",sample,1,false));
                app.Add(risk);
                Render(app,"build/monitor-light.png",false);
                app.Stop();
                Expect(((TextBlock)app.View.FindName("State")).Text=="Monitoring paused", "Pause");
                Render(app,"build/monitor-dark.png",true);
            }
            Console.WriteLine("Desktop checks passed");
        }
    }
}
