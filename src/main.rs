//! Ktube — local-first YouTube desk player.
//!
//! Lawful by design:
//! - Playback is the OFFICIAL YouTube embed (youtube-nocookie.com/embed)
//!   driven by the official IFrame Player API. Ads / Premium follow the
//!   viewer's own YouTube account. No ad-blocking, no stream scraping,
//!   no downloading, no fake Premium.
//! - Everything else (library, queue, timestamp notes, history) is
//!   local data in one JSON file on this machine.
//!
//! Std-only Rust: no crates, builds offline, one small binary.

use std::env;
use std::fs;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime};

// Minified + gzipped at build time by build.rs (source stays readable).
mod assets { include!(concat!(env!("OUT_DIR"), "/assets.rs")); }
use assets::*;
const DEFAULT_STATE: &str = r#"{"library":[],"queue":[],"history":[],"notes":{},
"subscriptions":[],"feedCache":[],"metadata":{},"settings":{"autoplayNext":true,"apiKey":"","theme":"dark","cacheQuotaMb":256,"smartRecommend":true}}"#;
const MANIFEST: &str = r##"{"name":"Ktube","short_name":"Ktube","start_url":"/",
"display":"standalone","background_color":"#0f1115","theme_color":"#0f1115",
"icons":[{"src":"/logo.svg","sizes":"any","type":"image/svg+xml"}]}"##;
const MAX_BODY: usize = 4 * 1024 * 1024;

struct Config {
    port: u16,
    data_path: PathBuf,
    open_browser: bool,
}

fn parse_args() -> Config {
    let mut port: u16 = 8791;
    let mut data_path: Option<PathBuf> = env::var_os("KTUBE_DATA").map(PathBuf::from);
    let mut open_browser = true;
    let args: Vec<String> = env::args().skip(1).collect();
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--port" => {
                if let Some(v) = args.get(i + 1) {
                    port = v.parse().unwrap_or(port);
                    i += 1;
                }
            }
            "--data" => {
                if let Some(v) = args.get(i + 1) {
                    data_path = Some(PathBuf::from(v));
                    i += 1;
                }
            }
            "--no-open" => open_browser = false,
            "--help" | "-h" => {
                println!(
                    "Ktube — local YouTube desk player (official embed)\n\n\
                     Usage: ktube [--port 8791] [--data path/to/data.json] [--no-open]\n\
                     Env:   KTUBE_DATA=path/to/data.json\n\
                     Opens http://127.0.0.1:<port>/ in your browser. Ctrl+C to stop."
                );
                std::process::exit(0);
            }
            other => eprintln!("unknown argument: {other} (try --help)"),
        }
        i += 1;
    }
    let data_path = data_path.unwrap_or_else(default_data_path);
    Config { port, data_path, open_browser }
}

/// Data lives next to the executable when possible so the app is portable
/// (copy the folder, keep your library). Falls back to the current dir.
fn default_data_path() -> PathBuf {
    if let Ok(exe) = env::current_exe() {
        if let Some(dir) = exe.parent() {
            // During `cargo run` the exe is in target/debug — keep dev data
            // in the project root instead of burying it in target/.
            let s = dir.to_string_lossy();
            if s.contains("target") {
                if let Ok(cwd) = env::current_dir() {
                    return cwd.join("data").join("ktube.json");
                }
            }
            return dir.join("data").join("ktube.json");
        }
    }
    PathBuf::from("data").join("ktube.json")
}

fn load_state(path: &Path) -> String {
    match fs::read_to_string(path) {
        Ok(s) if s.trim_start().starts_with('{') => s,
        _ => DEFAULT_STATE.to_string(),
    }
}

fn save_state(path: &Path, body: &str) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    // Atomic-ish write: tmp file in same dir, then rename over.
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, body)?;
    fs::rename(&tmp, path)
}

/// Extract an 11-char YouTube video id from a URL or bare id.
/// Accepts watch / youtu.be / shorts / live / embed / music links.
pub fn parse_youtube_id(input: &str) -> Option<String> {
    let s = input.trim();
    let is_id = |v: &str| {
        v.len() == 11
            && v.chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    };
    if is_id(s) {
        return Some(s.to_string());
    }
    // Query param v=
    for part in s.split(['?', '&', '#']) {
        if let Some(v) = part.strip_prefix("v=") {
            let cand: String = v.chars().take(11).collect();
            if is_id(&cand) {
                return Some(cand);
            }
        }
    }
    // Path forms: /shorts/ID /live/ID /embed/ID /v/ID youtu.be/ID
    for marker in ["/shorts/", "/live/", "/embed/", "/v/", "youtu.be/"] {
        if let Some(pos) = s.find(marker) {
            let rest = &s[pos + marker.len()..];
            let cand: String = rest
                .chars()
                .take_while(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
                .take(11)
                .collect();
            if is_id(&cand) {
                return Some(cand);
            }
        }
    }
    None
}

fn open_browser(url: &str) {
    #[cfg(target_os = "windows")]
    let _ = Command::new("cmd").args(["/C", "start", "", url]).spawn();
    #[cfg(target_os = "macos")]
    let _ = Command::new("open").arg(url).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let _ = Command::new("xdg-open").arg(url).spawn();
}

struct Resp<'a> {
    status: &'a str,
    ctype: &'a str,
    body: &'a [u8],
    cache: &'a str,
    etag: Option<&'a str>,
    gzip_body: Option<&'a [u8]>,
    extra: &'a str,
}
impl<'a> Resp<'a> {
    fn new(status: &'a str, ctype: &'a str, body: &'a [u8]) -> Self {
        Self { status, ctype, body, cache: "no-store", etag: None, gzip_body: None, extra: "" }
    }
}
fn header_val<'a>(head: &'a str, name: &str) -> Option<&'a str> {
    head.lines().skip(1).find_map(|l| {
        let (k, v) = l.split_once(':')?;
        if k.trim().eq_ignore_ascii_case(name) { Some(v.trim()) } else { None }
    })
}
fn respond(stream: &mut TcpStream, req_head: &str, keep_alive: bool, r: Resp) {
    if let Some(etag) = r.etag {
        if header_val(req_head, "if-none-match") == Some(etag) {
            let head = format!(
                "HTTP/1.1 304 Not Modified\r\nETag: {etag}\r\nCache-Control: {}\r\n\
                 X-Content-Type-Options: nosniff\r\nConnection: {}\r\n\r\n",
                r.cache, if keep_alive { "keep-alive" } else { "close" });
            let _ = stream.write_all(head.as_bytes());
            let _ = stream.flush();
            return;
        }
    }
    let accepts_gzip = header_val(req_head, "accept-encoding")
        .map(|v| v.split(',').any(|t| t.trim().starts_with("gzip")))
        .unwrap_or(false);
    let (body, encoding) = match (accepts_gzip, r.gzip_body) {
        (true, Some(gz)) if gz.len() < r.body.len() => (gz, "Content-Encoding: gzip\r\nVary: Accept-Encoding\r\n"),
        _ => (r.body, ""),
    };
    let etag_line = r.etag.map(|e| format!("ETag: {e}\r\n")).unwrap_or_default();
    let head = format!(
        "HTTP/1.1 {}\r\nContent-Type: {}\r\nContent-Length: {}\r\n\
         Cache-Control: {}\r\n{etag_line}{encoding}{}\
         X-Content-Type-Options: nosniff\r\nConnection: {}\r\n\r\n",
        r.status, r.ctype, body.len(), r.cache, r.extra,
        if keep_alive { "keep-alive" } else { "close" }
    );
    let _ = stream.write_all(head.as_bytes());
    let _ = stream.write_all(body);
    let _ = stream.flush();
}
fn asset_resp<'a>(ctype: &'a str, body: &'a str, gz: &'a [u8], etag: &'a str, versioned: bool) -> Resp<'a> {
    let mut r = Resp::new("200 OK", ctype, body.as_bytes());
    r.cache = if versioned { "public, max-age=31536000, immutable" } else { "public, max-age=0, must-revalidate" };
    r.etag = Some(etag);
    r.gzip_body = Some(gz);
    r
}

fn handle(mut stream: TcpStream, data_path: Arc<PathBuf>, lock: Arc<Mutex<()>>) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
    let _ = stream.set_nodelay(true);
    let mut buf: Vec<u8> = Vec::with_capacity(8192);
    let mut chunk = [0u8; 8192];
    // HTTP/1.1 keep-alive: one connection serves many local requests
    // (shell + dozens of thumbnails) instead of a TCP handshake each.
    'conn: loop {
        let header_end = loop {
            if let Some(pos) = find_subslice(&buf, b"\r\n\r\n") { break pos + 4; }
            match stream.read(&mut chunk) {
                Ok(0) => return,
                Ok(n) => {
                    buf.extend_from_slice(&chunk[..n]);
                    if buf.len() > 64 * 1024 { return; }
                }
                Err(_) => return,
            }
        };
        let head = String::from_utf8_lossy(&buf[..header_end]).to_string();
        let mut parts = head.split_whitespace();
        let method = parts.next().unwrap_or("").to_string();
        let raw_path = parts.next().unwrap_or("/").to_string();
        let version = parts.next().unwrap_or("HTTP/1.1").to_string();
        let (path, query) = match raw_path.split_once('?') {
            Some((p, q)) => (p.to_string(), q.to_string()),
            None => (raw_path.clone(), String::new()),
        };
        let content_length: usize = header_val(&head, "content-length")
            .and_then(|v| v.parse().ok()).unwrap_or(0);
        let conn_hdr = header_val(&head, "connection").unwrap_or("").to_ascii_lowercase();
        let keep_alive = if version == "HTTP/1.0" {
            conn_hdr.contains("keep-alive")
        } else {
            !conn_hdr.contains("close")
        };
        // Read the exact body, keeping any pipelined bytes for the next request.
        while buf.len() < header_end + content_length {
            match stream.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => buf.extend_from_slice(&chunk[..n]),
                Err(_) => break,
            }
            if buf.len() > header_end + MAX_BODY { break; }
        }
        let body_end = (header_end + content_length).min(buf.len());
        let req_body: Vec<u8> = buf[header_end..body_end].to_vec();
        buf.drain(..body_end);
        let versioned = query.contains("v=");
        let cache_dir = data_path.parent().map(|d| d.join("cache"))
            .unwrap_or_else(|| PathBuf::from("cache"));

        match (method.as_str(), path.as_str()) {
            ("GET", "/") | ("GET", "/index.html") => {
                let mut r = asset_resp("text/html; charset=utf-8", INDEX_HTML, INDEX_HTML_GZ, INDEX_HTML_ETAG, false);
                r.cache = "public, max-age=0, must-revalidate";
                respond(&mut stream, &head, keep_alive, r);
            }
            ("GET", "/app.js") => respond(&mut stream, &head, keep_alive,
                asset_resp("text/javascript; charset=utf-8", APP_JS, APP_JS_GZ, APP_JS_ETAG, versioned)),
            ("GET", "/style.css") => respond(&mut stream, &head, keep_alive,
                asset_resp("text/css; charset=utf-8", STYLE_CSS, STYLE_CSS_GZ, STYLE_CSS_ETAG, versioned)),
            ("GET", "/logo.svg") | ("GET", "/favicon.svg") => respond(&mut stream, &head, keep_alive,
                asset_resp("image/svg+xml", LOGO_SVG, LOGO_SVG_GZ, LOGO_SVG_ETAG, versioned)),
            ("GET", "/manifest.webmanifest") => {
                let mut r = Resp::new("200 OK", "application/manifest+json", MANIFEST.as_bytes());
                r.cache = "public, max-age=86400";
                respond(&mut stream, &head, keep_alive, r);
            }
            ("GET", "/api/state") => {
                let _g = lock.lock().unwrap();
                let state = load_state(&data_path);
                respond(&mut stream, &head, keep_alive,
                    Resp::new("200 OK", "application/json", state.as_bytes()));
            }
            ("GET", "/api/health") => respond(&mut stream, &head, keep_alive,
                Resp::new("200 OK", "application/json", br#"{"ok":true,"app":"ktube"}"#)),
            ("POST", "/api/state") => {
                if content_length == 0 || content_length > MAX_BODY {
                    respond(&mut stream, &head, keep_alive,
                        Resp::new("413 Payload Too Large", "application/json", br#"{"ok":false}"#));
                } else {
                    let text = String::from_utf8_lossy(&req_body).to_string();
                    if !text.trim_start().starts_with('{') {
                        respond(&mut stream, &head, keep_alive,
                            Resp::new("400 Bad Request", "application/json", br#"{"ok":false}"#));
                    } else {
                        let _g = lock.lock().unwrap();
                        match save_state(&data_path, &text) {
                            Ok(()) => respond(&mut stream, &head, keep_alive,
                                Resp::new("200 OK", "application/json", br#"{"ok":true}"#)),
                            Err(e) => {
                                eprintln!("save failed: {e}");
                                respond(&mut stream, &head, keep_alive,
                                    Resp::new("500 Internal Server Error", "application/json", br#"{"ok":false}"#));
                            }
                        }
                    }
                }
            }
            ("POST", "/api/parse") => {
                let text = String::from_utf8_lossy(&req_body);
                match parse_youtube_id(&text) {
                    Some(id) => {
                        let out = format!(r#"{{"id":"{id}"}}"#);
                        respond(&mut stream, &head, keep_alive,
                            Resp::new("200 OK", "application/json", out.as_bytes()));
                    }
                    None => respond(&mut stream, &head, keep_alive,
                        Resp::new("200 OK", "application/json", br#"{"id":null}"#)),
                }
            }
            ("GET", "/api/oembed") => {
                let id = query_param(&query, "id").unwrap_or_default();
                if !is_video_id(&id) {
                    respond(&mut stream, &head, keep_alive,
                        Resp::new("400 Bad Request", "application/json", br#"{"ok":false}"#));
                } else {
                    let url = format!(
                        "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={id}&format=json");
                    cached(&mut stream, &head, keep_alive, &cache_dir,
                        &format!("oembed-{id}.json"), &url, 7 * 86400, cache_quota_bytes(&data_path),
                        "application/json", "public, max-age=3600");
                }
            }
            ("GET", "/api/thumb") => {
                let id = query_param(&query, "id").unwrap_or_default();
                if !is_video_id(&id) {
                    respond(&mut stream, &head, keep_alive,
                        Resp::new("400 Bad Request", "application/json", br#"{"ok":false}"#));
                } else {
                    // mq = 320x180 for cards (much lighter), hq = 480x360 on demand.
                    let q = if query_param(&query, "q").as_deref() == Some("hq") { "hq" } else { "mq" };
                    let url = format!("https://i.ytimg.com/vi/{id}/{q}default.jpg");
                    cached(&mut stream, &head, keep_alive, &cache_dir,
                        &format!("thumb-{id}-{q}.jpg"), &url, 30 * 86400, cache_quota_bytes(&data_path),
                        "image/jpeg", "public, max-age=86400, immutable");
                }
            }
            ("GET", "/api/feed") => {
                let cid = query_param(&query, "channel_id").unwrap_or_default();
                if !is_channel_id(&cid) {
                    respond(&mut stream, &head, keep_alive,
                        Resp::new("400 Bad Request", "application/json", br#"{"ok":false}"#));
                } else {
                    let url = format!("https://www.youtube.com/feeds/videos.xml?channel_id={cid}");
                    cached(&mut stream, &head, keep_alive, &cache_dir,
                        &format!("feed-{cid}.xml"), &url, 900, cache_quota_bytes(&data_path),
                        "application/atom+xml; charset=utf-8", "public, max-age=300");
                }
            }
            ("GET", "/api/cache") => {
                let quota = cache_quota_bytes(&data_path);
                let out = cache_stats_json(&cache_dir, quota);
                respond(&mut stream, &head, keep_alive,
                    Resp::new("200 OK", "application/json", out.as_bytes()));
            }
            ("POST", "/api/cache/clear") => {
                let removed = clear_cache(&cache_dir);
                let quota = cache_quota_bytes(&data_path);
                let out = format!(r#"{{"ok":true,"removed":{},"stats":{}}}"#, removed, cache_stats_json(&cache_dir, quota));
                respond(&mut stream, &head, keep_alive,
                    Resp::new("200 OK", "application/json", out.as_bytes()));
            }
            ("POST", "/api/cache/prune") => {
                let quota_mb = query_param(&query, "quota_mb")
                    .and_then(|v| v.parse::<u64>().ok())
                    .map(|mb| mb.clamp(16, 8192))
                    .unwrap_or_else(|| cache_quota_bytes(&data_path) / (1024 * 1024));
                let quota = quota_mb * 1024 * 1024;
                let removed = prune_cache(&cache_dir, quota, None);
                let out = format!(r#"{{"ok":true,"removed":{},"stats":{}}}"#, removed, cache_stats_json(&cache_dir, quota));
                respond(&mut stream, &head, keep_alive,
                    Resp::new("200 OK", "application/json", out.as_bytes()));
            }
            _ => respond(&mut stream, &head, keep_alive,
                Resp::new("404 Not Found", "text/plain", b"not found")),
        }
        if !keep_alive { break 'conn; }
    }
}

/// Serve an allowlisted official-metadata URL through a local disk cache:
/// fresh hit = no network; expired = refetch; fetch failure = stale copy.
fn cached(stream: &mut TcpStream, head: &str, keep_alive: bool, cache_dir: &Path,
          file: &str, url: &str, ttl_secs: u64, quota: u64, ctype: &str, cache_hdr: &str) {
    let path = cache_dir.join(file);
    let age = fs::metadata(&path).ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| SystemTime::now().duration_since(t).ok())
        .map(|d| d.as_secs());
    let (body, state) = match age {
        Some(a) if a < ttl_secs => match fs::read(&path) {
            Ok(b) if !b.is_empty() => (b, "HIT"),
            _ => match fetch_allowlisted(url) {
                Some(b) => { store_cache(&path, &b, cache_dir, quota); (b, "MISS") }
                None => (Vec::new(), "ERR"),
            },
        },
        _ => match fetch_allowlisted(url) {
            Some(b) => { store_cache(&path, &b, cache_dir, quota); (b, "MISS") }
            None => match fs::read(&path) {
                Ok(b) if !b.is_empty() => (b, "STALE"),
                _ => (Vec::new(), "ERR"),
            },
        },
    };
    if body.is_empty() {
        respond(stream, head, keep_alive,
            Resp::new("502 Bad Gateway", "application/json", br#"{"ok":false}"#));
        return;
    }
    let etag = format!("\"{:016x}\"", fnv1a(&body));
    let extra = format!("X-Ktube-Cache: {state}\r\n");
    let mut r = Resp::new("200 OK", ctype, &body);
    r.cache = cache_hdr;
    r.etag = Some(&etag);
    r.extra = &extra;
    respond(stream, head, keep_alive, r);
}

fn store_cache(path: &Path, body: &[u8], cache_dir: &Path, quota: u64) {
    if let Some(dir) = path.parent() { let _ = fs::create_dir_all(dir); }
    let tmp = path.with_extension("tmp");
    if fs::write(&tmp, body).is_ok() && fs::rename(&tmp, path).is_ok() {
        prune_cache(cache_dir, quota, Some(path));
    }
}

/// Cache quota lives in the local state JSON settings.cacheQuotaMb.
/// Parsed deliberately without a JSON crate (std-only binary); clamped so a
/// hand-edited file cannot request an unbounded or uselessly tiny cache.
fn cache_quota_bytes(data_path: &Path) -> u64 {
    let state = load_state(data_path);
    parse_cache_quota_mb(&state) * 1024 * 1024
}
fn parse_cache_quota_mb(state: &str) -> u64 {
    let Some(pos) = state.find("\"cacheQuotaMb\"") else { return 256 };
    let rest = &state[pos + 14..];
    let Some(colon) = rest.find(':') else { return 256 };
    let digits: String = rest[colon + 1..].chars()
        .skip_while(|c| c.is_whitespace())
        .take_while(|c| c.is_ascii_digit())
        .collect();
    digits.parse::<u64>().unwrap_or(256).clamp(16, 8192)
}
struct CacheEntry { path: PathBuf, bytes: u64, modified: SystemTime, kind: &'static str }
fn cache_entries(cache_dir: &Path) -> Vec<CacheEntry> {
    let mut out = Vec::new();
    let Ok(rd) = fs::read_dir(cache_dir) else { return out };
    for e in rd.flatten() {
        let path = e.path();
        let name = e.file_name().to_string_lossy().to_string();
        if name.ends_with(".tmp") { continue; }
        let Ok(meta) = e.metadata() else { continue };
        if !meta.is_file() { continue; }
        let kind = if name.starts_with("thumb-") { "thumbnails" }
            else if name.starts_with("feed-") { "feeds" }
            else if name.starts_with("oembed-") { "oembed" } else { "other" };
        out.push(CacheEntry { path, bytes: meta.len(),
            modified: meta.modified().unwrap_or(SystemTime::UNIX_EPOCH), kind });
    }
    out
}
fn cache_stats_json(cache_dir: &Path, quota: u64) -> String {
    let entries = cache_entries(cache_dir);
    let total: u64 = entries.iter().map(|e| e.bytes).sum();
    let stat = |kind: &str| {
        let (mut n, mut b) = (0u64, 0u64);
        for e in entries.iter().filter(|e| e.kind == kind) { n += 1; b += e.bytes; }
        format!(r#"{{"files":{},"bytes":{}}}"#, n, b)
    };
    format!(r#"{{"ok":true,"quotaBytes":{},"totalBytes":{},"files":{},"thumbnails":{},"feeds":{},"oembed":{},"other":{}}}"#,
        quota, total, entries.len(), stat("thumbnails"), stat("feeds"), stat("oembed"), stat("other"))
}
/// LRU-ish prune: oldest-modified first until under quota. The just-written
/// file is protected so a single oversized item cannot evict itself.
fn prune_cache(cache_dir: &Path, quota: u64, protect: Option<&Path>) -> usize {
    let mut entries = cache_entries(cache_dir);
    let mut total: u64 = entries.iter().map(|e| e.bytes).sum();
    if total <= quota { return 0; }
    entries.sort_by_key(|e| e.modified);
    let mut removed = 0;
    for e in entries {
        if total <= quota { break; }
        if protect.map(|p| p == e.path.as_path()).unwrap_or(false) { continue; }
        if fs::remove_file(&e.path).is_ok() { total = total.saturating_sub(e.bytes); removed += 1; }
    }
    removed
}
fn clear_cache(cache_dir: &Path) -> usize {
    let mut removed = 0;
    for e in cache_entries(cache_dir) {
        if fs::remove_file(&e.path).is_ok() { removed += 1; }
    }
    removed
}

fn fnv1a(bytes: &[u8]) -> u64 {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for &b in bytes { h ^= b as u64; h = h.wrapping_mul(0x0000_0100_0000_01b3); }
    h
}

fn is_video_id(v: &str) -> bool {
    v.len() == 11 && v.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}
fn is_channel_id(v: &str) -> bool {
    v.len() == 24 && v.starts_with("UC")
        && v.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}
fn query_param(query: &str, key: &str) -> Option<String> {
    query.split('&').find_map(|pair| {
        let (k, v) = pair.split_once('=')?;
        if k == key { Some(v.to_string()) } else { None }
    })
}
/// Fetch one allowlisted official YouTube metadata URL (oEmbed / channel RSS)
/// via the system curl (std has no TLS). URLs are built only from validated
/// ids above — never from arbitrary user input. No cookies, no stream URLs.
fn fetch_allowlisted(url: &str) -> Option<Vec<u8>> {
    let out = Command::new("curl")
        .args(["-fsSL", "--max-time", "12", "-A", "Ktube-local/2.0", url])
        .output()
        .ok()?;
    if out.status.success() && !out.stdout.is_empty() && out.stdout.len() <= 2 * 1024 * 1024 {
        Some(out.stdout)
    } else {
        None
    }
}

fn find_subslice(hay: &[u8], needle: &[u8]) -> Option<usize> {
    hay.windows(needle.len()).position(|w| w == needle)
}

fn main() {
    let cfg = parse_args();
    let listener = match TcpListener::bind(("127.0.0.1", cfg.port)) {
        Ok(l) => l,
        Err(e) => {
            eprintln!("Cannot bind 127.0.0.1:{} — {e}", cfg.port);
            eprintln!("Try another port: ktube --port 8792");
            std::process::exit(1);
        }
    };
    let url = format!("http://127.0.0.1:{}/", cfg.port);
    println!("Ktube local player: {url}");
    println!("Data file: {}", cfg.data_path.display());
    println!("Official YouTube embed — ads/Premium follow your YouTube account.");
    println!("Ctrl+C to stop.");
    if cfg.open_browser {
        open_browser(&url);
    }
    let data_path = Arc::new(cfg.data_path);
    let lock = Arc::new(Mutex::new(()));
    for stream in listener.incoming() {
        match stream {
            Ok(s) => {
                let dp = Arc::clone(&data_path);
                let lk = Arc::clone(&lock);
                thread::spawn(move || handle(s, dp, lk));
            }
            Err(_) => continue,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_watch_url() {
        assert_eq!(
            parse_youtube_id("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s").as_deref(),
            Some("dQw4w9WgXcQ")
        );
    }
    #[test]
    fn parses_short_and_shorts_and_live() {
        assert_eq!(parse_youtube_id("https://youtu.be/dQw4w9WgXcQ?si=x").as_deref(), Some("dQw4w9WgXcQ"));
        assert_eq!(parse_youtube_id("https://www.youtube.com/shorts/dQw4w9WgXcQ").as_deref(), Some("dQw4w9WgXcQ"));
        assert_eq!(parse_youtube_id("https://www.youtube.com/live/dQw4w9WgXcQ").as_deref(), Some("dQw4w9WgXcQ"));
        assert_eq!(parse_youtube_id("https://music.youtube.com/watch?v=dQw4w9WgXcQ").as_deref(), Some("dQw4w9WgXcQ"));
    }
    #[test]
    fn parses_bare_id_and_rejects_junk() {
        assert_eq!(parse_youtube_id("dQw4w9WgXcQ").as_deref(), Some("dQw4w9WgXcQ"));
        assert_eq!(parse_youtube_id("hello world"), None);
        assert_eq!(parse_youtube_id("https://example.com/watch?v=short"), None);
        assert_eq!(parse_youtube_id(""), None);
    }
    #[test]
    fn validators_allowlist_shapes() {
        assert!(is_video_id("dQw4w9WgXcQ"));
        assert!(!is_video_id("../../etc"));
        assert!(is_channel_id("UCxxxxxxxxxxxxxxxxxxxxxx"));
        assert!(!is_channel_id("UCshort"));
        assert_eq!(query_param("id=abc&x=1", "id").as_deref(), Some("abc"));
    }
    #[test]
    fn state_roundtrip() {
        let dir = std::env::temp_dir().join("ktube-test-state");
        let path = dir.join("data.json");
        save_state(&path, r#"{"library":[1]}"#).unwrap();
        assert_eq!(load_state(&path), r#"{"library":[1]}"#);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn cache_quota_parse_and_clamp() {
        assert_eq!(parse_cache_quota_mb(r#"{"settings":{"cacheQuotaMb":128}}"#), 128);
        assert_eq!(parse_cache_quota_mb(r#"{"settings":{}}"#), 256);
        assert_eq!(parse_cache_quota_mb(r#"{"cacheQuotaMb":1}"#), 16);
        assert_eq!(parse_cache_quota_mb(r#"{"cacheQuotaMb":99999}"#), 8192);
    }
    #[test]
    fn cache_prune_and_clear() {
        let dir = std::env::temp_dir().join("ktube-test-cache");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("thumb-a-mq.jpg"), vec![0u8; 100]).unwrap();
        std::thread::sleep(Duration::from_millis(5));
        fs::write(dir.join("feed-x.xml"), vec![0u8; 100]).unwrap();
        assert!(cache_stats_json(&dir, 150).contains("\"totalBytes\":200"));
        assert_eq!(prune_cache(&dir, 150, None), 1);
        assert_eq!(cache_entries(&dir).len(), 1);
        assert_eq!(clear_cache(&dir), 1);
        assert_eq!(cache_entries(&dir).len(), 0);
        let _ = fs::remove_dir_all(&dir);
    }
}
