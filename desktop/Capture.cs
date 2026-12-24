using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Automation;
using System.Windows.Interop;
using System.Windows.Media.Imaging;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;
using Forms = System.Windows.Forms;

namespace PreClick {
    // A single Windows hotkey. There is no keyboard hook or clipboard listener.
    internal sealed class Shortcut : IDisposable {
        internal const string Label = "Ctrl + Alt + P";
        const int Id = 0x51C1;
        const int HotkeyMessage = 0x312;
        readonly HwndSource source;
        readonly Action open;
        internal bool Active {get; private set;}
        [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hwnd, int id, uint modifiers, uint key);
        [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd, int id);
        internal Shortcut(HwndSource window, Action callback) {
            source=window;
            open=callback;
            source.AddHook(Receive);
        }
        internal bool Set(bool enable) {
            if (enable == Active) return true;
            if (enable) Active = RegisterHotKey(source.Handle,Id,0x4000 | 0x0002 | 0x0001,'P'); // no repeat, Ctrl, Alt
            else {
                if (!source.IsDisposed) UnregisterHotKey(source.Handle, Id);
                Active=false;
            }
            return Active == enable;
        }
        IntPtr Receive(IntPtr hwnd, int message, IntPtr wParam, IntPtr lParam, ref bool handled) {
            if (Active && message == HotkeyMessage && wParam == new IntPtr(Id)) {
                handled=true;
                source.Dispatcher.BeginInvoke(open);
            }
            return IntPtr.Zero;
        }
        public void Dispose() {
            Set(false);
            if (!source.IsDisposed) source.RemoveHook(Receive);
        }
    }

    internal static class Selection {
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out int pid);
        [DllImport("kernel32.dll")] static extern int GetCurrentProcessId();
        internal static async Task<string> Read() {
            IntPtr window=GetForegroundWindow();
            int pid;
            if (window == IntPtr.Zero || GetWindowThreadProcessId(window,out pid)==0 || pid==GetCurrentProcessId()) return "";
            // Some apps don't implement TextPattern or take too long to respond.
            var read=Task.Run(delegate {
                try {
                    var target=AutomationElement.FocusedElement;
                    object pattern;
                    if (target==null || target.Current.IsPassword || target.Current.ProcessId!=pid ||
                        GetForegroundWindow()!=window || !target.TryGetCurrentPattern(TextPattern.Pattern,out pattern)) return "";
                    var ranges=((TextPattern)pattern).GetSelection();
                    if (ranges==null || ranges.Length!=1 || GetForegroundWindow()!=window) return "";
                    return ranges[0].GetText(TextRisk.Limit+1).Trim();
                } catch { return ""; }
            });
            if (await Task.WhenAny(read,Task.Delay(900))!=read || GetForegroundWindow()!=window) return "";
            return await read;
        }
    }

    // A live selection overlay. No pixels are read until the user finishes dragging.
    internal sealed class AreaPicker : Forms.Form {
        private Point start, current;
        private bool dragging;
        internal Rectangle Area { get; private set; }
        internal static Rectangle DragBounds(Point a, Point b) {
            return Rectangle.FromLTRB(Math.Min(a.X,b.X),Math.Min(a.Y,b.Y),Math.Max(a.X,b.X),Math.Max(a.Y,b.Y));
        }
        internal AreaPicker() {
            FormBorderStyle=Forms.FormBorderStyle.None;
            StartPosition=Forms.FormStartPosition.Manual;
            Bounds=Forms.SystemInformation.VirtualScreen;
            AutoScaleMode=Forms.AutoScaleMode.None;
            ShowInTaskbar=false;
            TopMost=true;
            DoubleBuffered=true;
            Opacity=0.34;
            BackColor=Color.FromArgb(15,20,56);
            Cursor=Forms.Cursors.Cross;
            KeyPreview=true;
            AccessibleName="Drag around the text. Press Escape to cancel.";
            Shown+=delegate { Activate(); Focus(); };
            KeyDown+=delegate(object o,Forms.KeyEventArgs e) { if(e.KeyCode==Forms.Keys.Escape) { e.Handled=true; e.SuppressKeyPress=true; CancelPick(); } };
            Deactivate+=delegate { if (Visible && DialogResult==Forms.DialogResult.None) DialogResult=Forms.DialogResult.Cancel; };
            MouseDown+=delegate(object o,Forms.MouseEventArgs e) {
                if (e.Button!=Forms.MouseButtons.Left) { DialogResult=Forms.DialogResult.Cancel; return; }
                dragging=true; Capture=true;
                start=current=e.Location;
                Invalidate();
            };
            MouseMove+=delegate(object o,Forms.MouseEventArgs e) { current=e.Location; Invalidate(); };
            MouseUp+=delegate(object o,Forms.MouseEventArgs e) {
                if (!dragging || e.Button!=Forms.MouseButtons.Left) return;
                dragging=false; Capture=false;
                Area=Rectangle.Intersect(Forms.SystemInformation.VirtualScreen, DragBounds(PointToScreen(start),PointToScreen(e.Location)));
                DialogResult=Area.Width>=10 && Area.Height>=10 ? Forms.DialogResult.OK : Forms.DialogResult.Cancel;
            };
        }
        private void CancelPick() {
            dragging=false; Capture=false; Area=Rectangle.Empty;
            DialogResult=Forms.DialogResult.Cancel;
            Close();
        }
        protected override bool ProcessCmdKey(ref Forms.Message msg, Forms.Keys keyData) {
            if ((keyData & Forms.Keys.KeyCode)==Forms.Keys.Escape) { CancelPick(); return true; }
            return base.ProcessCmdKey(ref msg,keyData);
        }
        protected override void OnPaint(Forms.PaintEventArgs e) {
            base.OnPaint(e);
            if (dragging) {
                var rect=DragBounds(start,current);
                e.Graphics.FillRectangle(Brushes.LightSkyBlue,rect);
                using (var pen=new Pen(Color.White,3)) e.Graphics.DrawRectangle(pen,rect);
            } else {
                var r=new Rectangle(Math.Max(0,Math.Min(current.X+12,Width-355)),Math.Max(0,Math.Min(current.Y+17,Height-42)),350,40);
                e.Graphics.FillRectangle(Brushes.Black,r);
                Forms.TextRenderer.DrawText(e.Graphics,"Drag over text   •   Esc to cancel",SystemFonts.MessageBoxFont,r,Color.White,
                    Forms.TextFormatFlags.HorizontalCenter | Forms.TextFormatFlags.VerticalCenter);
            }
        }
    }

    internal sealed class Snip {
        internal BitmapSource Preview;
        internal string Text;
        internal string Error;
        internal static async Task<Snip> Pick() {
            Rectangle rect;
            using (var picker=new AreaPicker()) {
                if (picker.ShowDialog()!=Forms.DialogResult.OK) return null;
                rect=picker.Area;
            }
            if (rect.Width>4096 || rect.Height>4096 || (long)rect.Width*rect.Height > 10000000)
                return new Snip {Error="Snip a smaller area around the words you want to check."};
            await Task.Delay(120);
            using(var photo=new Bitmap(rect.Width,rect.Height,PixelFormat.Format32bppRgb)) {
                using(var g=Graphics.FromImage(photo)) g.CopyFromScreen(rect.Location,Point.Empty,rect.Size);
                return await Task.Run(() => Read(photo));
            }
        }
        internal static Snip Read(Bitmap image) {
            var data=image.LockBits(new Rectangle(0,0,image.Width,image.Height),ImageLockMode.ReadOnly,PixelFormat.Format32bppRgb);
            byte[] bytes=new byte[image.Width*image.Height*4];
            try { Marshal.Copy(data.Scan0,bytes,0,bytes.Length); }
            finally { image.UnlockBits(data); }
            var result=new Snip();
            try {
                result.Preview=BitmapSource.Create(image.Width,image.Height,96,96,
                    System.Windows.Media.PixelFormats.Bgr32,null,bytes,image.Width*4);
                result.Preview.Freeze();
                result.Text=Recognize(bytes,image.Width,image.Height);
                if (String.IsNullOrWhiteSpace(result.Text)) result.Error="No readable text. Try a closer snip or paste the words below.";
            } catch {
                result.Error="Windows text recognition is unavailable. Paste the words below or install a Windows OCR language pack.";
            } finally { Array.Clear(bytes,0,bytes.Length); }
            return result;
        }
        private static string Recognize(byte[] bytes,int w,int h) {
            using (var writer=new DataWriter()) {
                writer.WriteBytes(bytes);
                using (var image=SoftwareBitmap.CreateCopyFromBuffer(writer.DetachBuffer(),BitmapPixelFormat.Bgra8,w,h,BitmapAlphaMode.Ignore)) {
                    var engine=OcrEngine.TryCreateFromUserProfileLanguages();
                    if (engine==null) throw new InvalidOperationException();
                    var operation=engine.RecognizeAsync(image);
                    try {
                        var timer=System.Diagnostics.Stopwatch.StartNew();
                        while (operation.Status==Windows.Foundation.AsyncStatus.Started) {
                            if (timer.ElapsedMilliseconds>12000) { operation.Cancel(); throw new TimeoutException(); }
                            Thread.Sleep(25);
                        }
                        return operation.GetResults().Text.Trim();
                    } finally { operation.Close(); }
                }
            }
        }
    }
}
