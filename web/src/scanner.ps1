param([string]$Dir)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = $utf8
try { [Console]::InputEncoding = $utf8 } catch {}

function J([object]$s) {
  if ($null -eq $s) { return 'null' }
  $s = [string]$s
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append([char]34)
  foreach ($ch in $s.ToCharArray()) {
    $c = [int]$ch
    if ($c -eq 34) { [void]$sb.Append([char]92); [void]$sb.Append([char]34) }
    elseif ($c -eq 92) { [void]$sb.Append([char]92); [void]$sb.Append([char]92) }
    elseif ($c -lt 32) { [void]$sb.Append([char]92); [void]$sb.Append('u'); [void]$sb.Append($c.ToString('x4')) }
    else { [void]$sb.Append($ch) }
  }
  [void]$sb.Append([char]34)
  return $sb.ToString()
}
function Send([string]$s) { [Console]::Out.WriteLine('@@' + $s); [Console]::Out.Flush() }
function I([double]$v) { return [string][int][Math]::Round($v) }

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class FDW {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L; public int T; public int R; public int B; }
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref PT p);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("shcore.dll")] public static extern int SetProcessDpiAwareness(int v);
}
'@
try { [void][FDW]::SetProcessDpiAwareness(2) } catch { try { [void][FDW]::SetProcessDPIAware() } catch {} }
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
function GetB([string]$url, [string]$file, [string]$ua) {
  $wc = New-Object System.Net.WebClient
  $wc.Headers.Add('User-Agent', $ua)
  try { $wc.DownloadFile($url, $file) } finally { $wc.Dispose() }
  return '"ok":1,"n":' + (Get-Item -LiteralPath $file).Length
}

function Http($cmd) {
  $req = [System.Net.HttpWebRequest]::Create([string]$cmd.url)
  $req.Method = [string]$cmd.method
  $req.Timeout = 25000
  $req.UserAgent = 'PoE2FlipDesk/1.0'
  if ($null -ne $cmd.headers) {
    foreach ($p in $cmd.headers.PSObject.Properties) {
      if ($p.Name -eq 'Content-Type') { $req.ContentType = [string]$p.Value }
      elseif ($p.Name -eq 'Accept') { $req.Accept = [string]$p.Value }
      else { $req.Headers.Add([string]$p.Name, [string]$p.Value) }
    }
  }
  $b = [string]$cmd.body
  if ($b -ne '') {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($b)
    $req.ContentLength = $bytes.Length
    $rs = $req.GetRequestStream(); $rs.Write($bytes, 0, $bytes.Length); $rs.Close()
  }
  $resp = $null
  try { $resp = $req.GetResponse() } catch {
    $ex = $_.Exception
    while ($null -ne $ex -and -not ($ex -is [System.Net.WebException])) { $ex = $ex.InnerException }
    if ($null -ne $ex -and $null -ne $ex.Response) { $resp = $ex.Response } else { throw }
  }
  $code = 0; $txt = ''
  try {
    $code = [int]$resp.StatusCode
    $sr = New-Object System.IO.StreamReader($resp.GetResponseStream(), [System.Text.Encoding]::UTF8)
    $txt = $sr.ReadToEnd(); $sr.Close()
  } finally { $resp.Close() }
  [System.IO.File]::WriteAllText([string]$cmd.file, $txt, $utf8)
  return '"ok":1,"code":' + $code + ',"n":' + $txt.Length
}

function Get([string]$url, [string]$file, [string]$ua) {
  $wc = New-Object System.Net.WebClient
  $wc.Encoding = [System.Text.Encoding]::UTF8
  $wc.Headers.Add('User-Agent', $ua)
  $wc.Headers.Add('Accept', 'application/json')
  try { $txt = $wc.DownloadString($url) } finally { $wc.Dispose() }
  [System.IO.File]::WriteAllText($file, $txt, $utf8)
  return '"ok":1,"n":' + $txt.Length
}

$eng = $null
$lang = ''
$langs = @()
$ocrErr = ''
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  try { $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] } catch {}
  try { $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime] } catch {}
  try { $null = [Windows.Foundation.IAsyncInfo, Windows.Foundation, ContentType = WindowsRuntime] } catch {}
  try { $null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Foundation, ContentType = WindowsRuntime] } catch {}
  try { $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime] } catch { try { $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime] } catch {} }
  try { $null = [Windows.Storage.Streams.RandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime] } catch {}
  try { $null = [Windows.Globalization.Language, Windows.Foundation, ContentType = WindowsRuntime] } catch {}
  $script:asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -match '^IAsyncOperation.1$' })[0]
  foreach ($l in [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages) { $langs += $l.LanguageTag }
  try {
    $en = [Windows.Globalization.Language]::new('en-US')
    if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($en)) { $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($en) }
  } catch {}
  if ($null -eq $eng) { $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
  if ($null -eq $eng) { $ocrErr = 'No Windows text-recognition language is installed' } else { $lang = $eng.RecognizerLanguage.LanguageTag }
} catch { $ocrErr = $_.Exception.Message }

function Await($op, [Type]$t) {
  $task = $script:asTask.MakeGenericMethod($t).Invoke($null, @($op))
  [void]$task.Wait(-1)
  return $task.Result
}

$script:hwnd = [IntPtr]::Zero
function ProcName([IntPtr]$hw) {
  [uint32]$wp = 0
  [void][FDW]::GetWindowThreadProcessId($hw, [ref]$wp)
  try { return (Get-Process -Id ([int]$wp)).ProcessName } catch { return '' }
}
function FindGame() {
  $fg = [FDW]::GetForegroundWindow()
  if ($fg -ne [IntPtr]::Zero -and (ProcName $fg) -like 'PathOfExile*') { $script:hwnd = $fg; return $fg }
  if ($script:hwnd -ne [IntPtr]::Zero -and [FDW]::IsWindow($script:hwnd)) { return $script:hwnd }
  $p = Get-Process | Where-Object { $_.ProcessName -like 'PathOfExile*' -and $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
  if ($p) { $script:hwnd = $p.MainWindowHandle; return $script:hwnd }
  return [IntPtr]::Zero
}

function Cap([string]$file) {
  $hw = FindGame
  $mode = 'screen'
  $cx = 0; $cy = 0; $cw = 0; $ch = 0
  if ($hw -ne [IntPtr]::Zero -and -not [FDW]::IsIconic($hw)) {
    $r = New-Object FDW+RECT
    $pt = New-Object FDW+PT
    if ([FDW]::GetClientRect($hw, [ref]$r) -and [FDW]::ClientToScreen($hw, [ref]$pt)) {
      $cx = $pt.X; $cy = $pt.Y; $cw = $r.R - $r.L; $ch = $r.B - $r.T; $mode = 'game'
    }
  }
  if ($cw -lt 200 -or $ch -lt 200) {
    $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $cx = $b.X; $cy = $b.Y; $cw = $b.Width; $ch = $b.Height; $mode = 'screen'
  }
  $bmp = New-Object System.Drawing.Bitmap($cw, $ch, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($cx, $cy, 0, 0, (New-Object System.Drawing.Size($cw, $ch)))
  $g.Dispose()
  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  return '"file":' + (J $file) + ',"w":' + $cw + ',"h":' + $ch + ',"x":' + $cx + ',"y":' + $cy + ',"mode":' + (J $mode)
}

function Ocr([string]$file, $crop, [double]$scale, [string]$pre) {
  if ($null -eq $eng) { throw ('Text recognition is not available: ' + $ocrErr) }
  $img = [System.Drawing.Image]::FromFile($file)
  $imgW = $img.Width; $imgH = $img.Height
  $ox = 0; $oy = 0; $cw = $imgW; $ch = $imgH
  if ($crop) {
    $ox = [Math]::Max(0, [int]$crop[0]); $oy = [Math]::Max(0, [int]$crop[1])
    $cw = [Math]::Min($imgW - $ox, [int]$crop[2]); $ch = [Math]::Min($imgH - $oy, [int]$crop[3])
  }
  if ($cw -lt 8 -or $ch -lt 8) { $img.Dispose(); throw 'The area to read is too small' }
  if ($scale -le 0) { $scale = 1 }
  $max = [double][Windows.Media.Ocr.OcrEngine]::MaxImageDimension
  if ($cw * $scale -gt $max) { $scale = $max / $cw }
  if ($ch * $scale -gt $max) { $scale = [Math]::Min($scale, $max / $ch) }
  $tw = [int][Math]::Floor($cw * $scale); $th = [int][Math]::Floor($ch * $scale)
  $bmp = New-Object System.Drawing.Bitmap($tw, $th, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $dest = New-Object System.Drawing.Rectangle(0, 0, $tw, $th)
  if ($pre -eq 'bw') {
    $cm = New-Object System.Drawing.Imaging.ColorMatrix
    $k = -2.6; $o = 1.75
    $cm.Matrix00 = $k * 0.3; $cm.Matrix01 = $k * 0.3; $cm.Matrix02 = $k * 0.3
    $cm.Matrix10 = $k * 0.59; $cm.Matrix11 = $k * 0.59; $cm.Matrix12 = $k * 0.59
    $cm.Matrix20 = $k * 0.11; $cm.Matrix21 = $k * 0.11; $cm.Matrix22 = $k * 0.11
    $cm.Matrix40 = $o; $cm.Matrix41 = $o; $cm.Matrix42 = $o
    $attr = New-Object System.Drawing.Imaging.ImageAttributes
    $attr.SetColorMatrix($cm)
    $g.DrawImage($img, $dest, [int]$ox, [int]$oy, [int]$cw, [int]$ch, [System.Drawing.GraphicsUnit]::Pixel, $attr)
    $attr.Dispose()
  } else {
    $g.DrawImage($img, $dest, (New-Object System.Drawing.Rectangle($ox, $oy, $cw, $ch)), [System.Drawing.GraphicsUnit]::Pixel)
  }
  $g.Dispose()
  $img.Dispose()
  $tmp = Join-Path $Dir 'ocr-input.png'
  $bmp.Save($tmp, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $sf = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($tmp)) ([Windows.Storage.StorageFile])
  $stream = Await ($sf.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  try {
    $dec = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $sbm = Await ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $res = Await ($eng.RecognizeAsync($sbm)) ([Windows.Media.Ocr.OcrResult])
  } finally { $stream.Dispose() }
  $out = New-Object System.Text.StringBuilder
  [void]$out.Append('"lines":[')
  $first = $true
  foreach ($ln in $res.Lines) {
    if (-not $first) { [void]$out.Append(',') }
    $first = $false
    [void]$out.Append('{"t":' + (J $ln.Text) + ',"w":[')
    $fw = $true
    foreach ($wd in $ln.Words) {
      if (-not $fw) { [void]$out.Append(',') }
      $fw = $false
      $b = $wd.BoundingRect
      [void]$out.Append('[' + (J $wd.Text) + ',' + (I ($ox + $b.X / $scale)) + ',' + (I ($oy + $b.Y / $scale)) + ',' + (I ($b.Width / $scale)) + ',' + (I ($b.Height / $scale)) + ']')
    }
    [void]$out.Append(']}')
  }
  [void]$out.Append('],"scale":' + (I ($scale * 100)))
  return $out.ToString()
}

function Crop([string]$file, $crop, [string]$out) {
  $src = New-Object System.Drawing.Bitmap($file)
  try {
    $ox = [Math]::Max(0, [int]$crop[0]); $oy = [Math]::Max(0, [int]$crop[1])
    $cw = [Math]::Min($src.Width - $ox, [int]$crop[2]); $ch = [Math]::Min($src.Height - $oy, [int]$crop[3])
    if ($cw -lt 8 -or $ch -lt 8) { throw 'The area to read is too small' }
    $part = $src.Clone((New-Object System.Drawing.Rectangle($ox, $oy, $cw, $ch)), [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $part.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
    $part.Dispose()
  } finally { $src.Dispose() }
  return '"file":' + (J $out) + ',"x":' + $ox + ',"y":' + $oy + ',"w":' + $cw + ',"h":' + $ch
}

$okTxt = 'false'
$maxTxt = '0'
if ($null -ne $eng) { $okTxt = 'true'; $maxTxt = [string][Windows.Media.Ocr.OcrEngine]::MaxImageDimension }
Send ('{"hello":1,"ocr":' + $okTxt + ',"lang":' + (J $lang) + ',"langs":' + (J ($langs -join ', ')) + ',"err":' + (J $ocrErr) + ',"ps":' + (J $PSVersionTable.PSVersion.ToString()) + ',"max":' + $maxTxt + '}')

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if ($line.Trim() -eq '') { continue }
  $id = 0
  try {
    $cmd = $line | ConvertFrom-Json
    $id = [int]$cmd.id
    $body = ''
    switch ([string]$cmd.op) {
      'cap' { $body = Cap ([string]$cmd.file) }
      'ocr' { $body = Ocr ([string]$cmd.file) $cmd.crop ([double]$cmd.scale) ([string]$cmd.pre) }
      'get' { $body = Get ([string]$cmd.url) ([string]$cmd.file) ([string]$cmd.ua) }
      'crop' { $body = Crop ([string]$cmd.file) $cmd.crop ([string]$cmd.out) }
      'getb' { $body = GetB ([string]$cmd.url) ([string]$cmd.file) ([string]$cmd.ua) }
      'http' { $body = Http $cmd }
      'ping' { $body = '"pong":1' }
      'quit' { exit 0 }
      default { throw ('Unknown command ' + $cmd.op) }
    }
    Send ('{"id":' + $id + ',' + $body + '}')
  } catch {
    Send ('{"id":' + $id + ',"err":' + (J $_.Exception.Message) + '}')
  }
}
