// GetBetterHelper.exe — ayudante sin ventana de la versión Electron de GetBetter.
// Electron (GetBetter.exe) lo arranca y lo cierra. Hace lo que Electron no puede hacer solo en Windows:
//   - servidor web mínimo SOLO en 127.0.0.1 que sirve el juego, los ajustes guardados en disco
//     (%LOCALAPPDATA%\GetBetter\ajustes.json) y el API del mini-reproductor de Spotify
//   - Spotify vía los controles multimedia de Windows y el volumen por aplicación (Core Audio)
// No simula teclas ni ratón, no inyecta nada y no lee la memoria de ningún juego.
// Uso: GetBetterHelper.exe --app <carpeta del juego> --data <carpeta de datos> --parent <pid de Electron>
// Escribe "PORT <n>" en la salida estándar cuando está listo. Se cierra solo si Electron desaparece.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;

static class Launcher
{
    const int BasePort = 47811;
    static string appDir;
    static string settingsFile;
    static readonly object settingsLock = new object();
    static int port;

    static int Main(string[] args)
    {
        string data = null; int parent = 0;
        for (int i = 0; i + 1 < args.Length; i++)
        {
            if (args[i] == "--app") appDir = Path.GetFullPath(args[++i]);
            else if (args[i] == "--data") data = args[++i];
            else if (args[i] == "--parent") int.TryParse(args[++i], out parent);
        }
        if (appDir == null || data == null) { Console.Error.WriteLine("faltan --app y --data"); return 2; }
        Directory.CreateDirectory(data);
        settingsFile = Path.Combine(data, "ajustes.json");

        TcpListener listener = null;
        for (int p = BasePort; p < BasePort + 10 && listener == null; p++)
        {
            try { listener = new TcpListener(IPAddress.Loopback, p); listener.Start(); NoInherit(listener.Server); port = p; }
            catch (SocketException) { listener = null; }
        }
        if (listener == null) { Console.Error.WriteLine("sin puerto libre"); return 1; }
        Console.Out.WriteLine("PORT " + port); Console.Out.Flush();

        // si Electron se cierra (o se cuelga y lo matan), el ayudante se va con él
        if (parent > 0)
            new Thread(() =>
            {
                try { using (var pp = Process.GetProcessById(parent)) pp.WaitForExit(); } catch { }
                Environment.Exit(0);
            }) { IsBackground = true }.Start();
        AcceptLoop(listener);
        return 0;
    }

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
        { ".txt", "text/plain; charset=utf-8" }, { ".glb", "model/gltf-binary" }, { ".ico", "image/x-icon" },
        { ".woff2", "font/woff2" }, { ".ttf", "font/ttf" }, { ".m4a", "audio/mp4" }, { ".wav", "audio/wav" } };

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
