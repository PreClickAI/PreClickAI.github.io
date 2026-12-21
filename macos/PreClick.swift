import SwiftUI
import UniformTypeIdentifiers

struct ContentView: View {
    @State private var link = ""
    @State private var result = "Choose a file or enter a link to review."
    @State private var picking = false
    let active = Set(["app","pkg","dmg","command","sh","scpt","exe","js","jar","workflow","mobileconfig","docm","xlsm"])
    func checkLink() {
        guard let u = URLComponents(string: link.trimmingCharacters(in: .whitespacesAndNewlines)),
              let host = u.host, !host.isEmpty, ["http","https"].contains(u.scheme?.lowercased() ?? "") else {
            result = "Invalid or unsupported web address."; return
        }
        var flags: [String] = []
        if u.scheme?.lowercased() != "https" { flags.append("Unencrypted HTTP") }
        if u.user != nil || u.password != nil { flags.append("Embedded credentials") }
        if host.lowercased().contains("xn--") { flags.append("Internationalized hostname: verify spelling") }
        result = "Host: " + host + "\n" + (flags.isEmpty ? "No basic URL flags found." : flags.joined(separator: "\n")) + "\nLocal syntax check only; reputation and destination not verified."
    }
    func checkFile(_ url: URL) {
        let name = url.lastPathComponent
        let ext = url.pathExtension.lowercased()
        var flags: [String] = []
        if active.contains(ext) { flags.append("Active or installable file type: verify source.") }
        if name.unicodeScalars.contains(where: { [0x202D,0x202E,0x2066,0x2067,0x2068,0x2069].contains(Int($0.value)) }) { flags.append("Filename contains directional control characters.") }
        if active.contains(ext) && ["pdf","jpg","png","docx","txt","xlsx"].contains(url.deletingPathExtension().pathExtension.lowercased()) { flags.append("Potentially misleading double extension.") }
        result = name + "\n" + (flags.isEmpty ? "No basic filename flags found." : flags.joined(separator: "\n")) + "\nFilename check only; file contents were not scanned for malware."
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Text("PreClick AI").font(.largeTitle.bold())
            Text("Review before you open").foregroundStyle(.secondary)
            HStack {
                TextField("https://example.com", text: $link)
                Button("Check link", action: checkLink)
            }
            Button("Choose file") { picking = true }
            ScrollView { Text(result).frame(maxWidth: .infinity, alignment: .leading).textSelection(.enabled) }
            Text("Local preliminary checks only. Keep Gatekeeper and antivirus protections enabled.").font(.caption).foregroundStyle(.secondary)
        }.padding(28).frame(minWidth: 540, minHeight: 350)
        .fileImporter(isPresented: $picking, allowedContentTypes: [.item]) { selection in
            switch selection {
            case .success(let url): checkFile(url)
            case .failure: result = "Unable to select file."
            }
        }
    }
}
@main struct PreClickApp: App {
    var body: some Scene { WindowGroup { ContentView() } }
}
