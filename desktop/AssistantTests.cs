using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Web.Script.Serialization;
using Drawing=System.Drawing;

namespace PreClick {
    internal static partial class Tests {
        const string Example = "URGENT! Your account will be locked. Share your verification code at https://bit.ly/example to keep access.";
        const string Answer = "This message pressures you to share a code. A code can let someone into your account. Open your bank’s app directly instead.";
        class FakeApi : HttpMessageHandler {
            internal int Calls;
            internal string Body, Url, Auth;
            internal HttpStatusCode Code=HttpStatusCode.OK;
            protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token) {
                Calls++;
                Body=await request.Content.ReadAsStringAsync();
                Url=request.RequestUri.AbsoluteUri;
                Auth=request.Headers.Authorization.ToString();
                return new HttpResponseMessage(Code) { Content=new StringContent(new JavaScriptSerializer().Serialize(
                    new { success=true,result=new {response=Answer} })) };
            }
        }
        static void AssistantChecks(MonitorWindow app,string folder) {
            var settings=new AiSettings(folder);
            Expect(!settings.Connected && !settings.Shortcut,"AI and global shortcut start off");
            settings.Shortcut=true;
            Expect(new AiSettings(folder).Shortcut,"Hotkey opt-in persists");
            settings.Shortcut=false;
            Expect(!new AiSettings(folder).Shortcut,"Hotkey opt-out persists");
            var area=AreaPicker.DragBounds(new Drawing.Point(100,80),new Drawing.Point(-100,10));
            Expect(area.Left==-100 && area.Width==200 && area.Height==70,"Reverse drag and negative monitor coordinates");
            Expect(TextRisk.Inspect(Example).Level>=4,"Local warning for urgency, security code and disguised link");
            Expect(TextRisk.Inspect("Please press Win + R to complete the check").Level==5,"Local warning for suspicious run prompt");
            Expect(TextRisk.Inspect("Thanks for the notes").Level==0,"Plain text carries no invented risk");
            Expect(TextRisk.Inspect("your code is 123456").Private && TextRisk.Inspect("API key = sample").Private,"Obvious secrets stay local");
            var token=new string('z',40);
            var account=new string('a',32);
            Expect(!AiSettings.Valid("another.host/path",token) && !AiSettings.Valid(account, token+"\r\nX-Test: fail"),"Invalid IDs and header characters rejected");
            settings.Save(account,token);
            Expect(new AiSettings(folder).Load()[1]==token && !File.ReadAllText(Path.Combine(folder,"workers-ai.bin")).Contains(token),"Windows protects the test token on disk");
            var mock=new FakeApi();
            string answer=Advice.Ask(settings,Example,CancellationToken.None,mock).GetAwaiter().GetResult();
            Expect(answer==Answer && mock.Calls==1,"Mock Workers AI response displayed as text");
            Expect(mock.Auth=="Bearer "+token && mock.Url=="https://api.cloudflare.com/client/v4/accounts/"+account+"/ai/run/@cf/ibm-granite/granite-4.0-h-micro","Token sent only to the expected provider in a request header");
            Expect(mock.Body.Contains(Example) && !mock.Body.Contains(token) && !mock.Body.Contains("base64"),"Only the reviewed text and prompt in the request");
            var refused=new FakeApi();
            try { Advice.Ask(settings,"My verification code is 654321",CancellationToken.None,refused).GetAwaiter().GetResult(); }
            catch (AdviceException) {}
            Expect(refused.Calls==0,"Verification code blocked before transport");
            var secret=new FakeApi();
            try { Advice.Ask(settings,"Copied value "+token,CancellationToken.None,secret).GetAwaiter().GetResult(); }
            catch (AdviceException) {}
            Expect(secret.Calls==0,"Configured token never included in the prompt");
            bool throttled=false;
            try { Advice.Ask(settings,Example,CancellationToken.None,new FakeApi {Code=(HttpStatusCode)429}).GetAwaiter().GetResult(); }
            catch (AdviceException ex) { throttled=ex.Message.Contains("limit"); }
            Expect(throttled,"Quota failure leaves a usable local review");
            settings.Forget();
            Expect(!settings.Connected,"Forget key removes the protected test file");
            using (var bitmap=new Drawing.Bitmap(590,120))
            using (var g=Drawing.Graphics.FromImage(bitmap))
            using (var font=new Drawing.Font("Arial",26)) {
                g.Clear(Drawing.Color.White);
                g.DrawString("PreClick sample text 123",font,Drawing.Brushes.Black,9,25);
                var capture=Task.Run(()=>Snip.Read(bitmap)).GetAwaiter().GetResult();
                Expect(capture.Preview!=null && capture.Preview.IsFrozen,"Local screenshot preview built from a synthetic image");
                if (capture.Error!=null) Console.WriteLine("OCR unavailable on this host. Manual paste enabled.");
                else Expect(capture.Text.Contains("123"),"Windows OCR recognizes synthetic text in memory");
            }
            app.Theme(false);
            using (var tray=new System.Windows.Forms.ContextMenuStrip())
            using (var helper=new Assistant(app.View,settings)) {
                helper.AddToTray(tray);
                Expect(tray.Items[0].Text=="Ask PreClick" && tray.Items[1].Text.Contains(Shortcut.Label),"Tray exposes the assistant and shortcut toggle");
            }
            var review=new ReviewWindow(app.View,settings);
            review.Hint(true);
            var view=review.View;
            review.Fill(Example,"Highlighted text",null);
            var ask=(Button)view.FindName("Ask");
            Expect((string)ask.Content=="Connect AI" && ((Panel)view.FindName("Scale")).Children.Count==5,"Keyless assistant has a five-step local meter");
            ((FrameworkElement)view.Content).SetResourceReference(Panel.BackgroundProperty,"Canvas");
            RenderWindow(view,"build/assistant-light.png",520,654);
            ask.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            Expect(((FrameworkElement)view.FindName("ConnectBox")).Visibility==Visibility.Visible,"AI setup is explicit");
            ((TextBox)view.FindName("Account")).Text=account;
            ((PasswordBox)view.FindName("Token")).Password=token;
            ((Button)view.FindName("SaveKey")).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            Expect(settings.Connected && ((PasswordBox)view.FindName("Token")).Password=="" && ask.IsEnabled && ((string)ask.Content).Contains("Cloudflare"),"Saving a token clears the field and waits for explicit send");
            review.Fill("Your code is 123456","Screen text",null);
            Expect(!ask.IsEnabled,"Sensitive preview disables AI send");
            review.Fill(Example,"Highlighted text",null);
            app.Theme(true);
            ((Border)view.FindName("ResponseBox")).Visibility=Visibility.Visible;
            ((TextBlock)view.FindName("Response")).Text=Answer;
            RenderWindow(view,"build/assistant-dark.png",520,740);
            ((Button)view.FindName("ClearText")).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            Expect(((TextBox)view.FindName("Input")).Text=="" && ((TextBlock)view.FindName("Response")).Text=="" && !ask.IsEnabled,"Clear removes input and previous advice");
            ((Button)view.FindName("Settings")).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            RenderWindow(view,"build/assistant-settings.png",520,654);
            ((Button)view.FindName("ForgetKey")).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            Expect(!settings.Connected,"AI settings can disconnect");
            view.Close();
            if (Environment.GetEnvironmentVariable("RUNNER_ENVIRONMENT")=="github-hosted") {
                using (var source=new HwndSource(new HwndSourceParameters("PreClick hotkey test") {WindowStyle=0,ParentWindow=new IntPtr(-3)}))
                using (var shortcut=new Shortcut(source,delegate {})) {
                    Expect(shortcut.Set(true) && shortcut.Active && shortcut.Set(false) && !shortcut.Active,"Windows shortcut registers and unregisters on an isolated runner");
                }
            }
        }
    }
}
