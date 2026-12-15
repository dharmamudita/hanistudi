# Dot-source from PowerShell to configure this session only.
param([string]$LlvmBin = "$env:TEMP\llvm-mingw-20261202-ucrt-x86_64\bin")
if (!$PSBoundParameters.ContainsKey('LlvmBin') -and !(Test-Path -LiteralPath (Join-Path $LlvmBin 'dlltool.exe'))) {
    $LlvmBin = "$HOME\.rustup\toolchains\stable-x86_64-pc-windows-gnu\lib\rustlib\x86_64-pc-windows-gnu\bin\self-contained"
}
if (!(Test-Path -LiteralPath (Join-Path $LlvmBin 'dlltool.exe'))) {
    throw 'Berikan lokasi bin LLVM-MinGW yang memuat dlltool.exe melalui -LlvmBin.'
}
$env:Path = "$HOME\.cargo\bin;$LlvmBin;$env:Path"
$env:RUSTUP_TOOLCHAIN = 'stable-x86_64-pc-windows-gnu'
$env:RUSTFLAGS = '-Clinker=rust-lld -Clinker-flavor=ld.lld -Clink-self-contained=yes'
