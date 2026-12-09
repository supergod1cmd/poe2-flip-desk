//! Item pictures: the page asks for `pfd-icon://localhost/gen/image/<…>.png` (Windows:
//! `http://pfd-icon.localhost/gen/image/<…>.png`). Each picture is fetched once from GGG's image server,
//! checked to be PNG or WebP, saved, and served from disk after that (offline too). No artwork ships with
//! the app. Ported from 1.0.x's desktop/main.js.
use sha1::{Digest, Sha1};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::http::{Request, Response};
use tokio::sync::Semaphore;

pub struct Icons {
    dir: PathBuf,
    host: String,
    http: reqwest::Client,
    slots: Semaphore,
    missing: Mutex<HashMap<String, Instant>>,
}

pub fn path_ok(p: &str) -> bool {
    let Some(rest) = p.strip_prefix("/gen/image/") else {
        return false;
    };
    !rest.is_empty()
        && p.len() < 512
        && !p.contains("..")
        && rest
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"_-./=".contains(&b))
        && (p.ends_with(".png") || p.ends_with(".webp"))
}
pub fn is_image(b: &[u8]) -> bool {
    b.starts_with(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a])
        || (b.len() > 12 && &b[0..4] == b"RIFF" && &b[8..12] == b"WEBP")
}

impl Icons {
    pub fn new(dir: PathBuf, http: reqwest::Client) -> Arc<Self> {
        let host = if cfg!(debug_assertions) {
            std::env::var("PFD_TEST_ICON_HOST").ok()
        } else {
            None
        }
        .unwrap_or_else(|| "https://web.poecdn.com".into());
        Arc::new(Icons {
            dir,
            host,
            http,
            slots: Semaphore::new(6),
            missing: Mutex::new(HashMap::new()),
        })
    }
    fn file_of(&self, p: &str) -> PathBuf {
        let h = hex::encode(Sha1::digest(p.as_bytes()));
        self.dir.join(format!(
            "{h}{}",
            if p.ends_with(".webp") {
                ".webp"
            } else {
                ".png"
            }
        ))
    }
    pub async fn get(&self, p: &str) -> Option<Vec<u8>> {
        if !path_ok(p) {
            return None;
        }
        let file = self.file_of(p);
        if let Ok(b) = tokio::fs::read(&file).await {
            return Some(b);
        }
        {
            let m = self.missing.lock().unwrap();
            if m.get(p)
                .map(|t| t.elapsed() < Duration::from_secs(30 * 60))
                .unwrap_or(false)
            {
                return None;
            }
        }
        let _slot = self.slots.acquire().await.ok()?;
        if let Ok(b) = tokio::fs::read(&file).await {
            return Some(b);
        }
        let got = async {
            let r = self
                .http
                .get(format!("{}{}", self.host, p))
                .send()
                .await
                .ok()?;
            if !r.status().is_success() {
                return None;
            }
            let b = r.bytes().await.ok()?;
            (b.len() <= 2_000_000 && is_image(&b)).then(|| b.to_vec())
        }
        .await;
        match got {
            Some(b) => {
                let part = file.with_extension("part");
                if tokio::fs::write(&part, &b).await.is_ok() {
                    let _ = tokio::fs::rename(&part, &file).await;
                }
                Some(b)
            }
            None => {
                self.missing
                    .lock()
                    .unwrap()
                    .insert(p.to_string(), Instant::now());
                None
            }
        }
    }
    pub async fn respond(&self, req: Request<Vec<u8>>) -> Response<Vec<u8>> {
        let p = req.uri().path().to_string();
        match self.get(&p).await {
            Some(b) => Response::builder()
                .status(200)
                .header(
                    "Content-Type",
                    if p.ends_with(".webp") {
                        "image/webp"
                    } else {
                        "image/png"
                    },
                )
                .header("Cache-Control", "max-age=31536000, immutable")
                .body(b)
                .unwrap(),
            None => Response::builder().status(404).body(Vec::new()).unwrap(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_picture_paths() {
        assert!(path_ok("/gen/image/WzI1LDE0/abc/Ex.png"));
        assert!(path_ok("/gen/image/a=b/c.webp"));
        assert!(!path_ok("/gen/image/../../etc/passwd.png"));
        assert!(!path_ok("/etc/passwd"));
        assert!(!path_ok("/gen/image/a.exe"));
        assert!(!path_ok("/gen/image/a%2e%2e.png"));
        assert!(is_image(&[
            0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a, 0
        ]));
        assert!(!is_image(b"<html>"));
    }
}
