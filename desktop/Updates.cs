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

[assembly: AssemblyTitle("VexScan")]
[assembly: AssemblyProduct("VexScan")]
[assembly: AssemblyVersion("1.4.4.0")]
[assembly: AssemblyFileVersion("1.4.4.0")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]

namespace PreClick {
    internal static class Updates {
        private const string Api = "https://api.github.com/repos/VexScan/vexscan.github.io/releases/latest";
        private const string ReleaseRoot = "https://github.com/VexScan/vexscan.github.io/releases/tag/windows-v";
        private static readonly Version Compiled = Assembly.GetExecutingAssembly().GetName().Version;
        internal static readonly Version Current = new Version(Compiled.Major, Compiled.Minor, Compiled.Build);

        // Parse only the fields we need. The response can never supply a URL or command to run.
        [DataContract]
        private class Release {
            [DataMember(Name="published_at")] public string Published { get; set; }
            [DataMember(Name="body")] public string Body { get; set; }
            [DataMember(Name="tag_name", IsRequired=true)] public string Tag { get; set; }
            [DataMember(Name="draft", IsRequired=true)] public bool Draft { get; set; }
            [DataMember(Name="prerelease", IsRequired=true)] public bool Preview { get; set; }
            [DataMember(Name="assets", IsRequired=true)] public Asset[] Assets { get; set; }
        }
        [DataContract]
        private class Asset {
            [DataMember(Name="name")] public string Name { get; set; }
            [DataMember(Name="state")] public string State { get; set; }
            [DataMember(Name="digest")] public string Digest { get; set; }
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
                !Array.Exists(release.Assets, a => a != null && (a.Name == "VexScan-Setup.exe" || a.Name == "PreClick-Setup.exe") && a.State == "uploaded"))
                throw new InvalidDataException("No stable Windows release found.");
            return version;
        }
        // Download only a stable release from our repository and verify GitHub's asset digest.
        internal static async Task<string> Download(Version version, CancellationToken cancel, IProgress<int> progress = null) {
            if (version <= Current) throw new InvalidDataException("Not a newer version.");
            using (var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false, AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate })) {
                client.Timeout = TimeSpan.FromMinutes(5);
                client.MaxResponseContentBufferSize = 4 * 1024 * 1024;
                client.DefaultRequestHeaders.UserAgent.ParseAdd("VexScan-Updater");
                byte[] data;
                using (var metadata = await client.GetAsync(Api, cancel).ConfigureAwait(false)) {
                    metadata.EnsureSuccessStatusCode();
                    data = await metadata.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
                }
                if (ReadVersion(data) != version) throw new InvalidDataException("Release changed. Check again.");
                Release release;
                using (var ms = new MemoryStream(data))
                    release = (Release)new DataContractJsonSerializer(typeof(Release)).ReadObject(ms);
                var asset = Array.Find(release.Assets, a => a != null && a.State == "uploaded" &&
                    (a.Name == "VexScan-Setup.exe" || a.Name == "PreClick-Setup.exe"));
                if (asset == null || asset.Digest == null || !Regex.IsMatch(asset.Digest, @"\Asha256:[a-fA-F0-9]{64}\z"))
                    throw new InvalidDataException("Release has no verified download digest.");
                var uri = new Uri("https://github.com/VexScan/vexscan.github.io/releases/download/windows-v" + version.ToString(3) + "/" + asset.Name);
                string folder = Path.Combine(Path.GetTempPath(), "VexScan-update-" + Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(folder);
                string path = Path.Combine(folder, asset.Name);
                try {
                    for (int i = 0; i < 5; i++) {
                        cancel.ThrowIfCancellationRequested();
                        using (var response = await client.GetAsync(uri, HttpCompletionOption.ResponseHeadersRead, cancel).ConfigureAwait(false)) {
                            int status = (int)response.StatusCode;
                            if (status >= 300 && status < 400) {
                                var location = response.Headers.Location;
                                if (location == null) throw new InvalidDataException("Missing redirect.");
                                uri = new Uri(uri, location);
                                if (uri.Scheme != "https" || !uri.IsDefaultPort || !String.IsNullOrEmpty(uri.UserInfo) || (uri.Host != "github.com" && uri.Host != "release-assets.githubusercontent.com" && uri.Host != "objects.githubusercontent.com"))
                                    throw new InvalidDataException("Untrusted download host.");
                                continue;
                            }
                            response.EnsureSuccessStatusCode();
                            using (var input = await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
                            using (var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                            using (var sha = System.Security.Cryptography.SHA256.Create()) {
                                byte[] buffer = new byte[65536];
                                long total = 0;
                                long expected = response.Content.Headers.ContentLength ?? 0;
                                int lastPercent = -1;
                                int count;
                                while ((count = await input.ReadAsync(buffer, 0, buffer.Length, cancel).ConfigureAwait(false)) != 0) {
                                    total += count;
                                    if (total > 200L * 1024 * 1024) throw new InvalidDataException("Installer too large.");
                                    int percent = expected > 0 ? (int)Math.Min(99, total * 100 / expected) : -1;
                                    if (progress != null && percent != lastPercent) { progress.Report(percent); lastPercent = percent; }
                                    sha.TransformBlock(buffer, 0, count, buffer, 0);
                                    await output.WriteAsync(buffer, 0, count, cancel).ConfigureAwait(false);
                                }
                                sha.TransformFinalBlock(new byte[0], 0, 0);
                                string digest = "sha256:" + BitConverter.ToString(sha.Hash).Replace("-", "").ToLowerInvariant();
                                if (!String.Equals(digest, asset.Digest, StringComparison.OrdinalIgnoreCase))
                                    throw new InvalidDataException("Installer checksum mismatch.");
                            }
                            if (progress != null) progress.Report(100);
                            return path;
                        }
                    }
                    throw new InvalidDataException("Too many redirects.");
                } catch {
                    try { Directory.Delete(folder, true); } catch { }
                    throw;
                }
            }
        }
        internal static string ReviewPage(Version version) {
            return ReleaseRoot + version.ToString(3);
        }
        internal static async Task<string> History(CancellationToken cancel) {
            using (var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false, AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate })) {
                client.Timeout = TimeSpan.FromSeconds(15);
                client.MaxResponseContentBufferSize = 4 * 1024 * 1024;
                client.DefaultRequestHeaders.UserAgent.ParseAdd("VexScan-Updates");
                client.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
                using (var response = await client.GetAsync("https://api.github.com/repos/VexScan/vexscan.github.io/releases?per_page=20", cancel).ConfigureAwait(false)) {
                    response.EnsureSuccessStatusCode();
                    var bytes = await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
                    Release[] releases;
                    using (var stream = new MemoryStream(bytes))
                        releases = (Release[])new DataContractJsonSerializer(typeof(Release[])).ReadObject(stream);
                    var result = new System.Text.StringBuilder();
                    foreach (var release in releases ?? new Release[0]) {
                        Version version;
                        if (release == null || release.Draft || release.Preview || release.Tag == null ||
                            !release.Tag.StartsWith("windows-v", StringComparison.Ordinal) ||
                            !Version.TryParse(release.Tag.Substring(9), out version) || version.Build < 0 ||
                            release.Tag != "windows-v" + version.ToString(3) || release.Assets == null ||
                            !Array.Exists(release.Assets, a => a != null && a.State == "uploaded" && (a.Name == "VexScan-Setup.exe" || a.Name == "PreClick-Setup.exe"))) continue;
                        DateTimeOffset date;
                        result.AppendLine("VexScan v" + version + (DateTimeOffset.TryParse(release.Published, out date) ? "  |  " + date.ToString("yyyy-MM-dd") : ""));
                        string notes = release.Body ?? "No release notes provided.";
                        result.AppendLine(notes.Substring(0, Math.Min(notes.Length, 8000))).AppendLine();
                    }
                    return result.Length == 0 ? "No Windows release history found." : result.ToString();
                }
            }
        }
        internal static string LatestNotes { get; private set; }
        internal static async Task<Version> Latest(CancellationToken cancel) {
            for (int attempt = 0; ; attempt++) {
                try { return await LatestOnce(cancel).ConfigureAwait(false); }
                catch (HttpRequestException) { if (attempt >= 1) throw; }
                catch (TaskCanceledException) { if (attempt >= 1 || cancel.IsCancellationRequested) throw; }
                await Task.Delay(1000, cancel).ConfigureAwait(false);
            }
        }
        private static async Task<Version> LatestOnce(CancellationToken cancel) {
            // Rely on Windows trust and certificate validation. Never follow a redirect to a different endpoint.
            using (var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false, AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate })) {
                client.Timeout = TimeSpan.FromSeconds(12);
                client.MaxResponseContentBufferSize = 4 * 1024 * 1024;
                client.DefaultRequestHeaders.UserAgent.ParseAdd("VexScan-UpdateCheck");
                client.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
                using (var response = await client.GetAsync(Api, cancel).ConfigureAwait(false)) {
                    if (response.StatusCode != HttpStatusCode.OK) throw new HttpRequestException("GitHub returned HTTP " + (int)response.StatusCode + ".");
                    var bytes = await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
                    var version = ReadVersion(bytes);
                    using (var stream = new MemoryStream(bytes)) {
                        var release = (Release)new DataContractJsonSerializer(typeof(Release)).ReadObject(stream);
                        LatestNotes = String.IsNullOrWhiteSpace(release.Body) ? "No release notes were provided." : release.Body.Substring(0, Math.Min(release.Body.Length, 16000));
                    }
                    return version;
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
