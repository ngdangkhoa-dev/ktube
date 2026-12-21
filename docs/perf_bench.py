#!/usr/bin/env python3
"""Ktube perf benchmark: shell wire bytes, startup, cache cold/warm, keep-alive.
Usage: python3 docs/perf_bench.py [port]  (run from repo root, release built)"""
import gzip, http.client, json, os, shutil, statistics, subprocess, sys, time, urllib.request

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 18791
BASE = f"http://127.0.0.1:{PORT}"
DATA = "/tmp/ktube-perf-bench/state.json"
shutil.rmtree("/tmp/ktube-perf-bench", ignore_errors=True)
os.makedirs("/tmp/ktube-perf-bench", exist_ok=True)
# Seed with the repo's real state (30-video TED/NASA feed) if present.
if os.path.exists("data/ktube.json"):
    shutil.copy("data/ktube.json", DATA)
state = json.load(open(DATA)) if os.path.exists(DATA) else {}
feed = state.get("feedCache", [])
subs = [c for c in state.get("subscriptions", []) if c.get("channelId")]

def start():
    t = time.perf_counter()
    p = subprocess.Popen(["target/release/ktube", "--port", str(PORT), "--no-open",
                          "--data", DATA], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    while True:
        try:
            urllib.request.urlopen(BASE + "/api/health", timeout=1).read(); break
        except Exception:
            time.sleep(0.002)
    return p, (time.perf_counter() - t) * 1000

starts = []
for i in range(5):
    p, ms = start(); starts.append(ms)
    if i < 4:
        p.terminate(); p.wait()
print(f"startup_ms median={statistics.median(starts):.2f} runs={[round(x,1) for x in starts]}")
print(f"binary_bytes={os.path.getsize('target/release/ktube')}")

shell_wire = shell_plain = 0
for path in ["/", "/style.css", "/app.js"]:
    req = urllib.request.Request(BASE + path, headers={"Accept-Encoding": "gzip"})
    r = urllib.request.urlopen(req); raw = r.read()
    dec = gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw
    shell_wire += len(raw); shell_plain += len(dec)
    print(f"shell {path} wire={len(raw)} decoded={len(dec)} enc={r.headers.get('Content-Encoding')}")
print(f"shell_total wire={shell_wire} decoded={shell_plain}")

def timed(path):
    t = time.perf_counter()
    r = urllib.request.urlopen(BASE + path, timeout=20)
    body = r.read()
    return (time.perf_counter() - t) * 1000, len(body), r.headers.get("X-Ktube-Cache")

if feed:
    vid = feed[0]["id"]
    for q in ["mq", "hq"]:
        print(f"thumb {q} cold ms/bytes/cache={timed(f'/api/thumb?id={vid}&q={q}')}")
        print(f"thumb {q} warm ms/bytes/cache={timed(f'/api/thumb?id={vid}&q={q}')}")
    print(f"oembed cold={timed(f'/api/oembed?id={vid}')}")
    print(f"oembed warm={timed(f'/api/oembed?id={vid}')}")
if subs:
    cid = subs[0]["channelId"]
    print(f"feed cold={timed(f'/api/feed?channel_id={cid}')}")
    print(f"feed warm={timed(f'/api/feed?channel_id={cid}')}")

# Keep-alive throughput on one connection.
conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=10)
t = time.perf_counter()
for _ in range(200):
    conn.request("GET", "/api/health"); conn.getresponse().read()
dt = time.perf_counter() - t
print(f"keepalive 200 req in {dt:.3f}s = {200/dt:.0f} req/s")
rss = open(f"/proc/{p.pid}/status").read().split("VmRSS:")[1].split()[0]
print(f"server_rss_kb={rss}")
p.terminate(); p.wait()
