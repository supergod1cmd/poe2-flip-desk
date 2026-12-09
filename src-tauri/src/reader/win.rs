//! Windows: finds the game window, copies it from the screen, and reads text with Windows OCR.
//! Same steps as 1.0.x's scanner.ps1. Nothing here sends input to any window.
use super::prep::{Job, RawLines};
use super::Hello;
use image::RgbImage;
use std::sync::atomic::{AtomicIsize, Ordering};
use std::sync::OnceLock;
use windows::core::{HSTRING, PWSTR};
use windows::Globalization::Language;
use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
use windows::Media::Ocr::OcrEngine;
use windows::Storage::Streams::DataWriter;
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, POINT, RECT};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};
use windows::Win32::UI::WindowsAndMessaging::*;

fn init() {
    // WinRT needs the thread in an apartment; "already initialised" is fine.
    let _ = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
}

struct Engine {
    eng: Option<OcrEngine>,
    hello: Hello,
}
static ENGINE: OnceLock<Engine> = OnceLock::new();

fn engine() -> &'static Engine {
    ENGINE.get_or_init(|| {
        init();
        let mut h = Hello {
            ocr: false,
            lang: String::new(),
            langs: String::new(),
            err: String::new(),
            max: 2600,
        };
        let mut eng = None;
        let r: windows::core::Result<()> = (|| {
            if let Ok(m) = OcrEngine::MaxImageDimension() {
                h.max = m;
            }
            let mut langs = vec![];
            for l in OcrEngine::AvailableRecognizerLanguages()? {
                langs.push(l.LanguageTag()?.to_string());
            }
            h.langs = langs.join(",");
            if let Ok(en) = Language::CreateLanguage(&HSTRING::from("en-US")) {
                if OcrEngine::IsLanguageSupported(&en).unwrap_or(false) {
                    eng = OcrEngine::TryCreateFromLanguage(&en).ok();
                }
            }
            if eng.is_none() {
                eng = OcrEngine::TryCreateFromUserProfileLanguages().ok();
            }
            Ok(())
        })();
        if let Err(e) = r {
            h.err = e.message().to_string();
        }
        match &eng {
            Some(e) => {
                h.ocr = true;
                h.lang = e
                    .RecognizerLanguage()
                    .and_then(|l| l.LanguageTag())
                    .map(|s| s.to_string())
                    .unwrap_or_default();
            }
            None if h.err.is_empty() => {
                h.err = "No Windows text-recognition language is installed".into()
            }
            None => {}
        }
        Engine { eng, hello: h }
    })
}

pub fn hello() -> Hello {
    engine().hello.clone()
}

// ---- finding the game ----
static HWND_CACHE: AtomicIsize = AtomicIsize::new(0);

fn proc_name(hw: HWND) -> String {
    unsafe {
        let mut pid = 0u32;
        GetWindowThreadProcessId(hw, Some(&mut pid as *mut u32));
        if pid == 0 {
            return String::new();
        }
        let Ok(h) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
            return String::new();
        };
        let mut buf = [0u16; 1024];
        let mut n = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(h, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut n)
            .is_ok();
        let _ = CloseHandle(h);
        if !ok {
            return String::new();
        }
        let full = String::from_utf16_lossy(&buf[..n as usize]);
        let file = full.rsplit(['\\', '/']).next().unwrap_or("").to_string();
        file.strip_suffix(".exe")
            .or_else(|| file.strip_suffix(".EXE"))
            .unwrap_or(&file)
            .to_string()
    }
}
/// PowerShell's `-like 'PathOfExile*'` (not case-sensitive).
fn is_game(hw: HWND) -> bool {
    proc_name(hw)
        .to_ascii_lowercase()
        .starts_with("pathofexile")
}
unsafe extern "system" fn each_window(hw: HWND, out: LPARAM) -> windows::core::BOOL {
    unsafe {
        // the game's main window: visible, not owned by another window
        let owned = GetWindow(hw, GW_OWNER)
            .map(|o| !o.is_invalid())
            .unwrap_or(false);
        if IsWindowVisible(hw).as_bool() && !owned && is_game(hw) {
            *(out.0 as *mut isize) = hw.0 as isize;
            return false.into();
        }
    }
    true.into()
}
fn find_game() -> Option<HWND> {
    unsafe {
        let fg = GetForegroundWindow();
        if !fg.is_invalid() && is_game(fg) {
            HWND_CACHE.store(fg.0 as isize, Ordering::Relaxed);
            return Some(fg);
        }
        let c = HWND_CACHE.load(Ordering::Relaxed);
        if c != 0 && IsWindow(Some(HWND(c as *mut _))).as_bool() {
            return Some(HWND(c as *mut _));
        }
        let mut found: isize = 0;
        let _ = EnumWindows(Some(each_window), LPARAM(&mut found as *mut isize as isize));
        if found != 0 {
            HWND_CACHE.store(found, Ordering::Relaxed);
            return Some(HWND(found as *mut _));
        }
        None
    }
}

// ---- capture ----
pub fn capture() -> Result<(RgbImage, i32, i32, String), String> {
    let (mut cx, mut cy, mut cw, mut ch, mut mode) = (0, 0, 0, 0, "screen");
    unsafe {
        if let Some(hw) = find_game() {
            if !IsIconic(hw).as_bool() {
                let mut r = RECT::default();
                let mut pt = POINT::default();
                if GetClientRect(hw, &mut r).is_ok() && ClientToScreen(hw, &mut pt).as_bool() {
                    (cx, cy, cw, ch, mode) =
                        (pt.x, pt.y, r.right - r.left, r.bottom - r.top, "game");
                }
            }
        }
        if cw < 200 || ch < 200 {
            (cx, cy, cw, ch, mode) = (
                0,
                0,
                GetSystemMetrics(SM_CXSCREEN),
                GetSystemMetrics(SM_CYSCREEN),
                "screen",
            );
        }
        if cw <= 0 || ch <= 0 {
            return Err("could not find a screen to capture".into());
        }
        let screen = GetDC(None);
        let mem = CreateCompatibleDC(Some(screen));
        let bmp = CreateCompatibleBitmap(screen, cw, ch);
        let old = SelectObject(mem, bmp.into());
        let blt = BitBlt(mem, 0, 0, cw, ch, Some(screen), cx, cy, SRCCOPY);
        SelectObject(mem, old);
        let img = read_bitmap(mem, bmp, cw, ch);
        let _ = DeleteObject(bmp.into());
        let _ = DeleteDC(mem);
        ReleaseDC(None, screen);
        blt.map_err(|e| format!("could not copy the screen: {}", e.message()))?;
        let img = img.ok_or("could not copy the screen")?;
        Ok((img, cx, cy, mode.into()))
    }
}

/// The pixels of a bitmap (not selected into any DC) as RGB.
unsafe fn read_bitmap(dc: HDC, bmp: HBITMAP, w: i32, h: i32) -> Option<RgbImage> {
    let mut bi = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w,
            biHeight: -h, // top-down
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };
    let mut px = vec![0u8; (w as usize) * (h as usize) * 4];
    let got = unsafe {
        GetDIBits(
            dc,
            bmp,
            0,
            h as u32,
            Some(px.as_mut_ptr().cast()),
            &mut bi,
            DIB_RGB_COLORS,
        )
    };
    if got != h {
        return None;
    }
    let mut img = RgbImage::new(w as u32, h as u32);
    for (i, p) in img.pixels_mut().enumerate() {
        let b = &px[i * 4..i * 4 + 3];
        p.0 = [b[2], b[1], b[0]];
    }
    Some(img)
}

// ---- text recognition ----
pub fn ocr(job: &Job) -> Result<RawLines, String> {
    let e = engine();
    let eng = e
        .eng
        .as_ref()
        .ok_or_else(|| format!("Text recognition is not available: {}", e.hello.err))?;
    init();
    let run = || -> windows::core::Result<RawLines> {
        let w = DataWriter::new()?;
        w.WriteBytes(&job.bgra)?;
        let buf = w.DetachBuffer()?;
        let bmp = SoftwareBitmap::CreateCopyFromBuffer(
            &buf,
            BitmapPixelFormat::Bgra8,
            job.w as i32,
            job.h as i32,
        )?;
        let res = eng.RecognizeAsync(&bmp)?.get()?;
        let mut out = vec![];
        for ln in res.Lines()? {
            let mut ws = vec![];
            for wd in ln.Words()? {
                let b = wd.BoundingRect()?;
                ws.push((
                    wd.Text()?.to_string(),
                    b.X as f64,
                    b.Y as f64,
                    b.Width as f64,
                    b.Height as f64,
                ));
            }
            out.push((ln.Text()?.to_string(), ws));
        }
        Ok(out)
    };
    run().map_err(|e| format!("text recognition failed: {}", e.message()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::reader::prep;
    use windows::core::w;

    /// Black text on white, drawn with GDI.
    fn draw(text: &str, w: i32, h: i32) -> RgbImage {
        unsafe {
            let screen = GetDC(None);
            let mem = CreateCompatibleDC(Some(screen));
            let bmp = CreateCompatibleBitmap(screen, w, h);
            let old = SelectObject(mem, bmp.into());
            let _ = PatBlt(mem, 0, 0, w, h, WHITENESS);
            let font = CreateFontW(
                48,
                0,
                0,
                0,
                FW_BOLD.0 as i32,
                0,
                0,
                0,
                DEFAULT_CHARSET,
                OUT_DEFAULT_PRECIS,
                CLIP_DEFAULT_PRECIS,
                ANTIALIASED_QUALITY,
                0,
                w!("Arial"),
            );
            let of = SelectObject(mem, font.into());
            SetBkMode(mem, TRANSPARENT);
            let t: Vec<u16> = text.encode_utf16().collect();
            let _ = TextOutW(mem, 20, 30, &t);
            SelectObject(mem, of);
            SelectObject(mem, old);
            let img = read_bitmap(mem, bmp, w, h).expect("bitmap");
            let _ = DeleteObject(font.into());
            let _ = DeleteObject(bmp.into());
            let _ = DeleteDC(mem);
            ReleaseDC(None, screen);
            img
        }
    }

    #[test]
    fn capture_and_read() {
        let h = hello();
        eprintln!("{h:?}");
        let c = capture().expect("capture");
        eprintln!(
            "captured {}x{} at {},{} ({})",
            c.0.width(),
            c.0.height(),
            c.1,
            c.2,
            c.3
        );
        assert!(c.0.width() >= 200 && c.0.height() >= 200);
        if !h.ocr {
            eprintln!("no text-recognition language on this machine: skipping OCR");
            return;
        }
        let img = draw("Divine Orb 1234", 700, 120);
        let job = prep::prepare(&img, Some([10, 10, 680, 100]), 2.0, false, h.max).unwrap();
        let lines = prep::to_capture_coords(ocr(&job).expect("ocr"), &job);
        let txt: Vec<String> = lines.iter().map(|l| l.t.clone()).collect();
        eprintln!("{lines:?}");
        assert!(txt.join(" ").contains("1234"), "read: {txt:?}");
        let w = lines
            .iter()
            .flat_map(|l| l.w.iter())
            .find(|w| w.0 == "1234")
            .expect("the number as a word");
        assert!(
            w.1 > 200 && w.1 < 700 && w.2 > 20 && w.2 < 100,
            "box in capture pixels: {w:?}"
        );
    }
}
