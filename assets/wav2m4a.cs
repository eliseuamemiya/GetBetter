// Convierte un WAV a M4A (AAC) usando el codificador de Windows (Media Foundation), sin instalar nada.
// Compilar: ver assets/convert-audio.ps1
using System;
using System.Threading;
using Windows.Foundation;
using Windows.Media.MediaProperties;
using Windows.Media.Transcoding;
using Windows.Storage;

class Wav2M4a
{
    static R W<R>(IAsyncOperation<R> op) { while (op.Status == AsyncStatus.Started) Thread.Sleep(10); if (op.Status != AsyncStatus.Completed) throw new Exception("WinRT " + op.Status + " " + op.ErrorCode); return op.GetResults(); }
    static void W<P>(IAsyncActionWithProgress<P> op) { while (op.Status == AsyncStatus.Started) Thread.Sleep(10); if (op.Status != AsyncStatus.Completed) throw new Exception("WinRT " + op.Status + " " + op.ErrorCode); }

    static int Main(string[] args)
    {
        try
        {
            string src = System.IO.Path.GetFullPath(args[0]), dst = System.IO.Path.GetFullPath(args[1]);
            var inFile = W(StorageFile.GetFileFromPathAsync(src));
            var folder = W(StorageFolder.GetFolderFromPathAsync(System.IO.Path.GetDirectoryName(dst)));
            var outFile = W(folder.CreateFileAsync(System.IO.Path.GetFileName(dst), CreationCollisionOption.ReplaceExisting));
            var profile = MediaEncodingProfile.CreateM4a(AudioEncodingQuality.High);   // AAC ~192 kbps estéreo
            var prep = W(new MediaTranscoder().PrepareFileTranscodeAsync(inFile, outFile, profile));
            if (!prep.CanTranscode) throw new Exception("No se puede convertir: " + prep.FailureReason);
            W(prep.TranscodeAsync());
            Console.WriteLine("ok " + new System.IO.FileInfo(dst).Length);
            return 0;
        }
        catch (Exception e) { Console.WriteLine("error " + e.Message); return 1; }
    }
}
