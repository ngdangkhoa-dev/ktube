# Ktube vs YouTube — hiệu năng (21/12/2026)

Môi trường đo Ktube: VM Linux x86_64, 4 vCPU, Chromium headless-shell 1260, feed seed TED/NASA 30 video.
Nhãn: **measured** = đo thật trong đợt này; **public** = số công khai bên thứ ba; **estimated** = suy ra, không đo trực tiếp.

| Chỉ số | Ktube | YouTube bình thường | Nhãn |
|---|---|---|---|
| Binary/app | 525.680 B (~514 KB) một file Rust | Không có binary; web app + player JS | measured |
| Shell trang đầu (HTML+CSS+JS) | 107.447 B (gzip ~29,7 KB), 3 request local + state 6.520 B | HTML home riêng 907.236 B; watch HTML 1.369.943 B (curl, chưa tính JS/CSS/ảnh) | measured (curl 21/12) |
| Page weight home đầy đủ | Shell 107 KB + thumbnail i.ytimg theo card hiển thị | ~3,5 MB transferred / 151 request, JS 2,6 MB | Ktube measured; YouTube public (BeaverCheck audit) |
| Embed player trước khi play | Chỉ nạp khi mở watch (embed chính thức) | ~1,0–1,1 MB, 16–32 request cho một embed | public (Frontend Masters/PageBench/Lighthouse đo) |
| Startup server | median 7,5 ms tới /api/health (5 lần; lần đầu 49,3 ms) | TTFB home 0,74 s, total HTML 1,15 s; watch TTFB 0,64 s, total 1,44 s (curl qua proxy VM) | measured |
| RAM server idle | RSS 2,4 MB; sau 200 request 2,6 MB; CPU idle 0 tick/3 s | — (server Google) | measured |
| Throughput local | 200× GET / trong 0,05 s ≈ 3.656 req/s, CPU server ~0,01 s | — | measured |
| Mở home trong Chromium | wall screenshot 0,66–0,75 s; RSS toàn bộ process Chrome peak sampled ~552 MB | Không đo được trong VM (Chrome headless ERR_TUNNEL_CONNECTION_FAILED qua proxy) | measured / defect |
| Mở watch trong Chromium | wall 0,71–0,88 s; RSS Chrome ~565 MB (player đen headless, chưa decode video thật) | Tab YouTube 1080p: PSS 222–341 MB, RSS 470–530 MB | Ktube measured; YouTube public (Chrome 149 đo 06/2026) |
| CPU khi xem video | Decode do player YouTube embed trong browser, tương đương YouTube web cùng độ phân giải/codec | Decode VP9/AV1 trong browser | estimated |

## Kết luận thẳng

- Phần Ktube tự viết nhẹ hơn YouTube web rõ rệt: shell 107 KB so với HTML YouTube riêng đã 0,9–1,37 MB, page weight home công khai ~3,5 MB/151 request; server Rust 2,5 MB RAM, startup ~7,5 ms.
- Khi đã bấm play, hai bên gần như bằng nhau: cùng player/embed YouTube, cùng decode video trong browser; RAM tab 1080p công khai 470–530 MB RSS, Ktube watch headless đo 565 MB toàn Chrome (chưa decode thật nên không so 1-1).
- Ktube không nhanh hơn ở khâu stream/buffer/quảng cáo — đó là hạ tầng YouTube.

## Defect / giới hạn đo

- Chưa đo playback hình thật, CPU decode, RAM khi phát 1080p trên Windows của Nguyễn.
- YouTube không đo browser trực tiếp trong VM do proxy chặn Chrome headless; số YouTube gồm curl HTML measured + audit công khai, điều kiện mạng/máy khác nhau.
- RSS Chrome là tổng mọi process headless (browser+GPU+renderer), không phải riêng tab; so với RSS tab YouTube công khai chỉ để tham khảo bậc độ lớn.
- Thumbnail feed Ktube vẫn tải từ i.ytimg.com; feed nhiều card thì page weight tăng theo số thumbnail hiển thị.

## Gói cải thiện hiệu năng — trước/sau (21/12/2026, đo thật cùng VM)

Đã làm: minify HTML/CSS/JS lúc build + gzip asset (DEFLATE tự viết trong
`build.rs`, std-only) + URL asset có hash `?v=` cache immutable + ETag/304;
HTTP keep-alive; cache đĩa local cho RSS (TTL 15 phút), oEmbed (7 ngày),
thumbnail (30 ngày) với stale-fallback khi mạng lỗi; thumbnail card dùng
`mqdefault` 320×180 thay `hqdefault` 480×360; thumbnail lazy `data-src` +
IntersectionObserver; virtual list (home 18/batch, subs 24, search 30,
up-next 12, history/playlist 40); chỉ render view đang thấy;
`content-visibility:auto` cho card; hoãn nạp `iframe_api` tới hover/play;
prefetch hover 350 ms (preconnect + player API + oEmbed + hq thumb, tôn
trọng Save-Data/2G, không preload embed/video); RSS refresh song song 6 luồng.
Đo lại: `python3 docs/perf_bench.py`.

| Chỉ số | Trước | Sau | Nhãn |
|---|---|---|---|
| Shell HTML+CSS+JS trên dây | 107.447 B (không nén) | **34.713 B gzip** (decoded 104.599 B minified) | measured |
| Binary | 525.680 B | 570.976 B (+45 KB chứa bản gzip asset) | measured |
| Startup server median | 3,67 ms (đo lại trước gói) | 3,62 ms | measured |
| Thumbnail card | hq 14.967 B, fetch mạng mỗi lần | mq **9.569 B**; warm cache đĩa **0,94 ms** (cold 409 ms) | measured |
| RSS feed 1 kênh | fetch mạng mỗi refresh | cold 706 ms → warm **1,04 ms** | measured |
| oEmbed | fetch mạng mỗi lần | cold 399 ms → warm **0,78 ms** | measured |
| Throughput local | ~3.656 req/s (connection mới) | **12.216 req/s** keep-alive 1 connection | measured |
| RAM server | RSS 2,4 MB | RSS 2,7 MB | measured |
| DOM home ban đầu (feed 30 video) | 30 card + 12 short-card render hết | **17 card + shelf Shorts**, sentinel nạp tiếp khi cuộn; `iframe_api` không còn trong DOM trang chủ | measured (headless dump-dom) |

Defect/giới hạn: binary to hơn ~45 KB đổi lấy shell nhẹ hơn 68% trên dây;
cache đĩa nằm cạnh file dữ liệu (`cache/`), chưa có nút xoá cache/quota;
prefetch hover tốn thêm 1 oEmbed + 1 hq thumb cho video có thể không xem
(đã chặn Save-Data/2G, dwell 350 ms); chưa đo playback/CPU decode/RAM
1080p trên Windows của Nguyễn; virtual list chưa áp cho Shorts feed dọc
(24 item, ảnh đã lazy) và shelf ngang trang Bạn.


## Gói cải thiện tiếp theo — đo lại 21/12/2026 (measured)

Thêm cache quota/xoá, search local xếp hạng không dấu, metadata offline,
smart recommendation local, import một chạm và API key wizard.

| Chỉ số | Sau gói này | Nhãn |
|---|---:|---|
| Binary | 617.624 B | measured |
| Shell HTML+CSS+JS trên dây | 40.824 B gzip (123.142 B decoded) | measured |
| Startup median | 3,44 ms | measured |
| Thumbnail mq warm cache | 0,90 ms | measured |
| RSS feed warm cache | 1,06 ms | measured |
| oEmbed warm cache | 0,87 ms | measured |
| Keep-alive throughput | 8.775 req/s | measured |
| RAM server | 2.652 KB RSS | measured |
| Cache API thật | stats/prune/clear chạy thật; thumbnail 10.303 B vào cache rồi xoá sạch | measured |

Shell nặng hơn gói trước (34.713 → 40.824 B gzip) vì thêm UI/settings/import/
recommendation; vẫn nhỏ hơn rất nhiều so với HTML home YouTube 907.236 B đo
curl và page weight home công khai ~3,5 MB. Playback vẫn cùng player chính
thức nên estimated gần bằng nhau, không claim nhanh hơn stream/quảng cáo.

Trailer: `docs/ktube-perf-trailer.mp4` (1920×1080, 30 fps, 21 s), số trên
màn hình ghi measured/public/estimated; render lại bằng
`python3 docs/make_trailer.py`.
