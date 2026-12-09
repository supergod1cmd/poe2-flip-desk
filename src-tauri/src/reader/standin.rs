//! Not Windows: the screen reader only works on Windows. When running from source with test switches,
//! it replays a recorded capture (PFD_TEST_CAPTURE, a PNG) and recorded OCR answers (PFD_TEST_OCR, a JSON
//! list of {lines: [...]} in enlarged-image pixels, given out in order).
use super::prep::{Job, RawLines};
use super::Hello;
use image::RgbImage;
use std::sync::Mutex;

static OCR_I: Mutex<usize> = Mutex::new(0);
fn test_env(k: &str) -> Option<String> {
    if cfg!(debug_assertions) {
        std::env::var(k).ok()
    } else {
        None
    }
}
pub fn hello() -> Hello {
    let ok = test_env("PFD_TEST_OCR").is_some();
    Hello {
        ocr: ok,
        lang: if ok { "en-US".into() } else { String::new() },
        langs: String::new(),
        err: if ok {
            String::new()
        } else {
            "the screen reader needs Windows".into()
        },
        max: 2600,
    }
}
pub fn capture() -> Result<(RgbImage, i32, i32, String), String> {
    let f = test_env("PFD_TEST_CAPTURE").ok_or("the screen reader needs Windows")?;
    let img = image::open(f).map_err(|e| e.to_string())?.to_rgb8();
    Ok((img, 0, 0, "game".into()))
}
pub fn ocr(_job: &Job) -> Result<RawLines, String> {
    let f = test_env("PFD_TEST_OCR").ok_or("text recognition needs Windows")?;
    let all: Vec<serde_json::Value> =
        serde_json::from_str(&std::fs::read_to_string(f).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
    let mut i = OCR_I.lock().unwrap();
    let ans = all
        .get(*i % all.len().max(1))
        .cloned()
        .unwrap_or(serde_json::json!({"lines": []}));
    *i += 1;
    let mut out = vec![];
    for l in ans["lines"].as_array().cloned().unwrap_or_default() {
        let words = l["w"]
            .as_array()
            .cloned()
            .unwrap_or_default()
            .into_iter()
            .map(|w| {
                (
                    w[0].as_str().unwrap_or("").to_string(),
                    w[1].as_f64().unwrap_or(0.0),
                    w[2].as_f64().unwrap_or(0.0),
                    w[3].as_f64().unwrap_or(0.0),
                    w[4].as_f64().unwrap_or(0.0),
                )
            });
        out.push((l["t"].as_str().unwrap_or("").to_string(), words.collect()));
    }
    Ok(out)
}
