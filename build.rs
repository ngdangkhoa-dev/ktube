//! Build-time asset pipeline (std-only, no crates):
//! - conservative minify of HTML/CSS/JS source (source files stay readable)
//! - gzip (fixed-Huffman DEFLATE + LZ77) of each asset for Accept-Encoding
//! - content hashes for immutable, versioned asset URLs
use std::env;
use std::fs;
use std::path::PathBuf;

fn hash_hex(bytes: &[u8]) -> String {
    // FNV-1a 64 — cache-busting only, not security.
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for &b in bytes {
        h ^= b as u64;
        h = h.wrapping_mul(0x0000_0100_0000_01b3);
    }
    format!("{h:016x}")
}

fn minify_css(src: &str) -> String {
    // Strip comments, collapse whitespace, drop spaces around punctuation.
    // Never touches '+'/'-' so calc() keeps its required spaces.
    let mut no_comments = String::with_capacity(src.len());
    let mut chars = src.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '/' && chars.peek() == Some(&'*') {
            chars.next();
            let mut prev = '\0';
            for d in chars.by_ref() {
                if prev == '*' && d == '/' { break; }
                prev = d;
            }
            no_comments.push(' ');
        } else {
            no_comments.push(c);
        }
    }
    let mut out = String::with_capacity(no_comments.len());
    let mut last_space = true;
    for c in no_comments.chars() {
        if c.is_whitespace() {
            if !last_space { out.push(' '); last_space = true; }
        } else {
            out.push(c);
            last_space = false;
        }
    }
    let mut out = out.trim().to_string();
    for p in ["{", "}", ":", ";", ",", ">", "~", "(", ")"] {
        out = out.replace(&format!(" {p}"), p).replace(&format!("{p} "), p);
    }
    out.replace(";}", "}")
}

fn minify_html(src: &str) -> String {
    // Strip comments + collapse inter-tag whitespace. Text nodes keep one space.
    let mut s = String::with_capacity(src.len());
    let mut rest = src;
    while let Some(start) = rest.find("<!--") {
        s.push_str(&rest[..start]);
        match rest[start..].find("-->") {
            Some(end) => rest = &rest[start + end + 3..],
            None => { rest = ""; break; }
        }
    }
    s.push_str(rest);
    let mut out = String::with_capacity(s.len());
    let mut last_space = true;
    for c in s.chars() {
        if c.is_whitespace() {
            if !last_space { out.push(' '); last_space = true; }
        } else {
            out.push(c);
            last_space = false;
        }
    }
    out.replace("> <", "><").trim().to_string()
}

fn minify_js(src: &str) -> String {
    // Conservative: drop blank lines, full-line // comments, trailing space,
    // and leading indentation. Newlines stay (ASI-safe); string/template
    // contents on a line are never rewritten.
    let mut out = String::with_capacity(src.len());
    for line in src.lines() {
        let t = line.trim();
        if t.is_empty() || t.starts_with("//") { continue; }
        out.push_str(t);
        out.push('\n');
    }
    out
}

/* ---------------- gzip: fixed-Huffman DEFLATE + greedy LZ77 ---------------- */

struct BitWriter { out: Vec<u8>, acc: u32, nbits: u32 }
impl BitWriter {
    fn new() -> Self { Self { out: Vec::new(), acc: 0, nbits: 0 } }
    fn bits(&mut self, value: u32, n: u32) {
        self.acc |= value << self.nbits;
        self.nbits += n;
        while self.nbits >= 8 {
            self.out.push((self.acc & 0xff) as u8);
            self.acc >>= 8;
            self.nbits -= 8;
        }
    }
    fn huff(&mut self, code: u32, n: u32) {
        // Huffman codes are written most-significant-bit first.
        self.bits(code.reverse_bits() >> (32 - n), n);
    }
    fn finish(mut self) -> Vec<u8> {
        if self.nbits > 0 { self.out.push((self.acc & 0xff) as u8); }
        self.out
    }
}

fn lit_code(sym: u32) -> (u32, u32) {
    match sym {
        0..=143 => (0x30 + sym, 8),
        144..=255 => (0x190 + (sym - 144), 9),
        256..=279 => (sym - 256, 7),
        _ => (0xc0 + (sym - 280), 8),
    }
}

const LEN_BASE: [usize; 29] = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
const LEN_EXTRA: [u32; 29] = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
const DIST_BASE: [usize; 30] = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
const DIST_EXTRA: [u32; 30] = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];

fn deflate(data: &[u8]) -> Vec<u8> {
    let mut w = BitWriter::new();
    w.bits(1, 1); // BFINAL
    w.bits(1, 2); // BTYPE = fixed Huffman
    // Hash chains over 3-byte sequences.
    const HASH_BITS: u32 = 15;
    let hash = |i: usize| -> usize {
        let v = (data[i] as u32) << 16 | (data[i + 1] as u32) << 8 | data[i + 2] as u32;
        ((v.wrapping_mul(0x9e37_79b1)) >> (32 - HASH_BITS)) as usize
    };
    let mut head = vec![usize::MAX; 1 << HASH_BITS];
    let mut prev = vec![usize::MAX; data.len()];
    let mut i = 0usize;
    while i < data.len() {
        let mut best_len = 0usize;
        let mut best_dist = 0usize;
        if i + 3 <= data.len() {
            let h = hash(i);
            let mut cand = head[h];
            let mut tries = 0;
            while cand != usize::MAX && i - cand <= 32768 && tries < 64 {
                let max_len = (data.len() - i).min(258);
                let mut len = 0;
                while len < max_len && data[cand + len] == data[i + len] { len += 1; }
                if len >= 3 && len > best_len {
                    best_len = len;
                    best_dist = i - cand;
                    if len >= 258 { break; }
                }
                cand = prev[cand];
                tries += 1;
            }
            prev[i] = head[h];
            head[h] = i;
        }
        if best_len >= 3 {
            let li = (0..29).rev().find(|&k| LEN_BASE[k] <= best_len).unwrap();
            let (code, n) = lit_code(257 + li as u32);
            w.huff(code, n);
            if LEN_EXTRA[li] > 0 { w.bits((best_len - LEN_BASE[li]) as u32, LEN_EXTRA[li]); }
            let di = (0..30).rev().find(|&k| DIST_BASE[k] <= best_dist).unwrap();
            w.huff(di as u32, 5);
            if DIST_EXTRA[di] > 0 { w.bits((best_dist - DIST_BASE[di]) as u32, DIST_EXTRA[di]); }
            // Index the covered positions so later matches stay findable.
            let end = i + best_len;
            i += 1;
            while i < end {
                if i + 3 <= data.len() {
                    let h = hash(i);
                    prev[i] = head[h];
                    head[h] = i;
                }
                i += 1;
            }
        } else {
            let (code, n) = lit_code(data[i] as u32);
            w.huff(code, n);
            i += 1;
        }
    }
    let (code, n) = lit_code(256);
    w.huff(code, n);
    w.finish()
}

fn crc32(data: &[u8]) -> u32 {
    let mut table = [0u32; 256];
    for (i, slot) in table.iter_mut().enumerate() {
        let mut c = i as u32;
        for _ in 0..8 { c = if c & 1 != 0 { 0xedb8_8320 ^ (c >> 1) } else { c >> 1 }; }
        *slot = c;
    }
    let mut crc = 0xffff_ffffu32;
    for &b in data { crc = table[((crc ^ b as u32) & 0xff) as usize] ^ (crc >> 8); }
    crc ^ 0xffff_ffff
}

fn gzip(data: &[u8]) -> Vec<u8> {
    let mut out = vec![0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 255];
    out.extend_from_slice(&deflate(data));
    out.extend_from_slice(&crc32(data).to_le_bytes());
    out.extend_from_slice(&(data.len() as u32).to_le_bytes());
    out
}

fn main() {
    for f in ["web/index.html", "web/style.css", "web/app.js", "assets/logo.svg"] {
        println!("cargo:rerun-if-changed={f}");
    }
    let css = minify_css(&fs::read_to_string("web/style.css").unwrap());
    let js = minify_js(&fs::read_to_string("web/app.js").unwrap());
    let logo = fs::read_to_string("assets/logo.svg").unwrap();
    let logo = logo.split_whitespace().collect::<Vec<_>>().join(" ");
    let html_raw = fs::read_to_string("web/index.html").unwrap()
        .replace("/style.css", &format!("/style.css?v={}", &hash_hex(css.as_bytes())[..12]))
        .replace("/app.js", &format!("/app.js?v={}", &hash_hex(js.as_bytes())[..12]))
        .replace("/logo.svg", &format!("/logo.svg?v={}", &hash_hex(logo.as_bytes())[..12]));
    let html = minify_html(&html_raw);

    let out_dir = PathBuf::from(env::var("OUT_DIR").unwrap());
    let mut gen = String::new();
    for (name, body) in [("INDEX_HTML", &html), ("STYLE_CSS", &css),
                         ("APP_JS", &js), ("LOGO_SVG", &logo)] {
        gen.push_str(&format!(
            "pub const {name}: &str = {body:?};\n\
             pub const {name}_GZ: &[u8] = &{:?};\n\
             pub const {name}_ETAG: &str = \"\\\"{}\\\"\";\n",
            gzip(body.as_bytes()), &hash_hex(body.as_bytes())[..16]));
    }
    fs::write(out_dir.join("assets.rs"), gen).unwrap();
}
