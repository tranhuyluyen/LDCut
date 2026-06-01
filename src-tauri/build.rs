fn main() {
    // The bundled OpenCV/.so libs live in a Linux-specific rpath. Only emit the
    // GNU-linker rpath flag when building for Linux; on Windows/macOS it is
    // meaningless and the libs are resolved via PATH / sidecars instead.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("linux") {
        println!("cargo:rustc-link-arg=-Wl,-rpath,/usr/lib/WannaCut/lib/wannacut/libs");
    }
    tauri_build::build()
}