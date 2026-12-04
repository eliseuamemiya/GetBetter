// GetBetter.exe — lanzador de un solo archivo.
// Lleva el juego (HTML + JS) incrustado como recurso "app.zip". Al abrirlo:
//   1. lo extrae (solo la primera vez, o si cambia la versión) en %LOCALAPPDATA%\GetBetter\app-<hash>
//   2. levanta un servidor web mínimo SOLO en 127.0.0.1 (no accesible desde fuera del PC) que sirve
//      el juego y un pequeño API para el mini-reproductor de Spotify
//   3. abre Microsoft Edge (o Chrome) en modo aplicación apuntando a ese servidor
//   4. cuando cierras la ventana, el servidor se apaga y el .exe termina.
//
// El mini-reproductor usa los controles multimedia de Windows (los mismos del panel de volumen de
// Windows): lee la canción que suena en la app de Spotify y le pide reproducir/pausar/siguiente/anterior.
// No simula teclas ni ratón, no inyecta nada y no lee la memoria de ningún juego.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Management;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;

static class Launcher
{
    const int BasePort = 47811;
    static string appDir;
    static string settingsFile;   // %LOCALAPPDATA%\GetBetter\ajustes.json: sensibilidad, DPI, récords...
    static readonly object settingsLock = new object();
    static int port;

    [STAThread]
    static int Main()
    {
        try
        {
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string root = Path.Combine(localApp, "GetBetter");
            // Antes se llamaba "AimTrainer": se renombra la carpeta para conservar ajustes y récords
            string old = Path.Combine(localApp, "AimTrainer");
            if (!Directory.Exists(root) && Directory.Exists(old)) { try { Directory.Move(old, root); } catch { } }
            appDir = ExtractApp(root);
            settingsFile = Path.Combine(root, "ajustes.json");

            // ¿Ya está abierto? Se trae la ventana existente al frente y no se abre otra.
            for (int p = BasePort; p < BasePort + 5; p++)
                if (Ping(p)) { BringExistingToFront(); return 0; }

            // Motor: WebView2 (el de Edge, incluido en Windows) dentro de una ventana propia.
            // Si en algún PC no estuviera, se usa Edge/Chrome en modo aplicación como antes.
            bool useWebView = false;
            try { PrepareWebView2(root); useWebView = WebViewHost.RuntimeVersion(wv2Dir) != null; } catch { useWebView = false; }
            string browser = useWebView ? null : FindBrowser();
            if (!useWebView && browser == null)
            {
                MessageBox.Show("No se encontró WebView2, Microsoft Edge ni Google Chrome.\nInstala Microsoft Edge para usar GetBetter.",
                    "GetBetter", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
            string profile = Path.Combine(root, "perfil");

            TcpListener listener = null;
            for (int p = BasePort; p < BasePort + 5 && listener == null; p++)
            {
                try { listener = new TcpListener(IPAddress.Loopback, p); listener.Start(); NoInherit(listener.Server); port = p; }
                catch (SocketException) { listener = null; }
            }
            if (listener == null) throw new Exception("No hay ningún puerto libre entre " + BasePort + " y " + (BasePort + 4) + ".");
            new Thread(() => AcceptLoop(listener)) { IsBackground = true }.Start();

            if (useWebView)
            {
                // ventana propia: el programa termina cuando la cierras
                Application.EnableVisualStyles();
                Application.Run(WebViewHost.Create("http://127.0.0.1:" + port + "/index.html", Path.Combine(root, "ventana"), wv2Dir));
                listener.Stop();
                return 0;
            }

            Process proc = OpenWindow(browser, profile, port);
            // Pone el logo de GetBetter en la ventana y en la barra de tareas (Edge pondría el suyo)
            new Thread(WindowIcon.Loop) { IsBackground = true }.Start();
            // Mantener el servidor mientras quede alguna ventana del trainer abierta
            try { if (proc != null) proc.WaitForExit(); } catch { }
            while (TrainerBrowserRunning(profile)) Thread.Sleep(4000);
            listener.Stop();
            return 0;
        }
        catch (Exception ex)
        {
            MessageBox.Show("No se pudo abrir GetBetter:\n\n" + ex.Message, "GetBetter", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    // ------------------------------------------------------------------ WebView2
    static string wv2Dir;
    // Las DLL de WebView2 (firmadas por Microsoft) van dentro del .exe; se extraen y se cargan desde ahí
    static void PrepareWebView2(string root)
    {
        wv2Dir = Path.Combine(root, "wv2sdk");
        Directory.CreateDirectory(wv2Dir);
        foreach (string name in new[] { "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll" })
        {
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("wv2." + name))
            using (MemoryStream ms = new MemoryStream())
            {
                s.CopyTo(ms); byte[] b = ms.ToArray(); string p = Path.Combine(wv2Dir, name);
                try { if (!File.Exists(p) || new FileInfo(p).Length != b.Length) File.WriteAllBytes(p, b); } catch { /* en uso por otra copia: ya está */ }
            }
        }
        AppDomain.CurrentDomain.AssemblyResolve += (sender, e) =>
        {
            string p = Path.Combine(wv2Dir, new AssemblyName(e.Name).Name + ".dll");
            return File.Exists(p) ? Assembly.LoadFrom(p) : null;
        };
    }

    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    static void BringExistingToFront()
    {
        int me = Process.GetCurrentProcess().Id;
        foreach (Process p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName))
            if (p.Id != me && p.MainWindowHandle != IntPtr.Zero) { ShowWindow(p.MainWindowHandle, 9 /*SW_RESTORE*/); SetForegroundWindow(p.MainWindowHandle); return; }
    }

    // ------------------------------------------------------------------ extracción
    static string ExtractApp(string root)
    {
        byte[] zip;
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("app.zip"))
        using (MemoryStream ms = new MemoryStream()) { s.CopyTo(ms); zip = ms.ToArray(); }
        string hash;
        using (SHA1 sha = SHA1.Create()) hash = BitConverter.ToString(sha.ComputeHash(zip)).Replace("-", "").Substring(0, 10).ToLowerInvariant();
        string dir = Path.Combine(root, "app-" + hash);
        if (File.Exists(Path.Combine(dir, "index.html"))) return dir;

        string tmp = dir + ".tmp";
        if (Directory.Exists(tmp)) Directory.Delete(tmp, true);
        Directory.CreateDirectory(tmp);
        using (ZipArchive za = new ZipArchive(new MemoryStream(zip), ZipArchiveMode.Read))
            foreach (ZipArchiveEntry e in za.Entries)
            {
                string dest = Path.GetFullPath(Path.Combine(tmp, e.FullName));
                if (!dest.StartsWith(Path.GetFullPath(tmp), StringComparison.OrdinalIgnoreCase)) continue;
                if (string.IsNullOrEmpty(e.Name)) { Directory.CreateDirectory(dest); continue; }
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                e.ExtractToFile(dest, true);
            }
        if (Directory.Exists(dir)) Directory.Delete(dir, true);
        Directory.Move(tmp, dir);
        foreach (string d in Directory.GetDirectories(root, "app-*"))
            if (!d.Equals(dir, StringComparison.OrdinalIgnoreCase)) { try { Directory.Delete(d, true); } catch { } }
        return dir;
    }

    // ------------------------------------------------------------------ navegador
    static Process OpenWindow(string browser, string profile, int p)
    {
        string url = "http://127.0.0.1:" + p + "/index.html";
        string args = string.Join(" ", new[] {
            "--app=\"" + url + "\"",
            "--user-data-dir=\"" + profile + "\"",
            "--no-first-run", "--no-default-browser-check",
            "--disable-sync", "--disable-extensions", "--disable-component-update",
            "--disable-background-networking", "--no-pings", "--renderer-process-limit=1",
            "--disable-features=msEdgeSidebarV2,msHubApps,EdgeCollections,msEdgeShopping,msShoppingTrigger," +
                "msImplicitSignin,Translate,OptimizationHints,MediaRouter,msEntityExtraction," +
                "SpareRendererForSitePerProcess,msEdgeEnhanceImages,HardwareMediaKeyHandling",
            "--window-size=1600,900",
            "--autoplay-policy=no-user-gesture-required",   // la música de inicio suena sin tener que hacer clic
            "--start-fullscreen"     // abre directamente a pantalla completa (F11 para salir/volver)
        });
        return Process.Start(new ProcessStartInfo(browser, args) { UseShellExecute = false });
    }

    static bool TrainerBrowserRunning(string profile)
    {
        try
        {
            using (var q = new ManagementObjectSearcher("SELECT CommandLine FROM Win32_Process WHERE Name='msedge.exe' OR Name='chrome.exe'"))
                foreach (ManagementObject o in q.Get())
                {
                    string cl = o["CommandLine"] as string;
                    if (cl != null && cl.IndexOf(profile, StringComparison.OrdinalIgnoreCase) >= 0) return true;
                }
        }
        catch { }
        return false;
    }

    static string FindBrowser()
    {
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] candidates = {
            FromAppPaths("msedge.exe"),
            Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
            FromAppPaths("chrome.exe"),
            Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(local, @"Google\Chrome\Application\chrome.exe"),
        };
        foreach (string c in candidates) if (!string.IsNullOrEmpty(c) && File.Exists(c)) return c;
        return null;
    }

    static string FromAppPaths(string exe)
    {
        foreach (RegistryKey hive in new[] { Registry.LocalMachine, Registry.CurrentUser })
            using (RegistryKey k = hive.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exe))
            {
                object v = k == null ? null : k.GetValue(null);
                if (v != null) return v.ToString().Trim('"');
            }
        return null;
    }

    static bool Ping(int p)
    {
        try
        {
            using (var c = new TcpClient())
            {
                if (!c.ConnectAsync(IPAddress.Loopback, p).Wait(300)) return false;
                var s = c.GetStream(); s.ReadTimeout = 500;
                byte[] req = Encoding.ASCII.GetBytes("GET /api/ping HTTP/1.1\r\nHost: 127.0.0.1:" + p + "\r\nConnection: close\r\n\r\n");
                s.Write(req, 0, req.Length);
                string resp = new StreamReader(s).ReadToEnd();
                return resp.Contains("aimtrainer");
            }
        }
        catch { return false; }
    }

    // En .NET Framework los sockets se crean "heredables": los procesos del motor (WebView2/Edge) que lanza
    // este programa recibirían una copia y, si GetBetter se cierra a la fuerza, dejarían el puerto ocupado.
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool SetHandleInformation(IntPtr h, int mask, int flags);
    static void NoInherit(Socket s) { try { SetHandleInformation(s.Handle, 1 /*HANDLE_FLAG_INHERIT*/, 0); } catch { } }

    // ------------------------------------------------------------------ servidor HTTP mínimo (solo 127.0.0.1)
    static void AcceptLoop(TcpListener l)
    {
        while (true)
        {
            TcpClient c;
            try { c = l.AcceptTcpClient(); NoInherit(c.Client); } catch { return; }
            ThreadPool.QueueUserWorkItem(_ => { try { Handle(c); } catch { } finally { c.Close(); } });
        }
    }

    static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css" },
        { ".json", "application/json" }, { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".svg", "image/svg+xml" },
        { ".txt", "text/plain; charset=utf-8" }, { ".glb", "model/gltf-binary" }, { ".ico", "image/x-icon" } };

    static void Handle(TcpClient c)
    {
        c.ReceiveTimeout = 5000;
        NetworkStream ns = c.GetStream();
        var reader = new StreamReader(ns, Encoding.ASCII);
        string line = reader.ReadLine();
        if (string.IsNullOrEmpty(line)) return;
        string[] parts = line.Split(' ');
        if (parts.Length < 2) return;
        string method = parts[0], target = parts[1];
        var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        string h;
        while (!string.IsNullOrEmpty(h = reader.ReadLine()))
        {
            int i = h.IndexOf(':');
            if (i > 0) headers[h.Substring(0, i).Trim()] = h.Substring(i + 1).Trim();
        }
        // Defensa: solo peticiones dirigidas a este servidor local (evita "DNS rebinding")
        string host; headers.TryGetValue("Host", out host);
        if (host != "127.0.0.1:" + port && host != "localhost:" + port) { Send(ns, 403, "text/plain", Encoding.ASCII.GetBytes("forbidden")); return; }

        string path = Uri.UnescapeDataString(target.Split('?')[0]);

        // Ajustes guardados en disco: se cargan como script antes que el juego
        if (path == "/settings.js")
        {
            string json = null;
            lock (settingsLock) { try { if (File.Exists(settingsFile)) json = File.ReadAllText(settingsFile, Encoding.UTF8).Trim(); } catch { } }
            if (string.IsNullOrEmpty(json) || json[0] != '{') json = "null";
            Send(ns, 200, "text/javascript; charset=utf-8", Encoding.UTF8.GetBytes("window.__SAVED = " + json + ";"));
            return;
        }
        if (path.StartsWith("/api/"))
        {
            // Las órdenes exigen una cabecera propia: una web externa no puede mandarla sin permiso CORS
            if (method == "POST" && !headers.ContainsKey("X-Trainer")) { Send(ns, 403, "text/plain", Encoding.ASCII.GetBytes("forbidden")); return; }
            if (method == "POST" && path == "/api/settings")
            {
                string cl; int len;
                if (!headers.TryGetValue("Content-Length", out cl) || !int.TryParse(cl, out len) || len <= 0 || len > 4 * 1024 * 1024)
                { Send(ns, 400, "text/plain", new byte[0]); return; }
                // el cliente manda JSON con todo lo no-ASCII escapado (\uXXXX): 1 byte = 1 carácter
                char[] buf = new char[len]; int got = 0;
                while (got < len) { int n = reader.Read(buf, got, len - got); if (n <= 0) break; got += n; }
                string body = new string(buf, 0, got).Trim();
                if (got != len || body.Length == 0 || body[0] != '{' || body[body.Length - 1] != '}') { Send(ns, 400, "text/plain", new byte[0]); return; }
                lock (settingsLock)
                {
                    string tmp = settingsFile + ".tmp";
                    File.WriteAllText(tmp, body, new UTF8Encoding(false));
                    if (File.Exists(settingsFile)) File.Replace(tmp, settingsFile, null); else File.Move(tmp, settingsFile);
                }
                Send(ns, 200, "application/json", Encoding.ASCII.GetBytes("{\"ok\":true}"));
                return;
            }
            Api(ns, method, path, target);
            return;
        }
        if (method != "GET") { Send(ns, 405, "text/plain", new byte[0]); return; }
        if (path == "/") path = "/index.html";
        string file = Path.GetFullPath(Path.Combine(appDir, path.TrimStart('/').Replace('/', '\\')));
        if (!file.StartsWith(Path.GetFullPath(appDir), StringComparison.OrdinalIgnoreCase) || !File.Exists(file))
        { Send(ns, 404, "text/plain", Encoding.ASCII.GetBytes("not found")); return; }
        string ct; if (!Mime.TryGetValue(Path.GetExtension(file), out ct)) ct = "application/octet-stream";
        Send(ns, 200, ct, File.ReadAllBytes(file));
    }

    static void Send(NetworkStream ns, int code, string type, byte[] body)
    {
        string head = "HTTP/1.1 " + code + " " + (code == 200 ? "OK" : "Error") + "\r\n" +
            "Content-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\n" +
            "Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
        byte[] hb = Encoding.ASCII.GetBytes(head);
        ns.Write(hb, 0, hb.Length); ns.Write(body, 0, body.Length);
    }

    // ------------------------------------------------------------------ Spotify vía controles multimedia de Windows
    static readonly object smtcLock = new object();
    static GlobalSystemMediaTransportControlsSessionManager manager;
    static string coverKey; static byte[] coverBytes; static string coverType = "image/jpeg";

    static R Wait<R>(IAsyncOperation<R> op)
    {
        var sw = Stopwatch.StartNew();
        while (op.Status == AsyncStatus.Started) { if (sw.ElapsedMilliseconds > 3000) throw new TimeoutException(); Thread.Sleep(3); }
        if (op.Status != AsyncStatus.Completed) throw new Exception("WinRT: " + op.Status);
        return op.GetResults();
    }

    static GlobalSystemMediaTransportControlsSession SpotifySession()
    {
        if (manager == null) manager = Wait(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());
        foreach (var s in manager.GetSessions())
            if ((s.SourceAppUserModelId ?? "").IndexOf("spotify", StringComparison.OrdinalIgnoreCase) >= 0) return s;
        return null;
    }

    static bool SpotifyRunning()
    {
        return Process.GetProcessesByName("Spotify").Length > 0;
    }

    static string J(string s)
    {
        if (s == null) return "\"\"";
        var sb = new StringBuilder("\"");
        foreach (char ch in s)
        {
            if (ch == '"' || ch == '\\') sb.Append('\\').Append(ch);
            else if (ch < 0x20) sb.AppendFormat("\\u{0:x4}", (int)ch);
            else sb.Append(ch);
        }
        return sb.Append('"').ToString();
    }

    static void Api(NetworkStream ns, string method, string path, string target)
    {
        if (path == "/api/ping") { Send(ns, 200, "text/plain", Encoding.ASCII.GetBytes("aimtrainer")); return; }

        lock (smtcLock)
        {
            try
            {
                if (path == "/api/spotify/state")
                {
                    var s = SpotifySession();
                    if (s == null)
                    {
                        Send(ns, 200, "application/json", Encoding.UTF8.GetBytes("{\"session\":false,\"running\":" + (SpotifyRunning() ? "true" : "false") + "}"));
                        return;
                    }
                    var p = Wait(s.TryGetMediaPropertiesAsync());
                    var info = s.GetPlaybackInfo();
                    string key = (p.Artist ?? "") + "|" + (p.Title ?? "");
                    if (key != coverKey)
                    {
                        coverKey = key; coverBytes = null;
                        if (p.Thumbnail != null)
                        {
                            try
                            {
                                var st = Wait(p.Thumbnail.OpenReadAsync());
                                coverType = string.IsNullOrEmpty(st.ContentType) ? "image/jpeg" : st.ContentType;
                                var r = new DataReader(st.GetInputStreamAt(0));
                                uint n = Wait(r.LoadAsync((uint)Math.Min(st.Size, 4 * 1024 * 1024)));
                                coverBytes = new byte[n]; r.ReadBytes(coverBytes);
                            }
                            catch { coverBytes = null; }
                        }
                    }
                    var ctl = info.Controls;
                    float vol; bool muted;
                    bool hasVol = SpotifyAudio.TryGet(out vol, out muted);
                    string json = "{\"session\":true,\"running\":true" +
                        ",\"volume\":" + (hasVol ? vol.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture) : "null") +
                        ",\"muted\":" + (hasVol && muted ? "true" : "false") +
                        ",\"status\":" + J(info.PlaybackStatus.ToString().ToLowerInvariant()) +
                        ",\"title\":" + J(p.Title) + ",\"artist\":" + J(p.Artist) + ",\"album\":" + J(p.AlbumTitle) +
                        ",\"cover\":" + (coverBytes != null ? J(((uint)key.GetHashCode()).ToString("x")) : "null") +
                        ",\"canNext\":" + (ctl.IsNextEnabled ? "true" : "false") +
                        ",\"canPrev\":" + (ctl.IsPreviousEnabled ? "true" : "false") + "}";
                    Send(ns, 200, "application/json", Encoding.UTF8.GetBytes(json));
                    return;
                }
                if (path == "/api/spotify/cover")
                {
                    if (coverBytes == null) { Send(ns, 404, "text/plain", new byte[0]); return; }
                    Send(ns, 200, coverType, coverBytes);
                    return;
                }
                if (method == "POST" && path == "/api/spotify/open")
                {
                    Process.Start(new ProcessStartInfo("spotify:") { UseShellExecute = true });
                    Send(ns, 200, "application/json", Encoding.ASCII.GetBytes("{\"ok\":true}"));
                    return;
                }
                if (method == "POST" && path == "/api/spotify/volume")
                {
                    // /api/spotify/volume?v=0.5   o   ?mute=1 / ?mute=0
                    string q = target.Contains("?") ? target.Substring(target.IndexOf('?') + 1) : "";
                    bool ok = false;
                    foreach (string kv in q.Split('&'))
                    {
                        string[] p2 = kv.Split('=');
                        if (p2.Length != 2) continue;
                        float f;
                        if (p2[0] == "v" && float.TryParse(p2[1], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out f))
                            ok = SpotifyAudio.SetVolume(Math.Max(0f, Math.Min(1f, f)));
                        else if (p2[0] == "mute") ok = SpotifyAudio.SetMute(p2[1] == "1");
                    }
                    Send(ns, 200, "application/json", Encoding.ASCII.GetBytes("{\"ok\":" + (ok ? "true" : "false") + "}"));
                    return;
                }
                if (method == "POST" && (path == "/api/spotify/toggle" || path == "/api/spotify/next" || path == "/api/spotify/prev"))
                {
                    var s = SpotifySession();
                    bool ok = false;
                    if (s != null)
                    {
                        if (path.EndsWith("toggle")) ok = Wait(s.TryTogglePlayPauseAsync());
                        else if (path.EndsWith("next")) ok = Wait(s.TrySkipNextAsync());
                        else ok = Wait(s.TrySkipPreviousAsync());
                    }
                    Send(ns, 200, "application/json", Encoding.ASCII.GetBytes("{\"ok\":" + (ok ? "true" : "false") + "}"));
                    return;
                }
            }
            catch (Exception ex)
            {
                manager = null;   // por si Windows reinició el servicio multimedia
                Send(ns, 500, "application/json", Encoding.UTF8.GetBytes("{\"error\":" + J(ex.Message) + "}"));
                return;
            }
        }
        Send(ns, 404, "text/plain", new byte[0]);
    }
}

// ---------------------------------------------------------------------------------------------
// Ventana propia de GetBetter con WebView2 (el motor de Edge que trae Windows).
// Va en una clase aparte para que las DLL de WebView2 solo se carguen si se usan.
// ---------------------------------------------------------------------------------------------
static class WebViewHost
{
    public static string RuntimeVersion(string loaderDir)
    {
        Microsoft.Web.WebView2.Core.CoreWebView2Environment.SetLoaderDllFolderPath(loaderDir);
        return Microsoft.Web.WebView2.Core.CoreWebView2Environment.GetAvailableBrowserVersionString();
    }
    public static Form Create(string url, string userData, string loaderDir) { return new GameWindow(url, userData); }
}

class GameWindow : Form
{
    readonly Microsoft.Web.WebView2.WinForms.WebView2 web;
    bool fullscreen;

    public GameWindow(string url, string userData)
    {
        Text = "GetBetter";
        Icon = WindowIcon.AppIcon();
        BackColor = System.Drawing.Color.FromArgb(20, 22, 26);
        ClientSize = new System.Drawing.Size(1600, 900);
        StartPosition = FormStartPosition.CenterScreen;

        web = new Microsoft.Web.WebView2.WinForms.WebView2();
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        web.CreationProperties = new Microsoft.Web.WebView2.WinForms.CoreWebView2CreationProperties
        {
            UserDataFolder = userData,
            // que el navegador no capture las teclas multimedia (las usa Spotify)
            AdditionalBrowserArguments = "--disable-features=HardwareMediaKeyHandling --autoplay-policy=no-user-gesture-required"
        };
        Controls.Add(web);

        SetFullscreen(true);   // se abre a pantalla completa (F11 para salir/volver)
        Load += async (s, e) =>
        {
            try
            {
                await web.EnsureCoreWebView2Async(null);
                var c = web.CoreWebView2; var st = c.Settings;
                st.AreDefaultContextMenusEnabled = false;   // sin menú de clic derecho
                st.AreDevToolsEnabled = false;
                st.IsStatusBarEnabled = false;
                st.IsZoomControlEnabled = false;
                st.IsPinchZoomEnabled = false;
                st.AreBrowserAcceleratorKeysEnabled = false; // sin F5, Ctrl+F, Ctrl+P... de navegador
                st.IsGeneralAutofillEnabled = false;
                st.IsPasswordAutosaveEnabled = false;
                c.NewWindowRequested += (o, a) => { a.Handled = true; };        // nada de ventanas emergentes
                c.DocumentTitleChanged += (o, a) => { Text = c.DocumentTitle; };
                // la página pide pantalla completa (botón o F11 desde host.js)
                c.WebMessageReceived += (o, a) =>
                {
                    string msg = a.TryGetWebMessageAsString();
                    if (msg == "toggle-fullscreen") SetFullscreen(!fullscreen);
                    else if (msg == "close") BeginInvoke((Action)Close);   // botón "Salir"
                };
                c.ContainsFullScreenElementChanged += (o, a) => SetFullscreen(c.ContainsFullScreenElement || fullscreen);
                c.Navigate(url);
            }
            catch (Exception ex)
            {
                MessageBox.Show("No se pudo iniciar el motor WebView2:\n\n" + ex.Message, "GetBetter", MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        };
    }

    void SetFullscreen(bool on)
    {
        fullscreen = on;
        if (on)
        {
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Normal;   // (hace falta para que el cambio a maximizado ocupe la barra de tareas)
            WindowState = FormWindowState.Maximized;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            WindowState = FormWindowState.Normal;
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Icono de la ventana: Edge en modo app usa su propio icono y se agrupa con Edge en la barra de tareas.
// Aquí se busca la ventana de GetBetter (por su título), se le pone el logo (WM_SETICON) y se le da
// un AppUserModelID propio para que en la barra de tareas salga como "GetBetter" con su icono.
// Solo cambia el aspecto de esa ventana; no toca nada más del sistema.
// ---------------------------------------------------------------------------------------------
static class WindowIcon
{
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr lp);
    delegate bool EnumProc(IntPtr hwnd, IntPtr lp);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
    [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr hwnd, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IPropertyStore store);

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore
    {
        int GetCount(out uint c);
        int GetAt(uint i, out PropertyKey k);
        int GetValue(ref PropertyKey k, out PropVariant v);
        int SetValue(ref PropertyKey k, ref PropVariant v);
        int Commit();
    }
    [StructLayout(LayoutKind.Sequential, Pack = 4)] struct PropertyKey { public Guid fmtid; public uint pid; }
    [StructLayout(LayoutKind.Explicit)] struct PropVariant { [FieldOffset(0)] public ushort vt; [FieldOffset(8)] public IntPtr p; }

    const int WM_SETICON = 0x80, WM_GETICON = 0x7F;
    static readonly Guid AppModelKeys = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
    static IntPtr small, big;
    // hay que guardar los objetos Icon: si el recolector de basura los libera, destruye el HICON
    // y la ventana se queda sin icono (error 1402 "handle no válido")
    static System.Drawing.Icon smallIcon, bigIcon;
    static readonly System.Collections.Generic.HashSet<IntPtr> tagged = new System.Collections.Generic.HashSet<IntPtr>();

    // icono completo (todos los tamaños) para la ventana propia
    public static System.Drawing.Icon AppIcon()
    {
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("icon.ico"))
        {
            byte[] b = new byte[s.Length]; s.Read(b, 0, b.Length);
            return new System.Drawing.Icon(new MemoryStream(b));
        }
    }

    static void LoadIcons()
    {
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("icon.ico"))
        {
            byte[] b = new byte[s.Length]; s.Read(b, 0, b.Length);
            smallIcon = new System.Drawing.Icon(new MemoryStream(b), 16, 16); small = smallIcon.Handle;
            bigIcon = new System.Drawing.Icon(new MemoryStream(b), 48, 48); big = bigIcon.Handle;
        }
    }

    static void SetString(IPropertyStore st, uint pid, string value)
    {
        var k = new PropertyKey { fmtid = AppModelKeys, pid = pid };
        var v = new PropVariant { vt = 31 /*VT_LPWSTR*/, p = Marshal.StringToCoTaskMemUni(value) };
        st.SetValue(ref k, ref v);
        Marshal.FreeCoTaskMem(v.p);
    }

    static void Apply(IntPtr hwnd)
    {
        // Edge puede volver a poner su icono: se reaplica si ha cambiado
        if (SendMessage(hwnd, WM_GETICON, (IntPtr)1, IntPtr.Zero) != big)
        {
            SendMessage(hwnd, WM_SETICON, (IntPtr)0, small);
            SendMessage(hwnd, WM_SETICON, (IntPtr)1, big);
        }
        if (tagged.Contains(hwnd)) return;
        tagged.Add(hwnd);
        try
        {
            Guid iid = typeof(IPropertyStore).GUID; IPropertyStore st;
            if (SHGetPropertyStoreForWindow(hwnd, ref iid, out st) == 0)
            {
                string exe = Assembly.GetExecutingAssembly().Location;
                SetString(st, 5, "GetBetter.App");                       // PKEY_AppUserModel_ID: no se agrupa con Edge
                SetString(st, 2, "\"" + exe + "\"");                      // PKEY_AppUserModel_RelaunchCommand
                SetString(st, 3, exe + ",0");                              // PKEY_AppUserModel_RelaunchIconResource
                SetString(st, 4, "GetBetter");                             // PKEY_AppUserModel_RelaunchDisplayNameResource
                st.Commit(); Marshal.ReleaseComObject(st);
            }
        }
        catch { }
    }

    public static void Loop()
    {
        try { LoadIcons(); } catch { return; }
        for (int i = 0; ; i++)
        {
            try
            {
                EnumWindows((h, l) =>
                {
                    if (!IsWindowVisible(h)) return true;
                    var cls = new StringBuilder(64); GetClassName(h, cls, 64);
                    if (!cls.ToString().StartsWith("Chrome_WidgetWin")) return true;
                    var t = new StringBuilder(256); GetWindowText(h, t, 256);
                    if (t.ToString().StartsWith("GetBetter")) Apply(h);   // títulos: "GetBetter" y "GetBetter · Peek Range"
                    return true;
                }, IntPtr.Zero);
            }
            catch { }
            Thread.Sleep(i < 40 ? 500 : 3000);   // rápido al abrir, luego de vez en cuando
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Volumen de Spotify = volumen por aplicación del Mezclador de volumen de Windows (Core Audio).
// Solo cambia el volumen de Spotify; Valorant y el resto del PC no se tocan.
// ---------------------------------------------------------------------------------------------
static class SpotifyAudio
{
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCom { }

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
        int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
    }
    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceCollection
    {
        int GetCount(out int count);
        int Item(int index, out IMMDevice device);
    }
    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    }
    [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionManager2
    {
        int GetAudioSessionControl(IntPtr guid, int flags, out IntPtr ctl);
        int GetSimpleAudioVolume(IntPtr guid, int flags, out IntPtr vol);
        int GetSessionEnumerator(out IAudioSessionEnumerator e);
    }
    [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionEnumerator
    {
        int GetCount(out int count);
        int GetSession(int index, out IAudioSessionControl2 session);
    }
    [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionControl2
    {
        // IAudioSessionControl
        int GetState(out int state);
        int GetDisplayName(out IntPtr name);
        int SetDisplayName(string name, ref Guid ctx);
        int GetIconPath(out IntPtr path);
        int SetIconPath(string path, ref Guid ctx);
        int GetGroupingParam(out Guid g);
        int SetGroupingParam(ref Guid g, ref Guid ctx);
        int RegisterAudioSessionNotification(IntPtr n);
        int UnregisterAudioSessionNotification(IntPtr n);
        // IAudioSessionControl2
        int GetSessionIdentifier(out IntPtr id);
        int GetSessionInstanceIdentifier(out IntPtr id);
        int GetProcessId(out uint pid);
        int IsSystemSoundsSession();
        int SetDuckingPreference(bool optOut);
    }
    [ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ISimpleAudioVolume
    {
        int SetMasterVolume(float level, ref Guid ctx);
        int GetMasterVolume(out float level);
        int SetMute(bool mute, ref Guid ctx);
        int GetMute(out bool mute);
    }

    static Guid ctxGuid = Guid.NewGuid();

    // Todas las sesiones de audio de Spotify en todos los dispositivos de salida activos
    static List<ISimpleAudioVolume> Sessions()
    {
        var result = new List<ISimpleAudioVolume>();
        var spotifyPids = new HashSet<uint>(Process.GetProcessesByName("Spotify").Select(p => (uint)p.Id));
        if (spotifyPids.Count == 0) return result;
        var en = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
        IMMDeviceCollection devs;
        if (en.EnumAudioEndpoints(0 /*render*/, 1 /*activos*/, out devs) != 0) return result;
        int n; devs.GetCount(out n);
        Guid iidMgr = typeof(IAudioSessionManager2).GUID;
        for (int i = 0; i < n; i++)
        {
            IMMDevice dev; if (devs.Item(i, out dev) != 0) continue;
            object o; if (dev.Activate(ref iidMgr, 23 /*CLSCTX_ALL*/, IntPtr.Zero, out o) != 0) continue;
            IAudioSessionEnumerator se; if (((IAudioSessionManager2)o).GetSessionEnumerator(out se) != 0) continue;
            int c; se.GetCount(out c);
            for (int k = 0; k < c; k++)
            {
                IAudioSessionControl2 s; if (se.GetSession(k, out s) != 0) continue;
                uint pid; s.GetProcessId(out pid);
                if (spotifyPids.Contains(pid)) result.Add((ISimpleAudioVolume)s);
            }
        }
        return result;
    }

    public static bool TryGet(out float volume, out bool muted)
    {
        volume = 0; muted = false;
        try
        {
            var ss = Sessions(); if (ss.Count == 0) return false;
            ss[0].GetMasterVolume(out volume); ss[0].GetMute(out muted);
            return true;
        }
        catch { return false; }
    }

    public static bool SetVolume(float v)
    {
        try { var ss = Sessions(); foreach (var s in ss) { s.SetMasterVolume(v, ref ctxGuid); if (v > 0) s.SetMute(false, ref ctxGuid); } return ss.Count > 0; }
        catch { return false; }
    }

    public static bool SetMute(bool m)
    {
        try { var ss = Sessions(); foreach (var s in ss) s.SetMute(m, ref ctxGuid); return ss.Count > 0; }
        catch { return false; }
    }
}
