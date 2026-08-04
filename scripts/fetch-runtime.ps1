param(
    [string]$TargetTriple = "",
    [switch]$Force
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$revisionPath = Join-Path $root "vendor/codex/revision.json"
$revision = Get-Content -LiteralPath $revisionPath -Raw | ConvertFrom-Json

if (-not $TargetTriple) {
    $hostLine = rustc -vV | Select-String -Pattern "^host:"
    if (-not $hostLine) {
        throw "Could not determine the Rust host target."
    }
    $TargetTriple = ($hostLine.Line -replace "^host:\s*", "").Trim()
}

$assetTriple = switch ($TargetTriple) {
    "x86_64-unknown-linux-gnu" { "x86_64-unknown-linux-musl" }
    "aarch64-unknown-linux-gnu" { "aarch64-unknown-linux-musl" }
    default { $TargetTriple }
}

$asset = $revision.assets.$assetTriple
if (-not $asset) {
    throw "No pinned Seeko runtime asset is configured for build target '$TargetTriple'."
}

$isWindowsTarget = $TargetTriple -like "*-windows-*"
$destinationName = "seeko-agent-$TargetTriple" + $(if ($isWindowsTarget) { ".exe" } else { "" })
$destinationDirectory = Join-Path $root "apps/desktop/src-tauri/binaries"
$destination = Join-Path $destinationDirectory $destinationName

New-Item -ItemType Directory -Force -Path $destinationDirectory | Out-Null
if ((Test-Path -LiteralPath $destination) -and -not $Force) {
    $existingIsValid = $false
    if ($asset.name -notlike "*.tar.gz") {
        $existingHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $destination).Hash.ToLowerInvariant()
        $existingIsValid = $existingHash -eq $asset.sha256.ToLowerInvariant()
    } else {
        $versionOutput = & $destination --version 2>&1
        $existingIsValid = $LASTEXITCODE -eq 0 -and "$versionOutput" -match [regex]::Escape($revision.release)
    }

    if ($existingIsValid) {
        Write-Output "Verified existing Seeko runtime at $destination"
        exit 0
    }

    Write-Output "Replacing invalid Seeko runtime at $destination"
}

$temporaryDirectory = Join-Path ([System.IO.Path]::GetTempPath()) "seeko-runtime-$([System.Guid]::NewGuid())"
New-Item -ItemType Directory -Force -Path $temporaryDirectory | Out-Null

try {
    $download = Join-Path $temporaryDirectory $asset.name
    $url = "https://github.com/openai/codex/releases/download/$($revision.tag)/$($asset.name)"
    Write-Output "Downloading pinned runtime $($revision.release) for $TargetTriple"
    Invoke-WebRequest -Uri $url -OutFile $download

    $actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $download).Hash.ToLowerInvariant()
    if ($actualHash -ne $asset.sha256.ToLowerInvariant()) {
        throw "Runtime checksum mismatch for $($asset.name). Expected $($asset.sha256), received $actualHash."
    }

    if ($asset.name -like "*.tar.gz") {
        $extractDirectory = Join-Path $temporaryDirectory "extract"
        New-Item -ItemType Directory -Force -Path $extractDirectory | Out-Null
        tar -xzf $download -C $extractDirectory
        if ($LASTEXITCODE -ne 0) {
            throw "Could not extract $($asset.name)."
        }
        $binary = Get-ChildItem -LiteralPath $extractDirectory -Recurse -File |
            Where-Object { $_.Name -eq "codex-$assetTriple" -or $_.Name -eq "codex" } |
            Select-Object -First 1
        if (-not $binary) {
            throw "The runtime archive did not contain the expected Codex executable."
        }
        Copy-Item -LiteralPath $binary.FullName -Destination $destination -Force
    } else {
        Copy-Item -LiteralPath $download -Destination $destination -Force
    }

    if (-not $isWindowsTarget) {
        chmod +x $destination
        if ($LASTEXITCODE -ne 0) {
            throw "Could not mark the Seeko runtime executable."
        }
    }

    $versionOutput = & $destination --version 2>&1
    if ($LASTEXITCODE -ne 0 -or "$versionOutput" -notmatch [regex]::Escape($revision.release)) {
        throw "The prepared Seeko runtime failed its version check: $versionOutput"
    }

    Write-Output "Prepared $destination ($versionOutput)"
} finally {
    if (Test-Path -LiteralPath $temporaryDirectory) {
        Remove-Item -LiteralPath $temporaryDirectory -Recurse -Force
    }
}
