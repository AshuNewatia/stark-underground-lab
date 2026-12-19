# Tiny local helper: lets the wallpaper's buttons send media keys (play/pause, next, previous, mute, volume).
# Listens only on 127.0.0.1:8777. Close it by ending the "powershell" process, or just log off.
$port = 8777
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class MediaKeys {
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  public static void Press(byte vk) { keybd_event(vk, 0, 0, UIntPtr.Zero); keybd_event(vk, 0, 2, UIntPtr.Zero); }
}
"@
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$port/")
$listener.Start()
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  switch ($ctx.Request.Url.AbsolutePath.Trim('/')) {
    'playpause' { [MediaKeys]::Press(0xB3) }
    'next'      { [MediaKeys]::Press(0xB0) }
    'prev'      { [MediaKeys]::Press(0xB1) }
    'mute'      { [MediaKeys]::Press(0xAD) }
    'voldown'   { [MediaKeys]::Press(0xAE) }
    'volup'     { [MediaKeys]::Press(0xAF) }
  }
  $ctx.Response.AddHeader('Access-Control-Allow-Origin', '*')
  $ctx.Response.StatusCode = 200
  $ctx.Response.Close()
}
