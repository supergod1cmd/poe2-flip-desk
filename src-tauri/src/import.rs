//! First start of 1.1: brings 1.0.x's files in `<data>` into the database. The originals stay where they
//! are (state.json is your backup); only 1.0.x's throwaway temporary files are removed.
use crate::db;
use crate::paths::Paths;
use rusqlite::Connection;
use std::fs;

#[derive(serde::Serialize, Default, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Imported {
    pub state: bool,
    pub readings: usize,
    pub trends: bool,
    pub gg: bool,
    pub removed: usize,
}

fn read_json(p: &std::path::Path) -> Option<serde_json::Value> {
    let s = fs::read_to_string(p).ok()?;
    serde_json::from_str(s.trim_start_matches('\u{feff}')).ok()
}

pub fn run(c: &mut Connection, p: &Paths) -> Imported {
    let mut out = Imported::default();
    if db::meta_get(c, "imported-1.0").ok().flatten().is_some() {
        return out;
    }
    // the desk
    if db::kv_get(c, "state").ok().flatten().is_none() {
        if let Some(v) = read_json(&p.data.join("state.json")) {
            if v.get("items").map(|i| i.is_array()).unwrap_or(false) {
                out.state = db::kv_put(c, "state", &v.to_string()).is_ok();
            }
        }
    }
    // price history (poe2scout) and GGG's hourly data
    if let Some(v) = read_json(&p.data.join("trends.json")) {
        if v.get("v").and_then(|x| x.as_i64()) == Some(3) {
            out.trends = db::kv_put(c, "trends", &v.to_string()).is_ok();
        }
    }
    if let Some(v) = read_json(&p.data.join("ggg.json")) {
        out.gg = db::kv_put(c, "gg", &v.to_string()).is_ok();
    }
    if let Some(v) = read_json(&p.data.join("ggg-ids.json")) {
        let _ = db::kv_put(c, "ggids", &v.to_string());
    }
    // your own readings, one per line
    if let Ok(s) = fs::read_to_string(p.data.join("scans.jsonl")) {
        let mut list = vec![];
        for ln in s.lines() {
            let Ok(e) = serde_json::from_str::<serde_json::Value>(ln.trim()) else {
                continue;
            };
            let (Some(t), Some(w), Some(h)) = (
                e.get("t").and_then(|x| x.as_i64()),
                e.get("want").and_then(|x| x.as_str()),
                e.get("have").and_then(|x| x.as_str()),
            ) else {
                continue;
            };
            if e.get("fail").is_some() {
                continue;
            }
            list.push(db::Reading {
                t,
                want: w.to_string(),
                have: h.to_string(),
                by: String::new(),
                src: "me".into(),
                league: String::new(),
                rec: e.clone(),
            });
        }
        out.readings = db::readings_add(c, &list).unwrap_or(0);
    }
    // 1.0.x's temporary files (downloads it wrote before reading them back)
    for f in [
        "sb-0.json",
        "sb-1.json",
        "sb-2.json",
        "sb-3.json",
        "sb-4.json",
        "sb-5.json",
        "ninja.json",
        "scout.json",
        "ggg-hour.json",
        "base_items.json",
        "ocr-input.png",
        "scanner.ps1",
        "icons.json",
    ] {
        if fs::remove_file(p.data.join(f)).is_ok() {
            out.removed += 1;
        }
    }
    let _ = db::meta_put(c, "imported-1.0", &db::now_ms().to_string());
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn imports_once_and_keeps_originals() {
        let dir = tempfile::tempdir().unwrap();
        let p = Paths::new(dir.path().to_path_buf(), dir.path().join("cache"));
        p.ensure().unwrap();
        fs::write(p.data.join("state.json"), "\u{feff}{\"v\":2,\"items\":[]}").unwrap();
        fs::write(p.data.join("scans.jsonl"), "{\"t\":5,\"want\":\"orb-of-annulment\",\"have\":\"exalted-orb\",\"A\":[[1,2,3]]}\n{\"t\":6,\"fail\":\"x\"}\nnot json\n").unwrap();
        fs::write(p.data.join("sb-0.json"), "[]").unwrap();
        let mut c = db::open(&p.db).unwrap();
        let r = run(&mut c, &p);
        assert!(r.state);
        assert_eq!(r.readings, 1);
        assert_eq!(r.removed, 1);
        assert!(
            p.data.join("state.json").exists(),
            "state.json stays as a backup"
        );
        assert_eq!(run(&mut c, &p).readings, 0, "only once");
    }
    /// A copy of a real 1.0.x folder: PFD_IMPORT_HOME=<folder holding "PoE2 Flip Desk"> cargo test -- --ignored
    #[test]
    #[ignore]
    fn imports_a_real_folder() {
        let home = std::path::PathBuf::from(std::env::var("PFD_IMPORT_HOME").unwrap());
        let p = Paths::new(home.clone(), home.join("cache"));
        let mut c = db::open(&p.db).unwrap();
        let r = run(&mut c, &p);
        eprintln!("{r:?}");
        assert!(r.state && r.trends && r.gg);
        let st: serde_json::Value =
            serde_json::from_str(&db::kv_get(&c, "state").unwrap().unwrap()).unwrap();
        let orig: serde_json::Value = serde_json::from_str(
            fs::read_to_string(p.data.join("state.json"))
                .unwrap()
                .trim_start_matches('\u{feff}'),
        )
        .unwrap();
        assert_eq!(st, orig);
        eprintln!(
            "readings: {}",
            db::readings_list(&c, "", "", 5000).unwrap().len()
        );
    }
}
