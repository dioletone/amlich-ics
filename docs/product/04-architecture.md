# Architecture: Âm lịch ICS: ngày giỗ, Tết và rằm trong lịch bạn đang dùng

## Stack

- Trang tĩnh một tệp `index.html` cùng các ES module JavaScript thuần (`type="module"`). Không có bước build, không framework, không thư viện chạy trong trình duyệt, không `package.json`. Đây là hiện trạng của repo và được giữ nguyên (ADR-2).
- Mọi phép tính chạy trong trình duyệt của người dùng: đổi lịch (`amlich.js`), trải ngày giỗ (`gio.js`), bộ Tết và bộ rằm (`presets.js`), gộp sự kiện (`calendar.js`), tạo file RFC 5545 (`ics.js`), mã hóa link (`share.js`), chuỗi hai ngôn ngữ (`i18n.js`), điều khiển trang (`app.js`). Không máy chủ ứng dụng, không cơ sở dữ liệu, không tài khoản (ADR-1).
- Trạng thái: danh sách nằm trong phần `#v1.…` của URL (ADR-3). `localStorage` chỉ giữ khóa `"amlich-ics.lang"`. File `amlich.ics` được tạo bằng `Blob` và tải xuống tại chỗ.
- Host: GitHub Pages, deploy bằng `.github/workflows/pages.yml` ở mỗi lần push lên `main`, tải lên toàn bộ thư mục gốc.
- Kiểm thử và CI (đã có): `node --test "tests/**/*.test.mjs"` trên Node 22 (unit, acceptance bị khóa bằng `.loop/locked-tests.txt`); `node --check` cho cú pháp; `.loop/ci/arch_check.cjs` kiểm tra ranh giới module sinh từ tài liệu này; gitleaks quét bí mật; Stryker (chạy qua `npx` trong CI, chỉ báo cáo) cho các module có `Mutation: yes`; smoke Playwright (`tests/smoke/site.spec.mjs`) chạy trên trang thật sau mỗi lần deploy. Các công cụ này chỉ chạy trong CI, không vào trang.
- Bên thứ ba duy nhất được phép ở runtime: bộ đếm GoatCounter, chèn bằng một PR riêng để đo KPI 4 (ADR-6). Hiện `index.html` chưa có nó.
- Thành phần mới duy nhất của thiết kế: script Node `scripts/build-feeds.mjs` tạo hai lịch dựng sẵn cho F-10 (Nice-to-have), chạy trong workflow `pages` có sẵn, không thêm thư viện (ADR-7).

## Architecture diagram

**C4 context.** Hệ thống, người dùng và mọi hệ thống bên ngoài.

```mermaid
flowchart LR
  Thao["Người giữ lịch (chị Thảo)"] -->|tạo danh sách, tải amlich.ics, gửi link| Sys["Âm lịch ICS (trang tĩnh)"]
  Minh["Người nhận link (anh Minh)"] -->|mở link #v1., tải amlich.ics| Sys
  Pages["GitHub Pages"] -->|phục vụ index.html, *.js, feeds/*.ics| Sys
  Sys -->|file amlich.ics, người dùng tự nhập| Cal["Google Calendar / Apple Calendar / Outlook"]
  Cal -->|đăng ký URL feeds/tet.ics, feeds/ram.ics| Pages
  Sys -.->|1 lượt đếm lúc tải trang, chỉ đường dẫn, không có #| GC["GoatCounter"]
  CI["GitHub Actions: ci, pages, smoke"] -->|deploy, tạo lại feeds| Pages
```

**C4 container.** Các phần chạy được, kho dữ liệu và cách chúng nói chuyện. Tên hộp trùng tên module ở mục Module contracts.

```mermaid
flowchart LR
  subgraph Browser["Trình duyệt của người dùng"]
    App["MOD-8 app (app.js, index.html)"]
    Share["MOD-7 share"]
    I18n["MOD-6 i18n"]
    Calendar["MOD-4 calendar"]
    Gio["MOD-2 gio"]
    Presets["MOD-3 presets"]
    Amlich["MOD-1 amlich"]
    Ics["MOD-5 ics"]
    Hash[("URL fragment: ShareListV1")]
    LS[("localStorage: LangPreference v1")]
  end
  App -->|encodeList / decodeList, chỉ chuỗi v1.| Share
  App -->|đọc/ghi location.hash, hashchange| Hash
  App -->|pickLang, applyLang| I18n
  App -->|đọc/ghi amlich-ics.lang| LS
  App -->|solarToLunar| Amlich
  App -->|gioEvents, Lần tới| Gio
  App -->|listEvents| Calendar
  App -->|buildIcs| Ics
  Calendar --> Gio
  Calendar --> Presets
  Gio --> Amlich
  Presets --> Amlich
  Presets -->|strings| I18n
  App -->|Blob tải xuống| File["amlich.ics (IcsExport v1)"]
  App -.->|GoatCounterHit v1| GC["GoatCounter"]
  subgraph CIrun["GitHub Actions (workflow pages)"]
    Feeds["MOD-9 feeds (scripts/build-feeds.mjs)"]
  end
  Feeds --> Calendar
  Feeds --> Ics
  Feeds -->|ghi| FeedFiles[("feeds/tet.ics, feeds/ram.ics (FeedFile v1)")]
  FeedFiles --> Pages["GitHub Pages"]
```

Ranh giới dữ liệu đi qua (mỗi ranh giới có một schema ở Data model): phần `#` của URL (ShareListV1), `localStorage` (LangPreference), file tải xuống (IcsExport, gồm CalendarEvent), yêu cầu mạng tới GoatCounter (GoatCounterHit), file công khai trên GitHub Pages (FeedFile). Ô nhập của S-02 đi thẳng vào một mục `gio` của ShareListV1 sau khi kiểm tra R-4. Không có clipboard: người dùng tự sao chép thanh địa chỉ (02-prd.md, Assumptions).

## Data model

Mọi schema theo JSON Schema draft 2020-12. Mỗi schema có khóa `version`, và câu "Tương thích" ngay dưới nó nói bản đọc làm gì với phiên bản cũ hơn hoặc mới hơn. Đây là các phiên bản đầu tiên được duyệt, nên chưa có "Breaking change".

**ShareListV1: phần `#` của URL (F-08, R-21, R-22, R-23).** Trên dây: `v1.` + base64url không đệm `=` của JSON UTF-8 dưới đây. Phiên bản nằm ở tiền tố `v1.` của chuỗi trên dây, không phải một khóa trong JSON, vì link `v1.` đã gửi đi trong tin nhắn không chứa khóa `version` và không thu hồi được. Để máy kiểm được phiên bản mà không cần ngoại lệ doclint, schema của toàn bộ chuỗi trên dây (tiền tố + payload) nằm ở `docs/product/schemas/ShareListWireV1.json` (`$id` `ShareListWireV1`): khóa `version` bắt buộc (số nguyên, `const` 1, lấy từ tiền tố), `prefix` là `"v1."`, `payload` là JSON đã giải mã theo `$defs/ShareListV1` của file đó. Định nghĩa con này không có `$id` riêng; nó được tham chiếu bằng đường dẫn `#/$defs/ShareListV1`. Khối ```json "Schema của payload" bên dưới là bản sao nguyên văn của định nghĩa đó, có thêm `$id` `ShareListV1` để doclint kiểm ví dụ của 02-prd.md (R-21). `decodeList` đọc tiền tố trước (chỉ `v1.` được chấp nhận, tức version = 1), rồi mới kiểm payload. Khóa `version` trong payload là tùy chọn và nếu có thì phải bằng 1; bản ghi v1 không ghi nó. Payload: `gio` là mảng mục theo thứ tự thêm, mỗi mục bắt buộc `name` (chuỗi đã cắt khoảng trắng hai đầu: `minLength` 1 và `pattern` `^\S(?:[\s\S]*\S)?$`, nên " Ông Nội" không hợp lệ), `day` (số nguyên 1-30, ngày âm), `month` (số nguyên 1-12, tháng âm), `leap` (boolean); `both`/`next` chỉ có mặt với giá trị `true` và đúng điều kiện; `presets` là mảng không trùng, tối đa 4 mã trong `tet`, `ram`, `vulan`, `trungthu`; `additionalProperties: false` ở mọi cấp. Giới hạn độ dài tên, số mục và độ dài link: không có (chủ sản phẩm chọn phương án A, Q-7).

Schema trong file đó là hợp đồng của bản ghi (`encodeList`). Bản đọc (`decodeList`) khoan dung hơn, theo R-22: không bao giờ ném lỗi; khóa lạ ở mọi cấp bị bỏ qua; mục `gio` sai kiểu hay ngoài phạm vi bị bỏ, các mục còn lại giữ thứ tự; `leap` khác `true` coi là `false`; `both`/`next` sai điều kiện coi là tắt; mã bộ lạ bị bỏ, mã trùng tính một lần, `vulan`/`trungthu` không kèm `ram` bị bỏ.

Tương thích: thiếu `both` hoặc `next` (link tạo trước khi có hai cờ này) thì hai cờ tắt (R-23). Tiền tố khác `v1.` (ví dụ `v2.`), base64url hỏng hoặc JSON bị cắt cho danh sách rỗng, không báo lỗi kỹ thuật (R-22). Một định dạng v2 sau này phải dùng tiền tố `v2.`, và bản đọc v2 phải tiếp tục đọc được `v1.` vì link cũ đã nằm trong tin nhắn của người dùng, không thu hồi được.

Ví dụ của 02-prd.md (R-21) hợp lệ với `ShareListV1` (payload): `gio` có hai mục đủ `name`, `day`, `month`, `leap`; mục "Bác Hai" có `both: true` đi cùng `leap: true` nên thỏa điều kiện `if/then`; `presets` là `["tet"]`, nằm trong `enum`, không trùng, không có `vulan`/`trungthu`.

Schema của payload (bản đọc khoan dung hơn, xem trên). Nguồn sự thật duy nhất là `docs/product/schemas/ShareListWireV1.json`, `$defs/ShareListV1`. Khối dưới đây phải giống hệt định nghĩa đó. Nếu hai bản khác nhau thì file thắng, và khối này phải được sửa trong cùng PR:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "ShareListV1",
  "title": "ShareListV1",
  "type": "object",
  "required": ["gio", "presets"],
  "additionalProperties": false,
  "properties": {
    "version": {"type": "integer", "const": 1},
    "gio": {"type": "array", "items": {"$ref": "#/$defs/GioEntry"}},
    "presets": {
      "type": "array",
      "uniqueItems": true,
      "maxItems": 4,
      "items": {"enum": ["tet", "ram", "vulan", "trungthu"]},
      "allOf": [{"if": {"contains": {"enum": ["vulan", "trungthu"]}}, "then": {"contains": {"const": "ram"}}}]
    }
  },
  "$defs": {
    "GioEntry": {
      "type": "object",
      "required": ["name", "day", "month", "leap"],
      "additionalProperties": false,
      "properties": {
        "name": {"type": "string", "minLength": 1, "pattern": "^\\S(?:[\\s\\S]*\\S)?$"},
        "day": {"type": "integer", "minimum": 1, "maximum": 30},
        "month": {"type": "integer", "minimum": 1, "maximum": 12},
        "leap": {"type": "boolean"},
        "both": {"const": true},
        "next": {"const": true}
      },
      "allOf": [
        {"if": {"required": ["both"]}, "then": {"properties": {"leap": {"const": true}}}},
        {"if": {"required": ["next"]}, "then": {"properties": {"day": {"const": 30}}}}
      ]
    }
  }
}
```

Ví dụ hợp lệ của ShareListV1: `{"gio": [{"name": "Ông Nội", "day": 15, "month": 7, "leap": false}, {"name": "Bác Hai", "day": 10, "month": 3, "leap": true, "both": true}], "presets": ["tet"]}`

Cùng payload đó, xét như toàn bộ chuỗi trên dây sau khi tách tiền tố:

Ví dụ hợp lệ của ShareListWireV1 (schema ở `docs/product/schemas/ShareListWireV1.json`): `{"version": 1, "prefix": "v1.", "payload": {"gio": [{"name": "Ông Nội", "day": 15, "month": 7, "leap": false}, {"name": "Bác Hai", "day": 10, "month": 3, "leap": true, "both": true}], "presets": ["tet"]}}`

**LangPreference: `localStorage` (F-07, R-17).** Giá trị lưu thật là chuỗi trần `"vi"` hoặc `"en"` dưới khóa `"amlich-ics.lang"`; schema mô tả bản ghi logic đó. Thời gian giữ: đến khi người dùng xóa dữ liệu trang; phiên duyệt riêng tư xóa khi đóng tab riêng tư cuối cùng.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "LangPreference",
  "title": "LangPreference",
  "type": "object",
  "required": ["version", "key", "value"],
  "additionalProperties": false,
  "properties": {
    "version": {"type": "integer", "const": 1},
    "key": {"const": "amlich-ics.lang"},
    "value": {"enum": ["vi", "en"]}
  }
}
```

Ví dụ hợp lệ: `{"version": 1, "key": "amlich-ics.lang", "value": "vi"}`. `version` chỉ là nhãn logic của schema và không được ghi vào `localStorage`. Giá trị lưu thật vẫn là chuỗi trần `"vi"` hoặc `"en"`. Dấu hiệu cụ thể mà bản đọc (`pickLang`) kiểm là tên khóa: khóa `amlich-ics.lang` nghĩa là phiên bản 1. Tương thích: phiên bản gắn với tên khóa; giá trị khác `"vi"`/`"en"` bị bỏ qua và dùng ngôn ngữ trình duyệt (`pickLang`); `localStorage` ném `SecurityError` thì bỏ qua, lựa chọn chỉ giữ trong lần mở này. Nếu sau này đổi dạng, dùng khóa mới (ví dụ `amlich-ics.lang.v2`) và đọc khóa cũ làm giá trị dự phòng.

**IcsExport và CalendarEvent: file tải xuống `amlich.ics` (F-02, F-03, F-05, F-06, F-09, R-7, R-9, R-19, R-24).** File là văn bản RFC 5545, không phải JSON; schema mô tả bản ghi logic mà `buildIcs` biến thành văn bản. `CalendarEvent` cũng là hợp đồng giữa MOD-2, MOD-3, MOD-4 và MOD-5. `uid` trong `CalendarEvent` không có hậu tố; MOD-5 thêm `@amlich-ics` khi ghi.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "IcsExport",
  "title": "IcsExport",
  "type": "object",
  "required": ["version", "fileName", "mediaType", "prodid", "events"],
  "additionalProperties": false,
  "properties": {
    "version": {"type": "integer", "const": 1},
    "fileName": {"const": "amlich.ics"},
    "mediaType": {"const": "text/calendar;charset=utf-8"},
    "prodid": {"const": "-//amlich-ics//Am lich ICS//VI"},
    "alarmDaysBefore": {
      "description": "Số ngày nhắc trước (VALARM TRIGGER:-PnD). null = không nhắc. Trang chỉ đưa 1, 3, 7 (R-24); buildIcs nhận 1-30.",
      "oneOf": [{"type": "null"}, {"type": "integer", "minimum": 1, "maximum": 30}]
    },
    "events": {
      "type": "array",
      "minItems": 1,
      "description": "Sắp theo date tăng dần; cùng ngày: giỗ, rồi Tết, rồi rằm (R-29). UID không trùng (R-19).",
      "items": {"$ref": "#/$defs/CalendarEvent"}
    }
  },
  "$defs": {
    "CalendarEvent": {
      "type": "object",
      "required": ["uid", "date", "summary"],
      "additionalProperties": false,
      "properties": {
        "uid": {
          "type": "string",
          "anyOf": [
            {"pattern": "^gio-([1-9]|[12][0-9]|30)-([1-9]|1[0-2])(n|L)?-[0-9]+-[0-9a-f]+(\\.[0-9a-f]+)*$"},
            {"pattern": "^tet-[0-9]+-(ong-tao|giao-thua|mung-[123])$"},
            {"pattern": "^ram-[0-9]+-([1-9]|1[0-2])n?-(1|15)$"}
          ]
        },
        "date": {"type": "string", "format": "date", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "description": "Ngày dương lịch của sự kiện cả ngày."},
        "summary": {"type": "string", "minLength": 1},
        "description": {"type": "string"}
      }
    }
  }
}
```

Ví dụ hợp lệ (ngày lấy từ 03-ux.md, Ông Nội 15/7, lần tới 16/08/2027):

`{"version": 1, "fileName": "amlich.ics", "mediaType": "text/calendar;charset=utf-8", "prodid": "-//amlich-ics//Am lich ICS//VI", "alarmDaysBefore": 1, "events": [{"uid": "gio-15-7-2027-d4.6e.67.20.4e.1ed9.69", "date": "2027-08-16", "summary": "Giỗ Ông Nội"}]}`

Tương thích: lịch Google/Apple/Outlook nhận ra sự kiện đã nhập qua `UID`, nên dạng UID của R-9 bị đóng băng. Đổi dạng UID làm người dùng bị trùng sự kiện khi nhập lại, vì vậy là thay đổi phá vỡ và cần một ADR mới cùng dòng `Breaking change: ...`. Thêm thuộc tính RFC 5545 mới (ví dụ `DESCRIPTION`) là tương thích, vì ứng dụng lịch bỏ qua thuộc tính không biết. File không có số phiên bản riêng ngoài `PRODID` và `VERSION:2.0` của RFC. `version` trong schema IcsExport chỉ là nhãn logic và không được ghi vào file. Dấu hiệu cụ thể mà bản đọc kiểm (ứng dụng lịch và test) là dòng `VERSION:2.0` cùng dòng `PRODID:-//amlich-ics//Am lich ICS//VI`. IcsExport v1 là file có đúng hai dòng đó trong vỏ `VCALENDAR`. Ứng dụng lịch từ chối file thiếu `VERSION:2.0`.

**GoatCounterHit: yêu cầu mạng duy nhất ra bên thứ ba (KPI 4, R-20).** Chỉ có sau khi PR chèn bộ đếm được merge. Schema giới hạn phần có thể mang dữ liệu người dùng; các tham số khác của đoạn mã đếm (nếu có) phải được liệt kê trong PR chèn bộ đếm sau khi xem tab Network.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "GoatCounterHit",
  "title": "GoatCounterHit",
  "type": "object",
  "required": ["version", "trigger", "path", "requestUrl"],
  "additionalProperties": false,
  "properties": {
    "version": {"type": "integer", "const": 1},
    "trigger": {"const": "page-load", "description": "Đúng 1 yêu cầu mỗi lần tải trang; không gửi khi # đổi."},
    "path": {"const": "/amlich-ics/"},
    "requestUrl": {
      "type": "string",
      "format": "uri",
      "pattern": "^https://[^#]*$",
      "not": {"pattern": "v1\\."},
      "description": "Không chứa ký tự # và không chứa chuỗi v1. của link chia sẻ."
    }
  }
}
```

Ví dụ hợp lệ: `{"version": 1, "trigger": "page-load", "path": "/amlich-ics/", "requestUrl": "https://example.goatcounter.com/count?p=%2Famlich-ics%2F"}` (tên miền là ví dụ). Tương thích: nếu GoatCounter đổi đoạn mã và gửi thêm trường, PR cập nhật đoạn mã phải kiểm tra lại R-20; yêu cầu nào không khớp schema này thì không được merge.

**FeedFile: lịch dựng sẵn công khai (F-10, R-26, R-27, Nice-to-have).**

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "FeedFile",
  "title": "FeedFile",
  "type": "object",
  "required": ["version", "url", "preset", "years", "lang", "hasAlarm", "containsUserData", "maxAgeDays"],
  "additionalProperties": false,
  "properties": {
    "version": {"type": "integer", "const": 1},
    "url": {"enum": ["https://dioletone.github.io/amlich-ics/feeds/tet.ics", "https://dioletone.github.io/amlich-ics/feeds/ram.ics"]},
    "preset": {"enum": ["tet", "ram"]},
    "years": {"const": 10, "description": "Năm dương lịch tính từ ngày tạo, giờ Asia/Ho_Chi_Minh."},
    "lang": {"const": "vi"},
    "hasAlarm": {"const": false},
    "containsUserData": {"const": false},
    "maxAgeDays": {"const": 400, "description": "Smoke báo lỗi khi DTSTAMP cũ hơn số ngày này."}
  }
}
```

Ví dụ hợp lệ: `{"version": 1, "url": "https://dioletone.github.io/amlich-ics/feeds/tet.ics", "preset": "tet", "years": 10, "lang": "vi", "hasAlarm": false, "containsUserData": false, "maxAgeDays": 400}`. Tương thích: URL của hai file là công khai và đã được ứng dụng lịch đăng ký, nên không bao giờ đổi đường dẫn; UID theo IcsExport nên lần làm mới không tạo bản trùng.

## Module contracts

Quy ước: mỗi F-id có đúng một module sở hữu. "Depends on" là danh sách cho phép import, khớp đúng với các lệnh `import` hiện có; `.loop/ci/arch_check.cjs` cấm mọi import khác. Không module nào đọc `location.hash`, `localStorage` hay DOM ngoài MOD-8 (và `applyLang` của MOD-6, nhận `document` qua tham số). Kích thước tác vụ: XS dưới 1 giờ, S dưới nửa ngày.

| F-id | Module sở hữu |
|---|---|
| F-01 | MOD-1 amlich |
| F-02 | MOD-2 gio |
| F-03 | MOD-4 calendar |
| F-04 | MOD-2 gio |
| F-05 | MOD-3 presets |
| F-06 | MOD-3 presets |
| F-07 | MOD-8 app |
| F-08 | MOD-7 share |
| F-09 | MOD-5 ics |
| F-10 | MOD-9 feeds |

### MOD-1 amlich

- Files: amlich.js
- Depends on: none
- Sở hữu: F-01
- Phục vụ: S-01 (ngày âm hôm nay, US-01) qua MOD-8; gọi bởi MOD-2, MOD-3, MOD-8
- Public: `solarToLunar(dd, mm, yy) -> {day, month, year, leap}`; `lunarToSolar(day, month, year, leap = false) -> {day, month, year} | null`; `jdFromDate(dd, mm, yy) -> number`; `jdToDate(jd) -> {day, month, year}`
- Input / output: số nguyên ngày, tháng, năm; luôn tính ở UTC+7 (R-1), không đọc giờ máy. `lunarToSolar` trả `null` khi ngày âm không tồn tại (tháng nhuận không có trong năm đó, hoặc ngày 30 của tháng thiếu); bên gọi quyết định cách lùi (MOD-2). Phạm vi đã kiểm chứng: các ca trong `tests/acceptance/issue-9-amlich.test.mjs` và chuỗi liên tục 2019-2027; ngoài đó chưa kiểm chứng (KPI 1 yêu cầu đối chiếu tay 30 ngày 2026-2036).
- Lỗi: không ném lỗi có chủ đích; đầu vào không phải số nguyên là lỗi của bên gọi.
- Khoảng cách với mã hiện tại: không có. F-01 đã đạt.
- Công sức: XS × 1 (đối chiếu tay 30 ngày với lịch vạn niên in, ghi kết quả; không sửa mã, file test bị khóa).
- Mutation: yes

### MOD-2 gio

- Files: gio.js
- Depends on: MOD-1
- Sở hữu: F-02, F-04
- Phục vụ: S-03 ("Lần tới:", R-5) qua MOD-8; gọi bởi MOD-4, MOD-8
- Public: `gioEvents({name, day, month, leap = false}, {from, years = 10, leapPolicy = "regular" | "both", shortMonth = "prev" | "next"}) -> CalendarEvent[]`
- Input / output: `from` là `YYYY-MM-DD` (hôm nay theo Asia/Ho_Chi_Minh); `years` số nguyên ≥ 1. Trả một sự kiện cho mỗi năm âm có ngày ≥ `from` (hai sự kiện, hậu tố `n` và `L`, khi `leapPolicy` là `"both"` và năm đó có tháng nhuận, R-11). Tiêu đề `Giỗ {tên}`, tên chuẩn hóa NFC; UID theo R-9. Ngày 30 gặp tháng thiếu: lùi về 29, hoặc ngày hôm sau khi `shortMonth` là `"next"` (R-12).
- Lỗi: `RangeError` khi `from` sai dạng, `years` không phải số nguyên ≥ 1, `leapPolicy`/`shortMonth` ngoài giá trị cho phép, hoặc ngày giỗ không đổi được.
- Khoảng cách với mã hiện tại: không có trong module; MOD-4 chưa truyền `shortMonth`.
- Công sức: XS × 1 (đối chiếu F-02, F-04 với test issue-18, 27, 28, 38 rồi cập nhật cờ).
- Mutation: yes

### MOD-3 presets

- Files: presets.js
- Depends on: MOD-1, MOD-6
- Sở hữu: F-05, F-06
- Phục vụ: S-04 (ô "Các ngày Tết", "Rằm và mùng 1", US-05, US-06); gọi bởi MOD-4
- Public: `tetEvents(lunarYear, lang = "vi") -> CalendarEvent[]` (đúng 5 sự kiện, R-13); `ramEvents(solarYear, {vuLan = false, trungThu = false, lang = "vi"}) -> CalendarEvent[]` (R-15, R-16)
- Input / output: năm là số nguyên; `lang` là `"vi"` hoặc `"en"`, giá trị khác dùng `"vi"`. Tiêu đề lấy từ `strings` của MOD-6 theo bảng ở Constraints của 02-prd.md; UID không phụ thuộc ngôn ngữ hay cờ Vu Lan/Trung Thu.
- Lỗi: `RangeError` khi năm không phải số nguyên.
- Khoảng cách với mã hiện tại: không có trong module.
- Công sức: XS × 1 (đối chiếu F-05, F-06 với test issue-16, 17).
- Mutation: yes

### MOD-4 calendar

- Files: calendar.js
- Depends on: MOD-2, MOD-3
- Sở hữu: F-03
- Phục vụ: S-05 ("Tải file .ics", US-03); gọi bởi MOD-8, MOD-9
- Public: `listEvents(list: ShareListV1, {from, years = 10, lang = "vi"}) -> CalendarEvent[]`
- Input / output: trả mọi sự kiện có `from ≤ date < from + years` (R-8), UID trùng chỉ giữ lần đầu (R-19), sắp theo R-29. Trang luôn dùng `years = 10`; chỉ code đổi được (Q-1, phương án A).
- Lỗi: `RangeError` khi `from` sai dạng hoặc `years` không phải số nguyên ≥ 1; mã bộ lạ bị bỏ qua.
- Khoảng cách với mã hiện tại: chưa truyền `vuLan`/`trungThu` từ mã `"vulan"`/`"trungthu"` sang `ramEvents`; chưa truyền `next` thành `shortMonth: "next"`; chưa kiểm tra `years`; chưa sắp xếp theo R-29.
- Công sức: S × 2 (truyền cờ Vu Lan, Trung Thu, `next`; kiểm tra `years` và sắp xếp R-29).
- Mutation: yes

### MOD-5 ics

- Files: ics.js
- Depends on: none
- Sở hữu: F-09
- Phục vụ: S-04 ("Nhắc trước mỗi sự kiện", US-09), S-05 (US-07); gọi bởi MOD-8, MOD-9
- Public: `buildIcs(events: CalendarEvent[], {now = new Date(), alarm = null | {daysBefore}}) -> string`; `escapeText(s) -> string`; `foldLine(line) -> string`
- Input / output: trả văn bản IcsExport: CRLF, UTF-8, vỏ `VCALENDAR` đúng ba dòng như Constraints của 02-prd.md, `DTSTART;VALUE=DATE`, `DTEND` ngày hôm sau, `DTSTAMP` UTC từ `now`. `alarm.daysBefore` số nguyên 1-30 thêm một `VALARM` `ACTION:DISPLAY`, `TRIGGER:-PnD` cho mọi sự kiện (R-24, R-25). Khối VALARM luôn có `DESCRIPTION` bằng tiêu đề sự kiện. Trường `description` của `CalendarEvent` được ghi thành dòng `DESCRIPTION:` (đã escape) của `VEVENT` chỉ khi có mặt và khác chuỗi rỗng. Hiện không module nào (MOD-2, MOD-3, MOD-4) đặt trường này, nên file MVP không có dòng `DESCRIPTION` nào ngoài khối VALARM. Escape theo RFC 5545 §3.3.11, gấp dòng ở 75 octet không cắt đôi ký tự UTF-8.
- Lỗi: `RangeError` khi `date` không phải ngày có thật hoặc `daysBefore` ngoài 1-30.
- Khoảng cách với mã hiện tại: không có trong module; mặc định "Trước 1 ngày" nằm ở MOD-8.
- Công sức: XS × 1 (đối chiếu F-09 với test issue-19, 40).
- Mutation: yes

### MOD-6 i18n

- Files: i18n.js
- Depends on: none
- Sở hữu: không có tính năng riêng; module dùng chung, cung cấp chuỗi hai ngôn ngữ cho biểu mẫu của MOD-8 và tiêu đề sự kiện cho bộ Tết, bộ rằm của MOD-3
- Phục vụ: S-01 (nút đổi ngôn ngữ, US-07) và nhãn của S-01 đến S-05; gọi bởi MOD-3, MOD-8
- Public: `strings: {vi, en}` (hai bộ khóa giống nhau); `STORAGE_KEY = "amlich-ics.lang"`; `pickLang(stored, browserLang) -> "vi" | "en"` (R-17); `applyLang(doc, lang) -> void` (đặt chữ cho phần tử có `data-i18n` bằng `textContent`)
- Input / output: `pickLang` không ném lỗi; giá trị lạ trả theo ngôn ngữ trình duyệt.
- Lỗi: applyLang không ném lỗi. lang khác "vi"/"en" thì dùng "vi" (giống pickLang và MOD-3). Key data-i18n không có trong strings thì giữ nguyên text đang có của phần tử. doc null/undefined thì không làm gì và return.
- Khoảng cách với mã hiện tại: thiếu khóa cho thông báo lỗi R-4, R-19, câu rỗng R-6, ô "Các ngày Tết", "Rằm và mùng 1", "ngày hôm sau".
- Công sức: XS × 1 (thêm khóa vi/en; test `tests/i18n.test.mjs` kiểm hai bộ khóa bằng nhau).

### MOD-7 share

- Files: share.js
- Depends on: none
- Sở hữu: F-08
- Phục vụ: S-03 (danh sách khi mở link, gợi ý gửi link, US-08); gọi bởi MOD-8
- Public: `encodeList(list: ShareListV1) -> string` (chuỗi `v1.…`, không có `#`); `decodeList(s: string) -> ShareListV1`
- Input / output: theo schema ShareListV1 và quy tắc đọc R-22, R-23. `decodeList(encodeList(x))` bằng `x` với mọi `x` hợp lệ.
- Lỗi: `decodeList` không bao giờ ném lỗi; đầu vào hỏng trả `{gio: [], presets: []}`.
- Khoảng cách với mã hiện tại: chưa ghi/đọc `next`; mục có `leap` không phải boolean đang bị bỏ thay vì coi là `false`; tên rỗng sau khi cắt khoảng trắng chưa bị bỏ; mã bộ lạ, mã trùng và `vulan`/`trungthu` không kèm `ram` chưa được lọc; `both` khi `leap` là false chưa bị tắt.
- Công sức: S × 2 (thêm `next` vào bản ghi và bản đọc; quy tắc đọc R-22 cho mục và mã bộ). Đây là module rủi ro nhất, làm trước: định dạng link là hợp đồng công khai; một link đã gửi đi không sửa được, nên lỗi ghi sai sẽ tồn tại mãi trong tin nhắn của người dùng.
- Mutation: yes

### MOD-8 app

- Files: app.js, index.html
- Depends on: MOD-1, MOD-2, MOD-4, MOD-5, MOD-6, MOD-7
- Sở hữu: F-07
- Phục vụ: S-01, S-02, S-03, S-04, S-05 (US-01 đến US-09) và S-06 (ba đường dẫn "Thêm vào" cùng địa chỉ https trong `index.html`, US-12, Nice-to-have, hoãn); là module duy nhất chạm DOM, `location.hash`, `localStorage` và `Blob`
- Public: không có hàm export. Hợp đồng là DOM: `#today-lunar-date`, `#lang-toggle`, `#gio-form` (ô `name`, `day`, `month`, `leap`, `both`, `next`), `#gio-list`, ô bộ Tết/rằm/Vu Lan/Trung Thu, `#reminder`, `#download-ics`, một vùng `role="alert"` và một vùng `role="status"`. Sự kiện: `submit` của form, `click` nút Xóa, `change` ô bộ, `click` tải file, `hashchange`.
- Input / output: vào là ô nhập và phần `#`; ra là phần `#` mới (qua MOD-7), nhãn trên trang (chỉ `textContent`) và file `amlich.ics` (qua MOD-4, MOD-5). Hôm nay luôn tính ở UTC+7 (R-2).
- Lỗi: nhập sai hiện đúng 1 thông báo R-4 và đưa tiêu điểm về ô sai; lỗi khi tạo file (mọi ngoại lệ của MOD-4/MOD-5) hiện thông báo R-19 trong `role="alert"`, không tải file; `localStorage` bị chặn thì im lặng.
- Khoảng cách với mã hiện tại: form chưa báo lỗi R-4 (đang bỏ qua im lặng); chưa có `try/catch` và thông báo R-19; chưa có câu rỗng R-6; chưa có ô "ngày hôm sau", "Các ngày Tết", "Rằm và mùng 1"; mặc định nhắc còn "Không nhắc" (US-09 đổi thành "Trước 1 ngày"); chưa có thẻ CSP; chưa có bộ đếm GoatCounter.
- Công sức: S × 4 (kiểm tra R-4 và vùng lỗi; ô `next` và ô bộ Tết/rằm cùng R-18; R-19 và câu rỗng R-6; thẻ CSP), XS × 1 (mặc định nhắc US-09), S × 1 (PR riêng chèn GoatCounter kèm kiểm tra R-20).

### MOD-9 feeds

- Files: scripts/build-feeds.mjs, feeds/**
- Depends on: MOD-4, MOD-5
- Sở hữu: F-10
- Phục vụ: S-06 (Lịch dựng sẵn, US-10, US-11, US-12; Nice-to-have, hoãn)
- Public: `buildFeeds({from}) -> {"feeds/tet.ics": string, "feeds/ram.ics": string}`; chạy dòng lệnh `node scripts/build-feeds.mjs` ghi hai file
- Input / output: `from` là hôm nay theo Asia/Ho_Chi_Minh; mỗi file theo FeedFile: một bộ, tiếng Việt, 10 năm, không VALARM, không dữ liệu người dùng (R-26).
- Lỗi: ném lỗi và thoát với mã khác 0, làm workflow `pages` đỏ; GitHub Pages giữ bản đã đăng trước (R-27).
- Khoảng cách với mã hiện tại: chưa có. Cần thêm bước chạy script và `schedule: cron "0 0 1 1 *"` vào `pages.yml`, kiểm tra độ cũ 400 ngày vào smoke, và ba đường dẫn "Thêm vào" của S-06 trong `index.html` (thuộc MOD-8).
- Công sức: S × 3 (script; bước workflow và lịch hẹn; kiểm tra độ cũ trong smoke). Chỉ làm khi chủ sản phẩm đưa F-10 vào vòng.

Thứ tự làm đề xuất cho P5: MOD-7 (rủi ro nhất), MOD-4, MOD-6, MOD-8, rồi các tác vụ XS đối chiếu cờ của MOD-1, MOD-2, MOD-3, MOD-5; MOD-9 sau cùng. Tổng: 9 tác vụ S (MOD-4 S × 2, MOD-7 S × 2, MOD-8 S × 4 + S × 1) và 6 tác vụ XS (MOD-1, MOD-2, MOD-3, MOD-5, MOD-6, MOD-8 mỗi module XS × 1) cho MVP cùng F-09; thêm 3 tác vụ S cho F-10 (MOD-9).

## Non-functional requirements

Các con số là đề xuất kèm cách đo; chưa có số liệu nền.

- Security: (1) Không `eval`, `new Function`, `innerHTML` hay `insertAdjacentHTML` với dữ liệu người dùng; tên chỉ hiển thị bằng `textContent` (đo: grep trong CI trả 0 kết quả cho các từ đó trong `*.js`). (2) Thêm thẻ meta với `http-equiv="Content-Security-Policy"` vào phần head của `index.html` (GitHub Pages không cho đặt header), nội dung: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`. `'unsafe-inline'` cho style là cần vì có hai nguồn style nội tuyến. Thứ nhất là thuộc tính `style=` viết sẵn trong `index.html` (nút `#lang-toggle`, nút gửi của `#gio-form`, `#reminder`, `#download-ics`). Thứ hai là thuộc tính `style` mà `app.js` đặt cho nút Xóa. Chỉ bỏ được `'unsafe-inline'` khi chuyển cả hai nguồn sang một file CSS riêng. Khi chèn GoatCounter, chỉ thêm đúng miền script và miền đếm của GoatCounter vào `script-src`/`connect-src`/`img-src`. (3) Trong file .ics, `\` `;` `,` và xuống dòng được escape (RFC 5545 §3.3.11), nên tên chứa `\r\nBEGIN:VEVENT` không tạo được sự kiện giả. (4) Không có giới hạn độ dài link hay số mục (Q-7, phương án A); 100 ngày giỗ × tên 100 ký tự vẫn dưới 3% trần 2MB của Chrome. (5) CI: action ghim theo SHA commit, gitleaks quét bí mật trên mỗi PR, quyền workflow mặc định `contents: read`.
- Privacy: dữ liệu cá nhân là tên người đã khuất và ngày giỗ. Nơi nằm: phần `#` của URL, lịch sử trình duyệt, file `amlich.ics` của người dùng. Thời gian lưu phía sản phẩm: 0 ngày. Số yêu cầu mạng chứa tên, ngày giỗ hoặc phần `#`: 0 (R-20). Sau khi trang tải xong, thêm, xóa, bật bộ và tải file tạo 0 yêu cầu mạng (đo: tab Network, cột số yêu cầu không tăng). `localStorage`: 1 khóa, 2 giá trị có thể, giữ đến khi người dùng xóa. GoatCounter: 1 yêu cầu mỗi lần tải trang, IP và User-Agent chỉ giữ trong bộ nhớ 8 giờ, không lưu xuống đĩa (00-research.md). Lịch dựng sẵn chứa 0 dữ liệu người dùng.
- Performance: (1) `listEvents` + `buildIcs` cho 20 ngày giỗ + bộ Tết + bộ rằm với N = 10 dưới 1 giây, trung vị 5 lần đo bằng `performance.now()` trên Chrome máy tính (02-prd.md). (2) Sự kiện `load` dưới 3 giây trên "Fast 4G" của Chrome DevTools, bộ nhớ đệm trống. (3) Tổng `index.html` + `*.js` dưới 100 KB chưa nén, đo bằng `wc -c index.html *.js` (đề xuất, vì trang không có bước build và mỗi file tải riêng). (4) Mở link 100 mục dựng xong danh sách dưới 200 ms (đề xuất, đo bằng `performance.now()` quanh `loadFromHash`).
- Reliability: (1) Tỉ lệ lỗi tạo file: 0 lỗi trên mọi ca unit và acceptance trong CI. Mọi danh sách hợp lệ theo R-4 phải tạo được file. Lỗi bất ngờ còn lại hiện thông báo R-19, không tải file nào. (2) Quy tắc thử lại: trang không tự thử lại (0 lần). Người dùng tải lại trang rồi bấm lại; danh sách được giữ nhờ phần `#`. (3) Yêu cầu tới GoatCounter lỗi hoặc bị chặn: 0 lần thử lại, 0 thông báo, mọi chức năng của trang vẫn chạy. (4) GitHub Pages: không cam kết SLA (ADR-1). Smoke chạy 1 lần sau mỗi deploy; smoke đỏ phải được sửa trước PR tính năng kế tiếp.
- Logging / observability: trang không ghi log và không gửi lỗi đi đâu; `console` không bao giờ in tên hay phần `#`. Trường duy nhất ra ngoài: đường dẫn `/amlich-ics/` gửi GoatCounter (schema GoatCounterHit). Tín hiệu và ngưỡng cảnh báo: CI đỏ trên PR chặn merge (0 test được phép đỏ); `main` đỏ sau merge thì bộ kiểm tra sau merge của vòng lặp tự revert; smoke đỏ sau deploy là cảnh báo trang hỏng, phải sửa trước PR tính năng kế tiếp; lịch dựng sẵn có `DTSTAMP` cũ hơn 400 ngày làm smoke đỏ (R-27); KPI 4 dưới 100 lượt ghé trong 07/01/2027 đến 05/02/2027 (giờ Asia/Ho_Chi_Minh) được ghi vào P8 để xem lại vấn đề. Mutation testing chỉ báo cáo, không chặn merge. Harness mở issue `type:test` khi điểm mutation của các module `Mutation: yes` dưới 70% (`thresholds.low` trong `.loop/ci/arch_check.cjs`). Mục tiêu là từ 90% trở lên (`thresholds.high`).
- Accessibility và trình duyệt: WCAG 2.2 AA, vùng bấm tối thiểu 24 × 24 CSS px; 2 phiên bản ổn định mới nhất tại 17/12/2026 của Chrome, Edge, Firefox (máy tính) và Safari (macOS, iOS), theo 02-prd.md.

Mô hình đe dọa STRIDE-lite theo ranh giới:

| Ranh giới | Đe dọa | Cách chặn | Rủi ro còn lại |
|---|---|---|---|
| Phần `#` (ShareListV1) | Tampering/XSS: tên chứa thẻ script hay thẻ img có thuộc tính onerror | MOD-8 chỉ dùng `textContent`; CSP `script-src 'self'` | Thấp |
| Phần `#` | Tampering: JSON sai kiểu, `day` 31, base64 hỏng, `__proto__` | `decodeList` không ném lỗi, kiểm từng trường, chỉ chép khóa đã biết | Thấp |
| Phần `#` | Spoofing: người khác gửi link có ngày giỗ sai | Danh sách hiện đủ trước khi tải; không có gì tự chạy | Người dùng phải tự xem lại; chấp nhận |
| Phần `#` | Denial of service: link vài MB làm treo tab | Giải mã tuyến tính, chỉ chạy trong tab của người mở | Chấp nhận theo Q-7 (không giới hạn) |
| Phần `#` | Information disclosure: link lộ tên qua lịch sử, tin nhắn | Phần `#` không gửi lên máy chủ; gợi ý ở S-03 nói rõ tên nằm trong link | Ai có link đều đọc được tên; chấp nhận, nói rõ trên trang |
| File `amlich.ics` | Tampering: tên chứa CRLF hay `;` chèn thuộc tính iCalendar | `escapeText` + `foldLine` (MOD-5), có test | Thấp |
| `localStorage` | Tampering: giá trị lạ | `pickLang` chỉ nhận `"vi"`/`"en"` | Không đáng kể |
| GoatCounter | Information disclosure: gửi phần `#` | Schema GoatCounterHit; kiểm tra tab Network trước khi merge (R-20) | Đoạn mã bên thứ ba có thể đổi; xem ADR-6 |
| GoatCounter | Tampering/Elevation: script bên thứ ba bị thay | CSP chỉ cho đúng một miền; không cấp quyền gì khác | Script đó chạy cùng quyền trang; chấp nhận để đo KPI 4 |
| Repo và CI | Bí mật trong repo, action bị thay | gitleaks; action ghim SHA; quyền `contents: read` | Thấp |
| feeds/*.ics | Information disclosure | Script chỉ nhận `presets`, không có đường vào cho tên | Không đáng kể |
| Toàn hệ thống | Repudiation, Elevation | Không tài khoản, không vai trò, không dữ liệu dùng chung | Không áp dụng |

## ADRs

### ADR-1: Trang tĩnh, không máy chủ ứng dụng

- Bối cảnh: tên người đã khuất là dữ liệu riêng của gia đình; brief loại link đăng ký động và tài khoản; repo đang host trên GitHub Pages.
- Quyết định: mọi phép tính chạy trong trình duyệt; GitHub Pages chỉ phục vụ file tĩnh. Đã loại route `/api/feed?d=...` trên Vercel (docs/ideas.md) vì tên sẽ đi qua máy chủ và log, thêm phí và thêm một nơi phải vận hành.
- Hệ quả và rủi ro: tốt: 0 dữ liệu người dùng phía sản phẩm, không phí máy chủ. Xấu: không có lịch đăng ký tự cập nhật cho ngày giỗ riêng, người dùng phải nhập lại file sau 10 năm hoặc khi đổi danh sách; Google chỉ cho nhập file trên máy tính; khả dụng phụ thuộc GitHub Pages, không SLA.

### ADR-2: JavaScript thuần, ES module, không bước build, không thư viện

- Bối cảnh: mã hiện có là 8 file ES module nhỏ, test bằng `node --test` có sẵn trong Node 22; vòng lặp hằng ngày cần PR nhỏ, CI nhanh.
- Quyết định: giữ JavaScript thuần, không `package.json`, không bundler. Đã loại React/Vite vì thêm phụ thuộc, bước build và kích thước tải cho một trang một form; đã loại Jest/Vitest vì `node:test` đủ dùng. Công cụ chỉ chạy trong CI (Stryker, Playwright) được cài tạm bằng `npx`/`npm install --no-save`, không vào trang.
- Hệ quả và rủi ro: tốt: không lỗ hổng chuỗi cung ứng ở runtime, mã chạy thẳng trên trình duyệt. Xấu: không có kiểm tra kiểu (chỉ JSDoc), mỗi module là một yêu cầu HTTP riêng; DOM phải viết tay nên MOD-8 dễ phình, cần giữ logic thuần ở các module khác.

### ADR-3: Danh sách nằm trong phần # của URL, dạng v1 + base64url JSON

- Bối cảnh: F-08 cần gửi đúng danh sách cho người thân mà không gửi lên máy chủ; phần `#` không đi tới máy chủ (00-research.md).
- Quyết định: `#v1.` + base64url của JSON UTF-8 (ShareListV1). Đã loại query string (`?d=`) vì nó đi tới GitHub Pages và có thể vào log; đã loại lưu danh sách trong `localStorage` vì không chia sẻ được và có thể bị chặn; đã loại nén bằng thư viện (ví dụ lz-string) vì thêm phụ thuộc trong khi danh sách thật chỉ vài trăm byte.
- Hệ quả và rủi ro: tốt: không lưu gì phía sản phẩm, nút Quay lại hoàn tác được thao tác xóa. Xấu: link chứa tên ở dạng chỉ mã hóa, không mã hóa bảo mật; ai có link đều đọc được; link dài khi danh sách lớn; định dạng không bao giờ được đổi kiểu phá vỡ vì link cũ không thu hồi được.

### ADR-4: Trải từng lần xuất hiện thành VEVENT cả ngày, UID ổn định

- Bối cảnh: ứng dụng lịch không lặp theo âm lịch; RFC 7529 cho phép bỏ qua `RSCALE` (00-research.md).
- Quyết định: mỗi lần giỗ, Tết, rằm là một `VEVENT` `DTSTART;VALUE=DATE` riêng trong 10 năm, UID theo R-9 để nhập lại không trùng. Đã loại `RRULE:RSCALE=CHINESE` vì ứng dụng có thể bỏ qua cả sự kiện và vì lịch Trung Quốc lệch lịch Việt ở một số năm; đã loại `RRULE:FREQ=YEARLY` theo ngày dương vì sai ngay năm sau.
- Hệ quả và rủi ro: tốt: mọi ứng dụng lịch hiển thị đúng. Xấu: file lớn hơn (bộ rằm khoảng 250 sự kiện cho 10 năm); sau 10 năm phải tải lại; xóa một ngày giỗ khỏi danh sách không xóa được sự kiện đã nhập; đổi dạng UID sẽ gây trùng hàng loạt.

### ADR-5: Tự cài thuật toán Hồ Ngọc Đức ở UTC+7 trong amlich.js

- Bối cảnh: độ đúng của ngày là cả sản phẩm (KPI 1); năm 1985 Tết Việt và Tết Trung Quốc lệch một tháng.
- Quyết định: giữ `amlich.js` tự cài, múi giờ cố định UTC+7, khóa bằng `tests/acceptance/issue-9-amlich.test.mjs`. Đã loại `Intl.DateTimeFormat` với lịch `chinese` vì tính theo giờ Trung Quốc; đã loại thư viện âm lịch từ npm vì thêm phụ thuộc và phần lớn tính theo lịch Trung Quốc.
- Hệ quả và rủi ro: tốt: không phụ thuộc, kiểm soát được múi giờ. Xấu: giá trị bảng đối chiếu lấy từ chính thuật toán, nên lỗi chung của thuật toán không bị bắt; cần đối chiếu tay với lịch vạn niên in (KPI 1); trang gốc của thuật toán đã trả 404.

### ADR-6: GoatCounter là bên thứ ba duy nhất, chỉ để đếm lượt ghé

- Bối cảnh: KPI 4 cần số lượt ghé trong mùa Tết; brief quyết định dùng GoatCounter (commit 9b80a92). Đây là truy cập mạng mới nên cần ADR (P4-C11).
- Quyết định: chèn đoạn mã GoatCounter vào `index.html` bằng một PR riêng, chỉ khi kiểm tra R-20 đạt; CSP chỉ mở đúng miền của nó. Đã loại Google Analytics vì dùng cookie và gửi nhiều dữ liệu hơn; đã loại "không đo gì" vì khi đó KPI 4 không có số; đã loại đếm bằng log GitHub Pages vì chủ repo không đọc được log đó.
- Hệ quả và rủi ro: tốt: có số lượt ghé mà không lưu IP. Xấu: một script bên thứ ba chạy cùng quyền trang và có thể đổi nội dung; lượt ghé không phải số người; nếu PR trễ sau 07/01/2027 thì lỡ mùa Tết. Giảm thiểu: kiểm tra tab Network ở mỗi lần đổi đoạn mã; cân nhắc tự host bản sao cố định của đoạn mã sau khi kiểm tra giấy phép.

### ADR-7: Lịch dựng sẵn tạo bằng script Node trong workflow pages

- Bối cảnh: F-10 (Nice-to-have) cần hai file `.ics` công khai được làm mới; lịch hẹn GitHub Actions tự tắt sau 60 ngày repo không hoạt động.
- Quyết định: `scripts/build-feeds.mjs` gọi MOD-4 và MOD-5, chạy trong `pages.yml` ở mỗi lần deploy `main` và theo `cron: "0 0 1 1 *"`; smoke đỏ khi file cũ hơn 400 ngày. Không thêm thư viện. Đã loại việc commit file sinh sẵn vào repo vì dễ quên làm mới và làm diff lớn; đã loại chỉ dựa vào lịch hẹn vì có thể bị tắt.
- Hệ quả và rủi ro: tốt: tái dùng đúng mã của trang nên UID và ngày khớp file tải về. Xấu: deploy chậm thêm vài giây; nếu repo ngừng hoạt động lâu, file chỉ được phát hiện cũ khi smoke chạy, mà smoke chỉ chạy sau deploy; Outlook có thể mất hơn 24 giờ để thấy bản mới.
