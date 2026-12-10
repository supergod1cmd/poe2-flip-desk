//! The websites PoE2 Flip Desk uses, and nothing else. The page names *what* it wants (a poe.ninja
//! overview, a poe2scout history, an hour of GGG data, your Supabase readings); the address is built here
//! from checked parts, so no page can make the app contact another site.
use reqwest::{Client, Method};
use std::time::Duration;

pub const MAX_BODY: usize = 64 * 1024 * 1024;

pub fn client(version: &str) -> Client {
    Client::builder()
        .user_agent(format!("PoE2FlipDesk/{version} (personal desktop tool)"))
        .timeout(Duration::from_secs(60))
        .connect_timeout(Duration::from_secs(15))
        .https_only(true)
        .redirect(reqwest::redirect::Policy::limited(3))
        .build()
        .expect("http client")
}

fn enc(s: &str) -> String {
    url::form_urlencoded::byte_serialize(s.as_bytes()).collect()
}
fn plain(s: &str, max: usize) -> Result<&str, String> {
    if s.is_empty() || s.len() > max || s.chars().any(|c| c.is_control()) {
        return Err("bad name".into());
    }
    Ok(s)
}

pub const NINJA_TYPES: &[&str] = &[
    "Currency",
    "Fragments",
    "Abyss",
    "UncutGems",
    "LineageSupportGems",
    "Essences",
    "SoulCores",
    "Idols",
    "Runes",
    "Ritual",
    "Expedition",
    "Delirium",
    "Breach",
    "Verisium",
];

/// What the page may ask for.
#[derive(serde::Deserialize, Debug)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Source {
    NinjaLeagues,
    NinjaOverview {
        league: String,
        r#type: String,
    },
    ScoutLeagues,
    ScoutCategories {
        league: String,
    },
    ScoutList {
        league: String,
        uniques: bool,
        category: String,
        page: u32,
    },
    ScoutHistory {
        league: String,
        item: String,
    },
    GggHour {
        hour: u64,
    },
    RepoeBaseItems,
}

pub fn url_of(s: &Source) -> Result<String, String> {
    const NINJA: &str = "https://poe.ninja/poe2/api/economy";
    const SCOUT: &str = "https://api.poe2scout.com/poe2";
    Ok(match s {
        Source::NinjaLeagues => format!("{NINJA}/leagues"),
        Source::NinjaOverview { league, r#type } => {
            if !NINJA_TYPES.contains(&r#type.as_str()) {
                return Err("unknown poe.ninja list".into());
            }
            format!(
                "{NINJA}/exchange/current/overview?league={}&type={}",
                enc(plain(league, 80)?),
                r#type
            )
        }
        Source::ScoutLeagues => format!("{SCOUT}/Leagues"),
        Source::ScoutCategories { league } => format!(
            "{SCOUT}/Leagues/{}/Items/Categories",
            enc(plain(league, 80)?)
        ),
        Source::ScoutList {
            league,
            uniques,
            category,
            page,
        } => format!(
            "{SCOUT}/Leagues/{}/{}/ByCategory?category={}&page={}&perPage=200",
            enc(plain(league, 80)?),
            if *uniques { "Uniques" } else { "Currencies" },
            enc(plain(category, 80)?),
            page.clamp(&1, &500)
        ),
        Source::ScoutHistory { league, item } => {
            if item.is_empty() || item.len() > 12 || !item.bytes().all(|b| b.is_ascii_digit()) {
                return Err("bad item".into());
            }
            format!(
                "{SCOUT}/Leagues/{}/Items/{item}/DailyStatsHistory?dayCount=500",
                enc(plain(league, 80)?)
            )
        }
        Source::GggHour { hour } => {
            if *hour < 1_600_000_000 || *hour > 4_000_000_000 || hour % 3600 != 0 {
                return Err("bad hour".into());
            }
            format!("https://web.poecdn.com/api/currency-exchange/poe2/{hour}")
        }
        Source::RepoeBaseItems => "https://repoe-fork.github.io/poe2/base_items.min.json".into(),
    })
}

/// A contact address the poe2scout team asked for, if you gave one (letters, digits and @.+-_ only).
pub fn contact(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_ascii_alphanumeric() || "@.+-_ #:".contains(*c))
        .take(60)
        .collect()
}

pub async fn get_text(c: &Client, url: &str, ua_extra: &str) -> Result<String, String> {
    let mut rq = c.get(url).header("Accept", "application/json");
    if !ua_extra.is_empty() {
        rq = rq.header(
            "User-Agent",
            format!("PoE2FlipDesk/1.1 (personal desktop tool; contact: {ua_extra})"),
        );
    }
    let r = rq.send().await.map_err(|e| short(&e))?;
    let code = r.status();
    let b = read_capped(r).await?;
    if !code.is_success() {
        return Err(format!("HTTP {}", code.as_u16()));
    }
    String::from_utf8(b).map_err(|_| "not text".into())
}

async fn read_capped(mut r: reqwest::Response) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    while let Some(ch) = r.chunk().await.map_err(|e| short(&e))? {
        if out.len() + ch.len() > MAX_BODY {
            return Err("answer too large".into());
        }
        out.extend_from_slice(&ch);
    }
    Ok(out)
}
fn short(e: &reqwest::Error) -> String {
    if e.is_timeout() {
        "no answer (timed out)".into()
    } else if e.is_connect() {
        "could not connect".into()
    } else {
        e.to_string().chars().take(200).collect()
    }
}

// ---- your group's Supabase project ----
/// https://<project>.supabase.co only.
pub fn supabase_base(u: &str) -> Result<String, String> {
    let u = u.trim().trim_end_matches('/').trim_end_matches("/rest/v1");
    let host = u
        .strip_prefix("https://")
        .ok_or("the project address must start with https://")?;
    let sub = host
        .strip_suffix(".supabase.co")
        .ok_or("the project address must end in .supabase.co")?;
    let ok = sub.len() >= 3
        && sub.len() <= 63
        && sub
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        && !sub.starts_with('-');
    if !ok {
        return Err("that is not a Supabase project address".into());
    }
    Ok(format!("https://{sub}.supabase.co"))
}
/// The publishable key only (or a legacy anon JWT); the secret key is refused.
pub fn supabase_key(k: &str) -> Result<&str, String> {
    let k = k.trim();
    if k.starts_with("sb_secret_") {
        return Err("that is the secret key: it must never leave Supabase".into());
    }
    let pub_ok = k.starts_with("sb_publishable_")
        && k.len() < 200
        && k.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-');
    let jwt_ok = k.starts_with("eyJ")
        && k.len() < 2000
        && k.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b));
    if !(pub_ok || jwt_ok) {
        return Err("that does not look like a publishable key".into());
    }
    Ok(k)
}
/// The readings table only: `readings?...` with PostgREST's own characters.
pub fn supabase_path(p: &str) -> Result<&str, String> {
    let ok = (p == "readings" || p.starts_with("readings?"))
        && p.len() < 600
        && p.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"?&=.,_-%:".contains(&b));
    if ok {
        Ok(p)
    } else {
        Err("only the readings table can be used".into())
    }
}

#[derive(serde::Serialize)]
pub struct SbAnswer {
    pub code: u16,
    pub text: String,
}
pub async fn supabase(
    c: &Client,
    url: &str,
    key: &str,
    method: &str,
    path: &str,
    body: Option<String>,
) -> Result<SbAnswer, String> {
    let base = supabase_base(url)?;
    let key = supabase_key(key)?;
    let path = supabase_path(path)?;
    let m = match method {
        "GET" => Method::GET,
        "POST" => Method::POST,
        _ => return Err("only reading and adding are allowed".into()),
    };
    let mut rq = c
        .request(m.clone(), format!("{base}/rest/v1/{path}"))
        .header("apikey", key)
        .header("Accept", "application/json");
    if key.starts_with("eyJ") {
        rq = rq.header("Authorization", format!("Bearer {key}"));
    }
    if m == Method::POST {
        let b = body.unwrap_or_default();
        if b.len() > 5_000_000 {
            return Err("too much to send".into());
        }
        serde_json::from_str::<serde_json::Value>(&b).map_err(|_| "not JSON")?;
        rq = rq
            .header("Content-Type", "application/json")
            .header("Prefer", "return=minimal")
            .body(b);
    }
    let r = match rq.send().await {
        Ok(r) => r,
        Err(_) => {
            return Ok(SbAnswer {
                code: 0,
                text: String::new(),
            })
        }
    };
    let code = r.status().as_u16();
    let b = read_capped(r).await?;
    Ok(SbAnswer {
        code,
        text: String::from_utf8_lossy(&b).into_owned(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn addresses_are_built_here() {
        assert_eq!(
            url_of(&Source::NinjaLeagues).unwrap(),
            "https://poe.ninja/poe2/api/economy/leagues"
        );
        let u = url_of(&Source::NinjaOverview {
            league: "Rise of the Abyssal".into(),
            r#type: "Currency".into(),
        })
        .unwrap();
        assert_eq!(u, "https://poe.ninja/poe2/api/economy/exchange/current/overview?league=Rise+of+the+Abyssal&type=Currency");
        assert!(url_of(&Source::NinjaOverview {
            league: "x".into(),
            r#type: "../evil".into()
        })
        .is_err());
        let h = url_of(&Source::ScoutHistory {
            league: "A&b=c".into(),
            item: "291".into(),
        })
        .unwrap();
        assert!(h.starts_with("https://api.poe2scout.com/poe2/Leagues/A%26b%3Dc/Items/291/"));
        assert!(url_of(&Source::ScoutHistory {
            league: "x".into(),
            item: "1/../../x".into()
        })
        .is_err());
        assert!(
            url_of(&Source::GggHour {
                hour: 1_796_800_000
            })
            .is_err(),
            "whole hours only"
        );
        assert!(url_of(&Source::GggHour {
            hour: 1_796_799_600
        })
        .is_ok());
    }
    #[test]
    fn supabase_rules() {
        assert_eq!(
            supabase_base("https://abcd1234.supabase.co/").unwrap(),
            "https://abcd1234.supabase.co"
        );
        assert!(supabase_base("https://evil.example").is_err());
        assert!(supabase_base("https://x.supabase.co.evil.example").is_err());
        assert!(supabase_base("http://abcd1234.supabase.co").is_err());
        assert!(supabase_key("sb_secret_abc").is_err());
        assert!(supabase_key("sb_publishable_abc-1").is_ok());
        assert!(supabase_key("sb_publishable_a\r\nX: y").is_err());
        assert!(
            supabase_path("readings?select=id,player,rec&id=gt.5&order=id.asc&limit=1000").is_ok()
        );
        assert!(supabase_path("users?select=*").is_err());
        assert!(supabase_path("readings/../rpc/x").is_err());
    }
}
