# yfshim: Windows 7 / 8 shim for the patched xul.dll

The patched `xul.dll` of Yarinfox Reforged was built for Windows 10 and imports functions older Windows does not have:
`ProcessPrng` (bcryptprimitives.dll), `WaitOnAddress`, `WakeByAddressAll` and `WakeByAddressSingle`
(api-ms-win-core-synch-l1-2-0.dll), and `GetSystemTimePreciseAsFileTime` (kernel32.dll).

`yfshim.dll` provides the first four using functions Windows 7 has (`RtlGenRandom`, condition variables with SRW locks).
On Windows 7, 8 and 8.1 the installer copies it next to `nocturne.exe` and makes three byte edits in the installed
`xul.dll`: two import names now point to `yfshim.dll`, and the precise clock function becomes `GetSystemTimeAsFileTime`.
Nothing else in `xul.dll` changes. Windows 10 and later are not touched.

Build (Rust, MSVC target): `cargo build --release`. The result is `target/x86_64-pc-windows-msvc/release/yfshim.dll`;
the copy in `nocturne/win7/` was built from this source. Same licence as the rest of the project (`LICENSE`).
