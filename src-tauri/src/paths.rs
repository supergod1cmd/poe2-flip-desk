//! Where PoE2 Flip Desk keeps things: the same visible folder 1.0.x used (`<home>\PoE2 Flip Desk`),
//! with the database, the captures and nothing else the page can name. The page never sends a path.
use std::path::PathBuf;

#[derive(Clone, Debug)]
pub struct Paths {
    /// `<home>\PoE2 Flip Desk`
    pub data: PathBuf,
    /// `<data>\captures` (cap-00.png … cap-29.png and their .json)
    pub captures: PathBuf,
    /// `<data>\flipdesk.db`
    pub db: PathBuf,
    /// the app's own cache folder (pictures)
    pub cache: PathBuf,
}

impl Paths {
    pub fn new(home: PathBuf, cache_root: PathBuf) -> Self {
        let data = home.join("PoE2 Flip Desk");
        Paths {
            captures: data.join("captures"),
            db: data.join("flipdesk.db"),
            cache: cache_root,
            data,
        }
    }
    pub fn ensure(&self) -> std::io::Result<()> {
        std::fs::create_dir_all(&self.captures)?;
        std::fs::create_dir_all(&self.cache)?;
        Ok(())
    }
    /// A capture by number (0–29): the only capture files the app reads or writes.
    pub fn capture(&self, n: u32, ext: &str) -> Option<PathBuf> {
        if n < 30 && (ext == "png" || ext == "json") {
            Some(self.captures.join(format!("cap-{n:02}.{ext}")))
        } else {
            None
        }
    }
}

/// The home folder (a test home when running from source with PFD_TEST_HOME).
pub fn home_dir() -> PathBuf {
    if cfg!(debug_assertions) {
        if let Ok(h) = std::env::var("PFD_TEST_HOME") {
            return PathBuf::from(h);
        }
    }
    std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" })
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."))
}
