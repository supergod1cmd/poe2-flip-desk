//! The screen reader: captures the game window and reads it with Windows' own text recognition (OCR).
//! It only looks; it never sends input to the game. The page asks for a capture, then for OCR of parts of
//! it and for raw pixels (for the digit reader); it never names a file or a program.
//! Ported from 1.0.x's scanner.ps1. Windows code is in win.rs; standin.rs replays recorded captures in tests.
pub mod prep;
#[cfg(not(windows))]
mod standin;
#[cfg(windows)]
mod win;

use crate::paths::Paths;
use image::RgbImage;
use std::sync::Mutex;

#[derive(serde::Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Hello {
    pub ocr: bool,
    pub lang: String,
    pub langs: String,
    pub err: String,
    pub max: u32,
}
#[derive(serde::Serialize, Clone, Debug)]
pub struct Capture {
    /// capture number 0–29 (cap-NN.png in the captures folder)
    pub n: u32,
    pub w: u32,
    pub h: u32,
    pub x: i32,
    pub y: i32,
    /// "game" (the game window) or "screen" (the whole primary screen)
    pub mode: String,
    /// where it is saved, for the log (shown only; the page never uses it as a path)
    pub file: String,
}
/// One OCR line: text and words as [text, x, y, w, h] in capture pixels (1.0.x's format).
#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct Line {
    pub t: String,
    pub w: Vec<(String, i32, i32, i32, i32)>,
}
#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct OcrOut {
    pub lines: Vec<Line>,
    pub scale: i32,
}

/// The last capture is kept in memory; older ones are read back from their PNG.
pub struct Reader {
    paths: Paths,
    last: Mutex<Option<(u32, RgbImage)>>,
    next: Mutex<u32>,
}

impl Reader {
    pub fn new(paths: Paths) -> Self {
        // carry on after the newest capture, so the oldest is replaced first
        let mut newest: Option<(std::time::SystemTime, u32)> = None;
        for n in 0..30 {
            if let Some(t) = paths
                .capture(n, "png")
                .and_then(|f| std::fs::metadata(f).ok())
                .and_then(|m| m.modified().ok())
            {
                if newest.map(|(t0, _)| t > t0).unwrap_or(true) {
                    newest = Some((t, n));
                }
            }
        }
        let next = newest.map(|(_, n)| (n + 1) % 30).unwrap_or(0);
        Reader {
            paths,
            last: Mutex::new(None),
            next: Mutex::new(next),
        }
    }
    pub fn hello(&self) -> Hello {
        #[cfg(windows)]
        return win::hello();
        #[cfg(not(windows))]
        return standin::hello();
    }
    /// Captures the game window (or the primary screen) into the next of the 30 capture slots.
    pub fn capture(&self) -> Result<Capture, String> {
        let n = {
            let mut g = self.next.lock().unwrap();
            let n = *g;
            *g = (n + 1) % 30;
            n
        };
        let file = self.paths.capture(n, "png").ok_or("bad capture number")?;
        #[cfg(windows)]
        let (img, x, y, mode) = win::capture()?;
        #[cfg(not(windows))]
        let (img, x, y, mode) = standin::capture()?;
        img.save(&file)
            .map_err(|e| format!("could not save the capture: {e}"))?;
        let c = Capture {
            n,
            w: img.width(),
            h: img.height(),
            x,
            y,
            mode,
            file: file.display().to_string(),
        };
        *self.last.lock().unwrap() = Some((n, img));
        Ok(c)
    }
    fn image(&self, n: u32) -> Result<RgbImage, String> {
        if let Some((m, img)) = self.last.lock().unwrap().as_ref() {
            if *m == n {
                return Ok(img.clone());
            }
        }
        let f = self.paths.capture(n, "png").ok_or("bad capture number")?;
        Ok(image::open(&f)
            .map_err(|_| "that capture is gone")?
            .to_rgb8())
    }
    /// OCR of a capture (or part of it), enlarged by `scale` and optionally black-and-white ("bw").
    pub fn ocr(
        &self,
        n: u32,
        crop: Option<[i32; 4]>,
        scale: f64,
        pre: Option<&str>,
    ) -> Result<OcrOut, String> {
        let img = self.image(n)?;
        let max = self.hello().max.max(1);
        let job = prep::prepare(&img, crop, scale, pre == Some("bw"), max)?;
        #[cfg(windows)]
        let lines = win::ocr(&job)?;
        #[cfg(not(windows))]
        let lines = standin::ocr(&job)?;
        Ok(OcrOut {
            lines: prep::to_capture_coords(lines, &job),
            scale: (job.scale * 100.0).round_ties_even() as i32,
        })
    }
    /// RGBA pixels of part of a capture, for the digit reader: [w u32 LE][h u32 LE][RGBA…].
    pub fn pixels(&self, n: u32, crop: [i32; 4]) -> Result<Vec<u8>, String> {
        let img = self.image(n)?;
        prep::rgba_crop(&img, crop)
    }
    /// The capture as PNG (for the log and for marking reading areas).
    pub fn png(&self, n: u32) -> Result<Vec<u8>, String> {
        let f = self.paths.capture(n, "png").ok_or("bad capture number")?;
        std::fs::read(f).map_err(|_| "that capture is gone".into())
    }
    /// What was read from a capture, saved next to it (cap-NN.json), as 1.0.x did.
    pub fn save_notes(&self, n: u32, json: &str) -> Result<(), String> {
        if json.len() > 4_000_000 {
            return Err("too large".into());
        }
        serde_json::from_str::<serde_json::Value>(json).map_err(|_| "not JSON")?;
        let f = self.paths.capture(n, "json").ok_or("bad capture number")?;
        std::fs::write(f, json).map_err(|e| e.to_string())
    }
    pub fn notes(&self, n: u32) -> Result<String, String> {
        let f = self.paths.capture(n, "json").ok_or("bad capture number")?;
        std::fs::read_to_string(f).map_err(|_| "no notes for that capture".into())
    }
}
