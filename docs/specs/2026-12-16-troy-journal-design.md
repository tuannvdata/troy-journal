# Troy Journal — Thiết kế v1

- **Ngày:** 2026-12-16
- **Trạng thái:** Chờ duyệt
- **Mockup đã chốt:** `docs/design/home-mockup.html`
- **Repo:** `tuannvdata/troy-journal` (public) · nguồn dữ liệu: `tuannvdata/ai-troy` (private)

## 1. Mục tiêu

Một trang nhật ký công khai, song ngữ Việt–Anh, kể lại quá trình hình thành và phát triển Troy. Trang giữ phong cách thị giác của Troy (nền tinh vân tối, kính mờ, nhãn monospace, điểm nhấn hổ phách, luồng sáng) nhưng không có khối cầu. Trang được triển khai tĩnh trên Vercel (`*.vercel.app`).

**Thành công khi:**
- Mỗi lần push lên `ai-troy`, số liệu và mốc trên trang tự cập nhật trong vài phút, không cần thao tác tay.
- Không có thông tin riêng tư nào (code, đường dẫn máy, email, key, nội dung tài liệu cá nhân) xuất hiện trong repo public. Nếu bộ lọc nghi ngờ thì quy trình dừng lại, không bao giờ "đăng cho chắc".
- Bài nhật ký do người dùng viết, có thể đọc bằng tiếng Việt hoặc tiếng Anh.

## 2. Phạm vi v1

- **Trang chủ dashboard:** phần đầu trang và nút VI/EN; 4 thẻ số liệu; bản đồ tiến trình 6 plan; **lưới contribution 12 tháng**; **biểu đồ số test đạt theo thời gian** (đường); **biểu đồ commit mỗi ngày trong 30 ngày** (cột); danh sách bài nhật ký; danh sách mốc tự động.
- **Trang chi tiết bài viết** (mỗi ngôn ngữ một trang).
- **Đồng bộ tự động** từ `ai-troy` bằng GitHub Action.
- **Bản nháp bài viết song ngữ** do Claude soạn theo yêu cầu. Bản nháp không bao giờ tự đăng.

**Ngoài phạm vi:** bình luận, RSS, tìm kiếm, analytics, trang giới thiệu riêng, thư viện ảnh mockup. Những phần này có thể thêm sau.

## 3. Kiến trúc

```
ai-troy (private)                                 troy-journal (public)                Vercel
─────────────────                                 ─────────────────────                ──────
push main ─► Action "journal-sync"
              1. scripts/export_journal.py  → journal-data.json
              2. validate (schema allowlist + quét mẫu nhạy cảm)
              3. nếu hợp lệ & có thay đổi: commit ─────► src/data/journal-data.json ─► build Astro ─► *.vercel.app
                 (fine-grained token, chỉ ghi repo này)   src/content/journal/*.md  (người dùng tự viết)
```

### 3.1 Phía `ai-troy`

- **`scripts/export_journal.py`:** đọc dữ liệu cục bộ của repo và xuất JSON chỉ gồm các trường trong allowlist (mục 4). Nguồn đọc:
  - Danh sách plan trong `docs/superpowers/plans/*.md`. Chỉ lấy số thứ tự và **tên plan từ bảng ánh xạ cố định trong script**, không lấy nội dung file.
  - Trạng thái plan: lấy từ bảng `PLANS` trong `scripts/journal_config.py`. Bảng này ghi số thứ tự, tên VI/EN và trạng thái của từng plan, và người dùng (hoặc Claude) cập nhật khi một plan xong. Không suy luận trạng thái từ git, để tránh hiểu sai. Exporter kiểm tra chéo: plan `done` phải có file plan tương ứng, và chỉ được có tối đa một plan `active`. Sai thì fail.
  - Số test: chạy `pytest --collect-only -q` và chạy suite, chỉ lấy hai con số đạt/tổng.
  - Số module: đếm thư mục con trực tiếp của `backend/troy/`. Chỉ lấy con số, không lấy tên thư mục.
  - Ngày bắt đầu (commit đầu tiên) và ngày cập nhật.
  - Hoạt động: số commit theo từng ngày trong 371 ngày gần nhất, từ `git log --format=%cs`. Chỉ lấy **ngày và số lượng**, không lấy message, tác giả hay hash.
  - Lịch sử test: mỗi lần chạy Action thêm một điểm `{date, passed, total}`, giữ tối đa 60 điểm. Lịch sử cũ được đọc lại từ `journal-data.json` hiện có ở `troy-journal`.
  - Mốc: chỉ sinh từ **các loại sự kiện định sẵn**, mỗi loại có câu mô tả song ngữ cố định trong script: `plan_done`, `spec_approved`, `review_fixed` (kèm số lỗi), `tests_changed` (kèm số cũ → mới), `design_locked`. Không bao giờ chép commit message hay nội dung file.
- **`scripts/validate_journal.py`** và các bước kiểm tra (mục 5). Lỗi thì thoát với mã khác 0.
- **`.github/workflows/journal-sync.yml`:** chạy khi push lên `main`. Các bước: export, validate, checkout `troy-journal` bằng secret `JOURNAL_TOKEN`, ghi file, rồi commit `chore(data): sync from ai-troy`. Chỉ commit khi file thay đổi.

### 3.2 Phía `troy-journal`

- **Astro** (static output), triển khai trên Vercel với preset Astro.
- `src/data/journal-data.json`: dữ liệu đồng bộ, không sửa tay.
- `src/data/schema.ts`: schema zod của file trên. Build sẽ fail nếu file không khớp schema, đây là lớp phòng thủ thứ hai.
- `src/content/journal/<slug>.vi.md` và `<slug>.en.md`: bài viết, dùng content collection. Frontmatter gồm `title`, `date`, `tag` (ví dụ `Plan 1`, `Design`), `summary`.
- Đa ngôn ngữ: route `/` (vi, mặc định) và `/en/`. Bài viết ở `/journal/<slug>` và `/en/journal/<slug>`. Nút VI/EN chuyển sang URL tương ứng. Nếu bài chưa có bản ngôn ngữ kia thì hiện bản có sẵn kèm nhãn "chưa dịch / not translated yet".
- Component:
  - `StatCard`
  - `ProgressMap`: Canvas 2D, viết lại từ kỹ thuật luồng sáng của mockup v9. Glow bằng cách chồng nét cộng sáng, không dùng blur. Tôn trọng `prefers-reduced-motion`: khi bật thì vẽ tĩnh.
  - `ContributionGrid`: lưới 53 tuần × 7 ngày, thang màu tuần tự một sắc độ (hổ phách, 5 bậc từ tối tới sáng trên nền tối), có chú giải "Ít → Nhiều" và tooltip khi di chuột (số commit, ngày). Có thể cuộn ngang trên điện thoại.
  - `TestsChart` (đường) và `CommitsChart` (cột): SVG, một chuỗi dữ liệu nên không có hộp chú giải (tiêu đề đã nêu tên), lưới mờ, đường dóng và tooltip khi di chuột. Nhãn trực tiếp chỉ cho giá trị mới nhất. Mỗi biểu đồ có bảng dữ liệu ẩn để trình đọc màn hình đọc được.
  - `PostList`, `MilestoneList`, `LangToggle`.
- Responsive: bản đồ chuyển sang dọc khi màn hình dưới 700px; thẻ số liệu xếp 2 cột khi dưới 820px.

## 4. Dữ liệu (allowlist)

`journal-data.json` chỉ được phép có đúng cấu trúc sau, không thêm trường:

```json
{
  "version": 1,
  "updated_at": "2026-12-16T10:00:00Z",
  "started_at": "2026-12-16",
  "plans": [{ "n": 1, "name_vi": "Lõi phía sau", "name_en": "Core backend", "status": "done|active|todo" }],
  "stats": { "plans_done": 1, "plans_total": 6, "tests_passed": 41, "tests_total": 41, "modules": 8, "days": 1,
             "history": { "tests_passed": [35, 41], "modules": [8] } },
  "activity": [{ "date": "2026-12-16", "commits": 14 }],
  "tests_history": [{ "date": "2026-12-16", "passed": 41, "total": 41 }],
  "milestones": [{ "date": "2026-12-16", "kind": "plan_done|spec_approved|review_fixed|tests_changed|design_locked",
                   "text_vi": "Plan 1 hoàn thành", "text_en": "Plan 1 complete" }]
}
```

- Chuỗi chỉ đến từ bảng ánh xạ cố định trong script, cộng với số nguyên và ngày ISO. `history` giữ tối đa 30 giá trị gần nhất. `milestones` giữ tối đa 50 mục. `activity` có tối đa 371 mục, mỗi mục có `commits` là số nguyên từ 0 đến 500. `tests_history` có tối đa 60 mục.

## 5. An toàn dữ liệu (không có bước duyệt tay)

Validator ở `ai-troy` chạy trước khi đẩy:

1. **Schema đóng:** đúng các khóa ở mục 4. Kiểu và giới hạn được kiểm tra: `n` từ 1 đến 20, `status` và `kind` thuộc enum, chuỗi không quá 120 ký tự, số nằm trong khoảng hợp lý.
2. **Quét mẫu nhạy cảm** trên toàn bộ văn bản JSON. Gặp bất kỳ mẫu nào dưới đây thì fail:
   - đường dẫn tuyệt đối (`/Users/`, `/home/`, `C:\`);
   - email;
   - chuỗi giống key (`sk-`, `gho_`, `ghp_`, `AKIA`, hoặc chuỗi base64/hex dài từ 32 ký tự trở lên);
   - `localhost`, địa chỉ IP;
   - tên file có đuôi (`.md`, `.py`, …).
3. **Kiểm tra chuỗi:** mọi chuỗi phải có mặt trong bảng ánh xạ cố định của script. Chuỗi lạ thì fail.
4. Fail ở bất kỳ bước nào: Action đỏ, không đẩy gì, log chỉ ghi tên quy tắc vi phạm và không in lại giá trị.

**Token:** fine-grained PAT, chỉ có quyền `Contents: Read & write` trên **riêng** `troy-journal`, có hạn 1 năm, lưu ở secret `JOURNAL_TOKEN` của `ai-troy`.

**Lớp phòng thủ thứ hai:** build Astro validate JSON bằng zod. Sai schema thì Vercel không deploy, trang giữ nguyên bản cũ.

## 6. Bài nhật ký

- Người dùng tự viết và commit trực tiếp vào `troy-journal`.
- Khi được yêu cầu (ví dụ "soạn nháp nhật ký Plan 2"), Claude đọc lịch sử `ai-troy` và soạn **bản nháp song ngữ** vào `drafts/` của `troy-journal`. Thư mục này nằm trong `.gitignore`, không bao giờ được commit. Người dùng sửa rồi tự chuyển sang `src/content/journal/`.
- Bài đầu tiên dựa trên hai bài mẫu trong mockup: "Lõi của Troy đã chạy" và "Tìm diện mạo".

## 7. Xử lý lỗi

| Tình huống | Xử lý |
|---|---|
| Validator fail | Action đỏ, không đẩy; trang giữ dữ liệu cũ. |
| Token hết hạn / sai quyền | Bước push fail rõ ràng; dữ liệu cũ giữ nguyên. |
| JSON sai schema (sửa tay nhầm) | Build Astro fail → Vercel không deploy, trang cũ vẫn chạy. |
| Test suite `ai-troy` fail trong Action | Vẫn xuất số liệu thật (ví dụ 39/41). Nhật ký trung thực, không che giấu. |
| Thiếu bản dịch bài viết | Hiện bản có sẵn kèm nhãn "chưa dịch". |

## 8. Kiểm thử

- **`ai-troy` (pytest):**
  - Exporter chạy trên repo git giả lập và ra đúng cấu trúc.
  - Validator **bắt được** từng loại mẫu nhạy cảm: mỗi loại có một test đưa vào chuỗi độc hại và kỳ vọng fail.
  - Validator từ chối khóa lạ và chuỗi lạ.
  - Exporter không bao giờ chép commit message: test dùng một commit có message chứa đường dẫn và email.
  - `activity` đếm đúng số commit theo ngày trên repo giả lập, và ngày không có commit có giá trị 0.
  - `tests_history` được nối thêm từ dữ liệu cũ và cắt ở 60 điểm.
- **`troy-journal`:**
  - `astro check` và `astro build` trong CI (GitHub Actions).
  - Unit test cho schema zod: JSON hợp lệ thì qua, JSON có khóa lạ thì bị từ chối.
  - Build có fixture bài thiếu bản dịch.
- **Thủ công:** xem trên Vercel preview ở cả desktop và mobile, cả VI và EN, với reduced-motion bật và tắt.

## 9. Thứ tự xây dựng gợi ý

1. Tạo `troy-journal` (Astro): layout, theme, các component, dữ liệu mẫu, song ngữ, các trang. Deploy Vercel.
2. `ai-troy`: exporter + validator + test.
3. GitHub Action + token + lần đồng bộ thật đầu tiên.
4. Hai bài nhật ký đầu tiên (bản nháp do Claude soạn, người dùng duyệt).
