//! Getting a part of a capture ready for OCR, as 1.0.x's scanner.ps1 did: crop, enlarge (bicubic), and
//! for "bw" turn the cream text dark on white with the same colour matrix (k = −2.6, offset 1.75).
//! Then OCR word boxes go back to capture pixels: x = crop x + box x / scale, rounded half to even
//! (PowerShell's [Math]::Round).
use super::Line;
use image::{imageops::FilterType, RgbImage};

/// OCR lines as Windows gives them: text, and words as (text, x, y, w, h) in enlarged pixels.
pub type RawLines = Vec<(String, Vec<(String, f64, f64, f64, f64)>)>;

#[cfg_attr(not(windows), allow(dead_code))]
pub struct Job {
    pub ox: i32,
    pub oy: i32,
    pub scale: f64,
    /// BGRA8 pixels for Windows OCR
    pub bgra: Vec<u8>,
    pub w: u32,
    pub h: u32,
}

pub fn prepare(
    img: &RgbImage,
    crop: Option<[i32; 4]>,
    scale: f64,
    bw: bool,
    max: u32,
) -> Result<Job, String> {
    let (iw, ih) = (img.width() as i32, img.height() as i32);
    let (mut ox, mut oy, mut cw, mut ch) = (0, 0, iw, ih);
    if let Some(c) = crop {
        ox = c[0].max(0);
        oy = c[1].max(0);
        cw = (iw - ox).min(c[2]);
        ch = (ih - oy).min(c[3]);
    }
    if cw < 8 || ch < 8 {
        return Err("The area to read is too small".into());
    }
    let mut scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };
    let max = max as f64;
    if cw as f64 * scale > max {
        scale = max / cw as f64;
    }
    if ch as f64 * scale > max {
        scale = scale.min(max / ch as f64);
    }
    let tw = ((cw as f64 * scale).floor() as u32).max(1);
    let th = ((ch as f64 * scale).floor() as u32).max(1);
    let part =
        image::imageops::crop_imm(img, ox as u32, oy as u32, cw as u32, ch as u32).to_image();
    let mut out = if tw == cw as u32 && th == ch as u32 {
        part
    } else {
        image::imageops::resize(&part, tw, th, FilterType::CatmullRom)
    };
    if bw {
        let (k, o) = (-2.6f32, 1.75f32);
        for p in out.pixels_mut() {
            let [r, g, b] = p.0;
            let v = k * (0.3 * r as f32 + 0.59 * g as f32 + 0.11 * b as f32) / 255.0 + o;
            let q = (v.clamp(0.0, 1.0) * 255.0).round() as u8;
            p.0 = [q, q, q];
        }
    }
    let mut bgra = Vec::with_capacity((tw * th * 4) as usize);
    for p in out.pixels() {
        bgra.extend_from_slice(&[p.0[2], p.0[1], p.0[0], 255]);
    }
    Ok(Job {
        ox,
        oy,
        scale,
        bgra,
        w: tw,
        h: th,
    })
}

/// Word boxes from OCR (in enlarged pixels, as f64) back to capture pixels.
pub fn to_capture_coords(lines: RawLines, j: &Job) -> Vec<Line> {
    let i = |v: f64| v.round_ties_even() as i32;
    lines
        .into_iter()
        .map(|(t, ws)| Line {
            t,
            w: ws
                .into_iter()
                .map(|(s, x, y, w, h)| {
                    (
                        s,
                        i(j.ox as f64 + x / j.scale),
                        i(j.oy as f64 + y / j.scale),
                        i(w / j.scale),
                        i(h / j.scale),
                    )
                })
                .collect(),
        })
        .collect()
}

pub fn rgba_crop(img: &RgbImage, c: [i32; 4]) -> Result<Vec<u8>, String> {
    let (iw, ih) = (img.width() as i32, img.height() as i32);
    let x = c[0].clamp(0, iw);
    let y = c[1].clamp(0, ih);
    let w = c[2].min(iw - x);
    let h = c[3].min(ih - y);
    if w < 1 || h < 1 || (w as i64) * (h as i64) > 40_000_000 {
        return Err("bad area".into());
    }
    let mut out = Vec::with_capacity(8 + (w * h * 4) as usize);
    out.extend_from_slice(&(w as u32).to_le_bytes());
    out.extend_from_slice(&(h as u32).to_le_bytes());
    for yy in y..y + h {
        for xx in x..x + w {
            let p = img.get_pixel(xx as u32, yy as u32).0;
            out.extend_from_slice(&[p[0], p[1], p[2], 255]);
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn crop_scale_and_bw() {
        let mut img = RgbImage::new(100, 50);
        img.put_pixel(10, 10, image::Rgb([230, 210, 170])); // cream text
        let j = prepare(&img, Some([5, 5, 40, 20]), 3.0, true, 4096).unwrap();
        assert_eq!((j.w, j.h, j.ox, j.oy), (120, 60, 5, 5));
        assert_eq!(
            &j.bgra[0..4],
            &[255, 255, 255, 255],
            "dark background turns white"
        );
        assert!(prepare(&img, Some([0, 0, 5, 5]), 2.0, false, 4096).is_err());
        let j2 = prepare(&img, None, 10.0, false, 400).unwrap();
        assert_eq!(j2.w, 400, "limited to the OCR's largest size");
        let l = to_capture_coords(
            vec![("a".into(), vec![("a".into(), 15.0, 7.5, 30.0, 4.5)])],
            &Job {
                ox: 5,
                oy: 5,
                scale: 3.0,
                bgra: vec![],
                w: 1,
                h: 1,
            },
        );
        assert_eq!(
            l[0].w[0],
            ("a".into(), 10, 8, 10, 2),
            "x 5+5, y 5+2.5→8 (half to even), h 1.5→2"
        );
        let px = rgba_crop(&img, [9, 9, 3, 3]).unwrap();
        assert_eq!(&px[0..8], &[3, 0, 0, 0, 3, 0, 0, 0]);
        assert_eq!(&px[8 + 4 * 4..8 + 4 * 4 + 4], &[230, 210, 170, 255]);
    }
}
