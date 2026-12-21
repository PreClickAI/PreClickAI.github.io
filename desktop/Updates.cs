using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

[assembly: AssemblyTitle("PreClick AI")]
[assembly: AssemblyProduct("PreClick AI")]
[assembly: AssemblyVersion("1.2.0.0")]
[assembly: AssemblyFileVersion("1.2.0.0")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]

namespace PreClick {
    internal static class Updates {
        private const string Api = "https://api.github.com/repos/PreClickAI/PreClickAI.github.io/releases/latest";
        private const string ReleaseRoot = "https://github.com/PreClickAI/PreClickAI.github.io/releases/tag/windows-v";
        private static readonly Version Compiled = Assembly.GetExecutingAssembly().GetName().Version;
        internal static readonly Version Current = new Version(Compiled.Major, Compiled.Minor, Compiled.Build);

        // Parse only the fields we need. The response can never supply a URL or command to run.
        [DataContract]
        private class Release {
            [DataMember(Name="tag_name", IsRequired=true)] public string Tag { get; set; }
            [DataMember(Name="draft", IsRequired=true)] public bool Draft { get; set; }
            [DataMember(Name="prerelease", IsRequired=true)] public bool Preview { get; set; }
            [DataMember(Name="assets", IsRequired=true)] public Asset[] Assets { get; set; }
        }
        [DataContract]
        private class Asset {
            [DataMember(Name="name")] public string Name { get; set; }
            [DataMember(Name="state")] public string State { get; set; }
        }

        internal static Version ReadVersion(byte[] data) {
            Release release;
            using (var stream = new MemoryStream(data)) {
                var serializer = new DataContractJsonSerializer(typeof(Release));
                release = (Release)serializer.ReadObject(stream);
            }
            Version version;
            if (release == null || release.Draft || release.Preview || release.Tag == null ||
                !Regex.IsMatch(release.Tag, @"\Awindows-v[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z") ||
                !Version.TryParse(release.Tag.Substring("windows-v".Length), out version) ||
                release.Tag != "windows-v" + version.ToString(3) || release.Assets == null ||
                !Array.Exists(release.Assets, a => a != null && a.Name == "PreClick-Setup.exe" && a.State == "uploaded"))
                throw new InvalidDataException("No stable Windows release found.");
            return version;
        }
        internal static string ReviewPage(Version version) {
            return ReleaseRoot + version.ToString(3);
        }
        internal static async Task<Version> Latest(CancellationToken cancel) {
            // Rely on Windows trust and certificate validation. Never follow a redirect to a different endpoint.
            using (var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })) {
                client.Timeout = TimeSpan.FromSeconds(12);
                client.MaxResponseContentBufferSize = 512 * 1024;
                client.DefaultRequestHeaders.UserAgent.ParseAdd("PreClickAI-UpdateCheck");
                client.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
                using (var response = await client.GetAsync(Api, cancel).ConfigureAwait(false)) {
                    if (response.StatusCode != HttpStatusCode.OK) throw new HttpRequestException("GitHub unavailable.");
                    var bytes = await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
                    return ReadVersion(bytes);
                }
            }
        }
    }

    // Local-only preference. An update check never includes user or file information.
    internal sealed class UpdatePreference {
        private readonly string directory, path;
        public UpdatePreference(string directory) {
            this.directory = directory;
            path = Path.Combine(directory, "update-checks.txt");
        }
        public bool Enabled {
            get {
                try { return !File.Exists(path) || File.ReadAllText(path).Trim() == "on"; }
                catch (IOException) { return false; }
                catch (UnauthorizedAccessException) { return false; }
            }
        }
        public void Set(bool enabled) {
            Directory.CreateDirectory(directory);
            File.WriteAllText(path, enabled ? "on" : "off");
        }
    }
}
