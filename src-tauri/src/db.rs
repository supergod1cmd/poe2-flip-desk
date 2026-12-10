//! The database (SQLite, `<data>\flipdesk.db`):
//! - `kv`: your desk (the saved state) and the cached downloads (price history, GGG hourly data);
//! - `readings`: every confirmed reading, yours and your friends', kept for good (append-only).
use rusqlite::{params, Connection, OptionalExtension};
use std::path::Path;

pub const MAX_JSON: usize = 64 * 1024 * 1024;
/// The only keys the page may read or write.
pub const KV_KEYS: &[&str] = &["state", "trends", "gg", "ggids"];

pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let c = Connection::open(path)?;
    c.execute_batch(
        "PRAGMA journal_mode=WAL;
         PRAGMA synchronous=NORMAL;
         PRAGMA foreign_keys=ON;
         CREATE TABLE IF NOT EXISTS kv (
           key TEXT PRIMARY KEY,
           json TEXT NOT NULL,
           t INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS readings (
           id INTEGER PRIMARY KEY,
           t INTEGER NOT NULL,
           want TEXT NOT NULL,
           have TEXT NOT NULL,
           by TEXT NOT NULL DEFAULT '',
           src TEXT NOT NULL,
           league TEXT NOT NULL DEFAULT '',
           rec TEXT NOT NULL
         );
         CREATE INDEX IF NOT EXISTS readings_market ON readings (want, have, t);
         CREATE INDEX IF NOT EXISTS readings_t ON readings (t);
         CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
         CREATE TABLE IF NOT EXISTS backups (t INTEGER PRIMARY KEY, json TEXT NOT NULL);",
    )?;
    Ok(c)
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn kv_get(c: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    c.query_row("SELECT json FROM kv WHERE key = ?1", params![key], |r| {
        r.get(0)
    })
    .optional()
}
pub fn kv_put(c: &Connection, key: &str, json: &str) -> rusqlite::Result<()> {
    c.execute(
        "INSERT INTO kv (key, json, t) VALUES (?1, ?2, ?3)
         ON CONFLICT(key) DO UPDATE SET json = excluded.json, t = excluded.t",
        params![key, json, now_ms()],
    )?;
    Ok(())
}
/// Saves the desk. Every 6 hours the desk it replaces is kept as a backup (the newest 10 are kept).
pub fn state_save(c: &mut Connection, json: &str) -> rusqlite::Result<()> {
    let tx = c.transaction()?;
    let now = now_ms();
    let last: Option<i64> = tx.query_row("SELECT MAX(t) FROM backups", [], |r| r.get(0))?;
    if last.map(|t| now - t > 6 * 3600 * 1000).unwrap_or(true) {
        if let Some(prev) = kv_get(&tx, "state")? {
            tx.execute(
                "INSERT OR REPLACE INTO backups (t, json) VALUES (?1, ?2)",
                params![now, prev],
            )?;
            tx.execute("DELETE FROM backups WHERE t NOT IN (SELECT t FROM backups ORDER BY t DESC LIMIT 10)", [])?;
        }
    }
    kv_put(&tx, "state", json)?;
    tx.commit()
}

pub fn meta_get(c: &Connection, k: &str) -> rusqlite::Result<Option<String>> {
    c.query_row("SELECT v FROM meta WHERE k = ?1", params![k], |r| r.get(0))
        .optional()
}
pub fn meta_put(c: &Connection, k: &str, v: &str) -> rusqlite::Result<()> {
    c.execute(
        "INSERT INTO meta (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = excluded.v",
        params![k, v],
    )?;
    Ok(())
}

#[derive(serde::Deserialize, serde::Serialize, Debug, Clone)]
pub struct Reading {
    pub t: i64,
    pub want: String,
    pub have: String,
    #[serde(default)]
    pub by: String,
    /// "me" or "friend"
    pub src: String,
    #[serde(default)]
    pub league: String,
    /// the reading itself (both lists, Market Ratio), as JSON
    pub rec: serde_json::Value,
}

fn id_ok(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 80
        && s.bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

/// Adds readings to the log. Ids must be plain item ids; text fields are capped.
pub fn readings_add(c: &mut Connection, list: &[Reading]) -> Result<usize, String> {
    let tx = c.transaction().map_err(|e| e.to_string())?;
    let mut n = 0;
    for r in list {
        if !id_ok(&r.want) || !id_ok(&r.have) || !(r.src == "me" || r.src == "friend") || r.t <= 0 {
            continue;
        }
        let rec = serde_json::to_string(&r.rec).map_err(|e| e.to_string())?;
        if rec.len() > 16_000 {
            continue;
        }
        let by: String = r.by.chars().take(40).collect();
        let league: String = r.league.chars().take(60).collect();
        tx.execute(
            "INSERT INTO readings (t, want, have, by, src, league, rec) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![r.t, r.want, r.have, by, r.src, league, rec],
        )
        .map_err(|e| e.to_string())?;
        n += 1;
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(n)
}

/// Readings of one market (newest first), or of every market when want/have are empty.
pub fn readings_list(
    c: &Connection,
    want: &str,
    have: &str,
    limit: u32,
) -> rusqlite::Result<Vec<Reading>> {
    let lim = limit.clamp(1, 5000);
    let mut out = vec![];
    let map = |r: &rusqlite::Row| -> rusqlite::Result<Reading> {
        let rec: String = r.get(6)?;
        Ok(Reading {
            t: r.get(0)?,
            want: r.get(1)?,
            have: r.get(2)?,
            by: r.get(3)?,
            src: r.get(4)?,
            league: r.get(5)?,
            rec: serde_json::from_str(&rec).unwrap_or(serde_json::Value::Null),
        })
    };
    if want.is_empty() {
        let mut q = c.prepare(
            "SELECT t, want, have, by, src, league, rec FROM readings ORDER BY t DESC LIMIT ?1",
        )?;
        for r in q.query_map(params![lim], map)? {
            out.push(r?);
        }
    } else {
        let mut q = c.prepare(
            "SELECT t, want, have, by, src, league, rec FROM readings
             WHERE (want = ?1 AND have = ?2) OR (want = ?2 AND have = ?1) ORDER BY t DESC LIMIT ?3",
        )?;
        for r in q.query_map(params![want, have, lim], map)? {
            out.push(r?);
        }
    }
    Ok(out)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn kv_and_readings() {
        let dir = tempfile::tempdir().unwrap();
        let mut c = open(&dir.path().join("t.db")).unwrap();
        assert_eq!(kv_get(&c, "state").unwrap(), None);
        kv_put(&c, "state", "{\"v\":2}").unwrap();
        kv_put(&c, "state", "{\"v\":3}").unwrap();
        assert_eq!(kv_get(&c, "state").unwrap().as_deref(), Some("{\"v\":3}"));
        state_save(&mut c, "{\"v\":4}").unwrap();
        state_save(&mut c, "{\"v\":5}").unwrap();
        let b: Vec<String> = c
            .prepare("SELECT json FROM backups")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .map(|r| r.unwrap())
            .collect();
        assert_eq!(
            b,
            vec!["{\"v\":3}".to_string()],
            "one backup per 6 hours, of the desk being replaced"
        );
        let r = |want: &str, src: &str| Reading {
            t: 5,
            want: want.into(),
            have: "exalted-orb".into(),
            by: "x".repeat(100),
            src: src.into(),
            league: String::new(),
            rec: serde_json::json!({"A": [[1, 2, 3]]}),
        };
        let n = readings_add(
            &mut c,
            &[
                r("orb-of-annulment", "me"),
                r("bad id\"", "me"),
                r("chaos-orb", "evil"),
            ],
        )
        .unwrap();
        assert_eq!(n, 1, "bad ids and sources are skipped");
        let l = readings_list(&c, "exalted-orb", "orb-of-annulment", 10).unwrap();
        assert_eq!(l.len(), 1);
        assert_eq!(l[0].by.len(), 40);
    }
}
