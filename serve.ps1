param(
    [int]$Port = 8080,
    [string]$Root = (Split-Path -Parent $MyInvocation.MyCommand.Path)
)

$ErrorActionPreference = 'Stop'

$mimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.webp' = 'image/webp'
    '.svg'  = 'image/svg+xml'
    '.json' = 'application/json'
    '.ico'  = 'image/x-icon'
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$loopback = "http://127.0.0.1:$Port/"
$listener.Prefixes.Add($prefix)
try { $listener.Prefixes.Add($loopback) } catch {}
$listener.Start()

Write-Host "Serving '$Root' at $prefix (and $loopback)"
[Console]::Out.Flush()

$fullRoot = [System.IO.Path]::GetFullPath($Root)

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        try {
            $relPath = [System.Uri]::UnescapeDataString($request.Url.AbsolutePath.TrimStart('/'))
            if ([string]::IsNullOrWhiteSpace($relPath)) {
                $relPath = 'index.html'
            }

            $candidate = [System.IO.Path]::GetFullPath((Join-Path $fullRoot $relPath))
            if (-not $candidate.StartsWith($fullRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
                $response.StatusCode = 403
                $response.Close()
                continue
            }

            if ((Test-Path -LiteralPath $candidate -PathType Leaf)) {
                $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()
                $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
                $response.ContentType = $contentType
                if ($ext -in @('.png', '.jpg', '.jpeg', '.webp')) {
                    $response.Headers.Add('Cache-Control', 'public, max-age=86400')
                } else {
                    $response.Headers.Add('Cache-Control', 'no-cache')
                }

                $bytes = [System.IO.File]::ReadAllBytes($candidate)
                $response.ContentLength64 = $bytes.Length
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            } else {
                $response.StatusCode = 404
                $msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $relPath")
                $response.ContentType = 'text/plain; charset=utf-8'
                $response.ContentLength64 = $msg.Length
                $response.OutputStream.Write($msg, 0, $msg.Length)
            }
        } catch {
            # Client disconnected or request cancelled; ignore cleanly
        } finally {
            try { $response.OutputStream.Close() } catch {}
            try { $response.Close() } catch {}
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
