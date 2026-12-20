# PRD: Âm lịch ICS: ngày giỗ, Tết và rằm trong lịch bạn đang dùng

## Assumptions & Dependencies

- Thuật ngữ dùng thống nhất trong tài liệu:
  - "ngày giỗ": một mục gồm tên người đã khuất, ngày âm (1-30), tháng âm (1-12), cờ "tháng nhuận", cờ "cả hai tháng" và cờ "ngày hôm sau".
  - "ngày âm" / "ngày dương": ngày theo âm lịch Việt Nam / ngày theo dương lịch (Gregorian).
  - "tháng nhuận": tháng âm lặp lại trong năm âm có 13 tháng; "tháng thiếu": tháng âm chỉ có 29 ngày.
  - "bộ Tết", "bộ rằm": nhóm sự kiện dựng sẵn (F-05, F-06), lưu trong link bằng mã `"tet"` và `"ram"`; hai tùy chọn tiêu đề của bộ rằm lưu bằng mã `"vulan"` và `"trungthu"`.
  - "link chia sẻ": địa chỉ trang có phần `#v1.…` chứa danh sách (F-08).
  - "file .ics": file lịch theo RFC 5545 người dùng tải về và nhập vào Google/Apple/Outlook.
  - "lời nhắc": khối VALARM trong mỗi sự kiện (F-09).
  - "khoảng thời gian của file": mọi ngày dương D với hôm nay ≤ D < cùng ngày, cùng tháng của năm (năm nay + N). N là số năm. Trên trang, N luôn là 10 (mặc định của F-03). Mô-đun `listEvents` trong `calendar.js` nhận N là số nguyên ≥ 1, chỉ chỉnh được trong code (chủ sản phẩm đã chọn phương án A, Q-1). Áp dụng chung cho giỗ, bộ Tết và bộ rằm (R-8).
  - "lịch dựng sẵn": hai file `feeds/tet.ics` và `feeds/ram.ics` đăng trên GitHub Pages để đăng ký theo URL (F-10, Nice-to-have).
  - "MVP" / "Nice-to-have": theo 01-brief.md, MVP gồm đúng các F-id có `"must": true` trong features.json; story của F-id `"must": false` được viết đủ nhưng hoãn sau vòng này (xem bảng phạm vi ở đầu User stories).
- Phụ thuộc: thuật toán Hồ Ngọc Đức trong `amlich.js`; bảng đối chiếu bị khóa `tests/acceptance/issue-9-amlich.test.mjs` là nguồn sự thật cho F-01 (features.json F-01 trỏ tới file này).
- Phụ thuộc: GitHub Pages phục vụ trang tĩnh `https://dioletone.github.io/amlich-ics/`. GitHub Actions chạy lịch hẹn theo giờ UTC và tự tắt lịch hẹn sau 60 ngày repo không có hoạt động (xem 00-research.md), nên F-10 không được chỉ dựa vào lịch hẹn (R-27).
- Phụ thuộc: bộ đếm lượt ghé GoatCounter. 01-brief.md quyết định chèn nó vào `index.html` để đo KPI 4, bằng một PR riêng (hiện `index.html` chưa có). Đây là bên thứ ba duy nhất trang gửi yêu cầu mạng tới. GoatCounter nhận IP và User-Agent để nhận diện phiên, chỉ giữ trong bộ nhớ 8 giờ và không lưu xuống đĩa (xem 00-research.md). Việc nó không nhận phần `#` của URL, nơi chứa tên người đã khuất, là giả định; 01-brief.md (Risks) yêu cầu kiểm tra bằng tab Network trước khi merge PR chèn bộ đếm. R-20 và NFR quyền riêng tư biến kiểm tra đó thành tiêu chí chấp nhận.
- Phụ thuộc: Google Calendar chỉ cho nhập file và đăng ký lịch trên trình duyệt máy tính. Outlook làm mới lịch đăng ký khoảng 3-6 giờ một lần, có thể hơn 24 giờ. iPhone đăng ký được lịch bằng URL của file .ics (xem 00-research.md).
- Giả định (chưa có nguồn, xem 00-research.md): Google Calendar và Apple Calendar giữ VALARM khi nhập file; sự kiện cả ngày (`DTSTART;VALUE=DATE`) hiện cùng một ngày ở mọi múi giờ; với sự kiện cả ngày, `TRIGGER:-P1D` hiện lời nhắc lúc 00:00 giờ máy của ngày hôm trước. Cả ba được ghi đạt/không đạt trong buổi thử nghiệm KPI 2 của brief.
- Giả định: đường dẫn "Thêm vào Google" dạng `https://calendar.google.com/calendar/r?cid=…` và "Thêm vào Outlook" dạng `https://outlook.live.com/calendar/0/addfromweb?url=…` mở đúng màn hình đăng ký. Chưa có tài liệu chính thức cho hai dạng này, nên trang luôn hiện kèm địa chỉ https của lịch để người dùng dán tay theo cách Google và Microsoft có hướng dẫn (R-28).
- Giả định: người dùng sao chép địa chỉ trên thanh địa chỉ để gửi link chia sẻ; không F-id nào yêu cầu nút sao chép.
- Giả định: đoạn mã GoatCounter chỉ gửi một lượt đếm khi trang tải, không gửi thêm khi phần `#` đổi (chưa có nguồn; R-20 kiểm tra điều này).
- Mọi "hôm nay" trong ví dụ là ngày theo giờ Asia/Ho_Chi_Minh (UTC+7). Mọi ngày trong ví dụ lấy từ test chấp nhận đang có trong repo (issue-16, 17, 18, 27, 28, 30) hoặc suy ra trực tiếp từ chúng (ví dụ 23 tháng Chạp = giao thừa ngày 29 trừ 6 ngày). Riêng ví dụ biên 29/02 của R-8 dựa trên mùng 1 Tết năm 2034 là 19/02/2034; test P5 phải lấy giá trị này từ bộ đổi lịch F-01, không gõ tay.

## Constraints

- Trang tĩnh, chạy hoàn toàn trên trình duyệt: không máy chủ ứng dụng, không tài khoản, không cơ sở dữ liệu.
- Permissions: một vai trò, không đăng nhập. Mọi người mở trang, kể cả người mở link chia sẻ, có cùng quyền xem, thêm, xóa, bật bộ và tải file. Lý do: không có máy chủ hay dữ liệu dùng chung cần bảo vệ; danh sách chỉ nằm trong link và trên thiết bị của người đó (chi tiết ở mục Permissions cuối tài liệu).
- Ngày âm luôn tính theo múi giờ cố định UTC+7 (Asia/Ho_Chi_Minh), dù máy người dùng ở múi giờ nào.
- Không dùng `RRULE` hay `RSCALE`: mỗi lần xuất hiện là một `VEVENT` cả ngày riêng (RFC 7529 cho phép ứng dụng bỏ qua RSCALE, xem 00-research.md).
- Danh sách chỉ nằm trong phần `#` của URL, phần này không được gửi lên máy chủ (xem 00-research.md). `localStorage` chỉ lưu lựa chọn ngôn ngữ với khóa `"amlich-ics.lang"`, giá trị `"vi"` hoặc `"en"`. Số năm và lời nhắc không lưu ở đâu cả: mỗi lần mở trang trở về mặc định.
- Giao diện có hai ngôn ngữ: tiếng Việt và tiếng Anh, chuỗi lưu theo khóa trong `i18n.js`, hai bộ khóa phải giống nhau.
- Định dạng dữ liệu:
  - Ngày âm hiển thị dạng `d/m` không thêm số 0 ("15/7"); ngày âm hôm nay dạng `d/m/yyyy` với năm âm ("1/1/2027").
  - Ngày dương hiển thị dạng `DD/MM/YYYY` ("16/08/2027") ở cả hai ngôn ngữ, theo dương lịch, giờ Asia/Ho_Chi_Minh.
  - Trong file .ics: `DTSTART;VALUE=DATE:YYYYMMDD`, `DTEND` là ngày hôm sau, `DTSTAMP` giờ UTC dạng `YYYYMMDDTHHMMSSZ`, xuống dòng CRLF, mã UTF-8.
  - Vỏ file .ics: dòng đầu `BEGIN:VCALENDAR`, tiếp theo đúng ba dòng `VERSION:2.0`, `PRODID:-//amlich-ics//Am lich ICS//VI`, `CALSCALE:GREGORIAN`, rồi các `VEVENT`, dòng cuối `END:VCALENDAR`. File không có `METHOD` và không có tên lịch (`X-WR-CALNAME`), nên sự kiện được nhập vào lịch mà người dùng chọn. Mỗi `VEVENT` có `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY`.
  - Số năm N: số nguyên, đơn vị là năm dương lịch tính từ hôm nay (giờ Asia/Ho_Chi_Minh). Trên trang luôn là 10. Ở mô-đun `listEvents`, tham số `years` là số nguyên ≥ 1, mặc định 10 (Q-1).
  - Tên người đã khuất (`name`): chuỗi người dùng nhập, đã cắt khoảng trắng hai đầu trước khi lưu vào danh sách và link; giữ nguyên chữ hoa/thường và khoảng trắng ở giữa. Tên được chuẩn hóa NFC khi tạo `SUMMARY` và UID. Độ dài tối đa: không giới hạn; số ngày giỗ trong một danh sách cũng không giới hạn (chủ sản phẩm đã chọn phương án A, Q-7); dòng dài trong file được gấp theo NFR bảo mật.
  - Link chia sẻ ShareListV1 (R-21): `v1.` + base64url (không đệm `=`) của JSON UTF-8 `{"gio": [...], "presets": [...]}`. Mỗi mục `gio` có `name` (chuỗi), `day` (số nguyên 1-30, ngày âm), `month` (số nguyên 1-12, tháng âm), `leap` (true/false). Khóa `both` chỉ có mặt, với giá trị `true`, khi `leap` là true và ô "cả hai tháng" được đánh dấu. Khóa `next` chỉ có mặt, với giá trị `true`, khi `day` là 30 và ô "ngày hôm sau" được đánh dấu. Không bao giờ ghi `"both": false` hay `"next": false`. Khi đọc link, `both` khác `true` hoặc đi kèm `leap` false, và `next` khác `true` hoặc đi kèm `day` khác 30, được coi là tắt; mục vẫn được giữ. `presets` là mảng mã trong `"tet"`, `"ram"`, `"vulan"`, `"trungthu"`; khi ghi, mỗi mã có mặt tối đa một lần, và `"vulan"`, `"trungthu"` chỉ được ghi khi có `"ram"`. Quy tắc khi đọc link: (1) mã lạ bị bỏ qua; (2) mã trùng (ví dụ `["tet", "tet"]`) được tính một lần; (3) `"vulan"` hoặc `"trungthu"` không có `"ram"` đi kèm bị bỏ qua (ô tương ứng tắt); (4) `leap` khác `true` được coi là `false`; (5) mục `gio` bị bỏ khi `name` không phải chuỗi hoặc rỗng sau khi cắt khoảng trắng, hoặc khi `day`/`month` không phải số nguyên JSON trong phạm vi 1-30 / 1-12 (chuỗi `"15"`, số `2.5`, `0`, `31`, `13` đều bị bỏ); các mục còn lại giữ nguyên thứ tự. Độ dài link: không kiểm tra, không cảnh báo (chủ sản phẩm đã chọn phương án A, Q-7).
  - UID (R-9): giỗ `gio-{ngày}-{tháng}{hậu tố}-{năm âm}-{khóa tên}@amlich-ics`. Hậu tố là rỗng (giỗ tháng thường), `n` (giỗ tháng nhuận, lần cúng ở tháng thường) hoặc `L` (lần cúng ở tháng nhuận khi bật "cả hai tháng"). Khóa tên là mã điểm Unicode (code point) của từng ký tự trong tên đã cắt khoảng trắng và chuẩn hóa NFC, viết hệ 16 bằng chữ thường, không thêm số 0 ở đầu, nối bằng dấu `.`. Ví dụ: "Ô" (U+00D4) là `d4`, khoảng trắng là `20`, "ộ" (U+1ED9) là `1ed9`, chữ Nôm "𡨸" (U+21A38, ngoài BMP) là một mã `21a38`, không tách thành hai nửa surrogate. Tết `tet-{năm âm}-{ong-tao|giao-thua|mung-1|mung-2|mung-3}@amlich-ics` (năm âm là năm mới; ông Táo và giao thừa thuộc cuối năm âm trước). Rằm `ram-{năm âm}-{tháng}{n nếu nhuận}-{1|15}@amlich-ics`.
- Tiêu đề sự kiện (SUMMARY) theo ngôn ngữ giao diện lúc tải; tiêu đề giỗ luôn là `Giỗ {tên}` ở cả hai ngôn ngữ:

| Sự kiện | Tiếng Việt | Tiếng Anh |
|---|---|---|
| 23 tháng Chạp | Ông Công ông Táo (23 tháng Chạp) | Kitchen Gods' Day (23rd of the 12th lunar month) |
| Ngày cuối tháng Chạp | Giao thừa | Lunar New Year's Eve |
| Mùng 1/2/3 tháng Giêng | Mùng 1 Tết / Mùng 2 Tết / Mùng 3 Tết | Lunar New Year (Tết), day 1 / day 2 / day 3 |
| Mùng 1 tháng m | Mùng 1 tháng {m} | New moon (1st of lunar month {m}) |
| Rằm tháng m | Rằm tháng {m} | Full moon (15th of lunar month {m}) |
| Tháng nhuận (thay {m}) | {m} nhuận | {m} (leap) |
| Rằm tháng 7 khi bật Vu Lan | Vu Lan (rằm tháng 7) | Vu Lan (15th of the 7th lunar month) |
| Rằm tháng 8 khi bật Trung Thu | Trung Thu (rằm tháng 8) | Mid-Autumn Festival (15th of the 8th lunar month) |

- Ngoài phạm vi (theo 01-brief.md): link đăng ký động có máy chủ, tài khoản, thông báo đẩy, giờ hoàng đạo, âm lịch nước khác.

### Non-functional requirements

Các con số dưới đây là đề xuất kèm cách đo; chưa có số liệu nền.

- Hiệu năng: tạo file cho 20 ngày giỗ + bộ Tết + bộ rằm với N = 10 mất dưới 1 giây. Đo bằng `performance.now()` quanh `listEvents` + `buildIcs` trên Chrome máy tính, lấy trung vị 5 lần. Trang tải xong (sự kiện `load`) dưới 3 giây trên mạng giả lập "Fast 4G" của Chrome DevTools, bộ nhớ đệm trống.
- Khả dụng: không cam kết SLA; trang phụ thuộc GitHub Pages. Smoke test CI (`.github/workflows/smoke.yml`) phát hiện trang hỏng; kiểm tra lịch dựng sẵn quá cũ thuộc R-27 (Nice-to-have).
- Trợ năng: WCAG 2.2 mức AA. Mọi nút, ô đánh dấu, ô chọn và đường dẫn có vùng bấm tối thiểu 24×24 CSS px (tiêu chí 2.5.8). Mọi ô nhập có `label` gắn `for`. Thông báo lỗi nhập nằm trong vùng `role="alert"`. Sau khi bấm "Xóa", tiêu điểm bàn phím chuyển sang nút "Xóa" kế tiếp hoặc ô "Tên người đã khuất".
- Quyền riêng tư: dữ liệu cá nhân là tên người đã khuất và ngày giỗ. Nơi lưu: phần `#` của URL, lịch sử trình duyệt của người dùng, file .ics họ tải. Thời gian lưu phía sản phẩm: 0 ngày. Số yêu cầu mạng chứa tên, ngày giỗ hoặc phần `#`: 0. Bên thứ ba nhận yêu cầu: chỉ GoatCounter, sau khi PR chèn bộ đếm được merge. GoatCounter nhận đường dẫn trang (`/amlich-ics/`, không có phần `#`), IP và User-Agent; IP và User-Agent chỉ giữ trong bộ nhớ 8 giờ và không lưu xuống đĩa (xem 00-research.md). PR chèn bộ đếm chỉ được merge khi ví dụ biên của R-20 đạt (kiểm tra Risks của 01-brief.md). Lịch dựng sẵn chứa 0 dữ liệu người dùng.
- Bảo mật: tên hiển thị bằng `textContent`, không bao giờ diễn giải thành HTML. Trong file .ics, ký tự `\` `;` `,` và xuống dòng được escape theo RFC 5545 §3.3.11. Dòng dài hơn 75 octet được gấp mà không cắt đôi ký tự UTF-8.
- Hỗ trợ trình duyệt (đề xuất): 2 phiên bản ổn định mới nhất tại 17/12/2026 của Chrome, Edge, Firefox (máy tính) và Safari (macOS, iOS). Ứng dụng lịch mục tiêu: Google Calendar web, Apple Calendar (iOS, macOS), Outlook (máy tính và web).
- i18n: tiếng Việt và tiếng Anh; chuỗi tiếng Việt ở dạng NFC; tên người dùng nhập được chuẩn hóa NFC trước khi tạo UID và SUMMARY.

## Business flow

```mermaid
flowchart TD
    A["Người dùng mở trang hoặc dán link vào tab"] --> L{"Phần # của URL"}
    L -- "Trống" --> Z{"Có bao nhiêu giỗ và bộ đang bật?"}
    L -- "Hợp lệ v1" --> Z
    L -- "Hỏng, bị cắt hoặc phiên bản lạ: coi là danh sách rỗng, không báo lỗi" --> Z
    Z -- "0 giỗ, 0 bộ" --> C["Rỗng: Chưa có ngày giỗ nào. Nút Tải file .ics tắt"]
    Z -- "0 giỗ, có bộ bật" --> C2["Chưa có ngày giỗ nào. Nút Tải file .ics bật"]
    Z -- "Ít nhất 1 giỗ" --> D["Danh sách giỗ, mỗi mục có Lần tới:. Nút Tải file .ics bật"]
    C --> F["Nhập tên, ngày âm, tháng âm, các ô đánh dấu"]
    C2 --> F
    D --> F
    F -->|"Bấm Thêm ngày giỗ"| V{"Hợp lệ theo R-4?"}
    V -- "Không" --> X["Hiện đúng 1 thông báo lỗi; danh sách và phần # giữ nguyên"]
    X --> F
    V -- "Có" --> U["Ghi danh sách mới vào phần # của URL"]
    D -->|"Bấm Xóa ở một mục"| U
    C --> P["Bật hoặc tắt Các ngày Tết; Rằm và mùng 1 khi có US-06"]
    C2 --> P
    D --> P
    P --> U
    U --> Z
    C2 --> G["Bấm Tải file .ics"]
    D --> G
    G --> Q{"Tạo file được?"}
    Q -- "Lỗi" --> Y["Hiện Không tạo được file .ics; không tải file nào"]
    Y --> RL["Người dùng tải lại trang; danh sách giữ nguyên nhờ phần #"]
    RL --> L
    Q -- "Được" --> H{"Trình duyệt cho tải?"}
    H -- "Chặn" --> E["Người dùng cho phép tải xuống; danh sách giữ nguyên"]
    E --> G
    H -- "Cho" --> I["Lưu amlich.ics; người dùng nhập vào Google, Apple hoặc Outlook"]
    D --> S["Sao chép URL trên thanh địa chỉ, gửi người thân"]
    C2 --> S
    S --> A
    C --> LG["Bấm English hoặc Tiếng Việt"]
    C2 --> LG
    D --> LG
    LG --> LS{"Lưu được vào localStorage?"}
    LS -- "Được" --> LN["Đổi nhãn; nhớ lựa chọn cho lần mở sau"]
    LS -- "Bị chặn" --> LB["Đổi nhãn cho lần truy cập này; không báo lỗi"]
    LN --> Z
    LB --> Z
    subgraph NTH["Nice-to-have, hoãn sau MVP: F-09, F-10"]
        RM["Chọn Nhắc trước mỗi sự kiện"]
        K["Phần Lịch dựng sẵn"] --> B["Bấm Thêm vào Google, Apple hoặc Outlook"]
        B -->|"Ứng dụng mở được"| J["Ứng dụng lịch đăng ký feeds/tet.ics hoặc feeds/ram.ics"]
        B -->|"Không mở được"| M["Sao chép địa chỉ https hiện bên dưới, dán vào Thêm lịch từ URL"]
        M --> J
        CI["CI: mỗi lần deploy main và 00:00 UTC ngày 01/01"] --> FG{"Tạo lại hai file được?"}
        FG -- "Được" --> J
        FG -- "Thất bại" --> OLD["Giữ bản cũ, CI đỏ; smoke đỏ khi bản cũ quá 400 ngày"]
    end
    D --> RM
    RM --> G
    A --> K
```

Trạng thái mỗi story phải có. "Tải" chỉ việc chờ mạng hoặc chờ tính toán mà người dùng thấy được.

| Story | Phạm vi | Mặc định | Rỗng | Tải | Lỗi |
|---|---|---|---|---|---|
| US-01 | MVP | "Hôm nay theo âm lịch: d/m/yyyy" | N/A: luôn có ngày hôm nay, không có đầu vào | N/A: tính cục bộ khi mở trang, không chờ mạng | N/A: không có đầu vào; phép tính do bảng đối chiếu khóa kiểm (R-1) |
| US-02 | MVP | Danh sách, mỗi mục có "Lần tới:" | "Chưa có ngày giỗ nào." | N/A: thêm và xóa chạy cục bộ | Đúng 1 thông báo của R-4 |
| US-03 | MVP | N = 10 | Dùng trạng thái rỗng của US-02 và US-07 (nút tải tắt) | N/A: tính cục bộ dưới 1 giây (NFR) | N/A trên trang: không có ô nhập số năm (Q-1); ở mô-đun, `years` không phải số nguyên ≥ 1 thì ném `RangeError` (R-8) |
| US-04 | MVP | Các ô "Tháng nhuận", "cả hai tháng", "ngày hôm sau" tắt | N/A: là ô của form thêm giỗ; trạng thái rỗng là của US-02 | N/A: cục bộ | Ô không có tác dụng thì mục không có nhãn "(cả hai tháng)" / "(ngày hôm sau)" (R-11, R-12); lỗi nhập theo R-4 |
| US-05 | MVP | Ô "Các ngày Tết" tắt | 0 giỗ và ô bật: "Chưa có ngày giỗ nào.", nút tải bật (R-18) | N/A: cục bộ | N/A: ô đánh dấu, không có đầu vào tự do |
| US-06 | Nice-to-have | Ô "Rằm và mùng 1" tắt; hai ô Vu Lan, Trung Thu không bấm được | Như US-05 | N/A: cục bộ | N/A: ô đánh dấu |
| US-07 | MVP | Nút "Tải file .ics" bật/tắt theo R-18 | Nút tắt và "Chưa có ngày giỗ nào." | N/A: file tạo dưới 1 giây (NFR) | "Không tạo được file .ics. Tải lại trang rồi bấm "Tải file .ics" lần nữa."; tải bị trình duyệt chặn: trang không phát hiện được, danh sách giữ nguyên để bấm lại |
| US-08 | MVP | Link hợp lệ: đúng danh sách, thứ tự và các ô của người gửi | Link không có phần `#`: trạng thái rỗng | N/A: giải mã phần `#` chạy cục bộ, không có yêu cầu mạng (R-20) | Link hỏng, bị cắt hoặc phiên bản lạ: trạng thái rỗng, không hiện lỗi kỹ thuật; mục sai bị bỏ (R-22) |
| US-09 | Nice-to-have | "Trước 1 ngày" | "Không nhắc": file có 0 khối VALARM | N/A: cục bộ | N/A: ô chọn chỉ có giá trị hợp lệ |
| US-10 | Nice-to-have | Hai file, mỗi file có sự kiện của 10 năm | N/A: mỗi năm âm luôn có 5 ngày Tết và ít nhất 24 ngày mùng 1/rằm, nên file 10 năm không thể rỗng | N/A trên trang: ứng dụng lịch tải file tĩnh từ GitHub Pages và tự hiện tiến trình | Script tạo file lỗi: workflow đỏ, bản đã đăng giữ nguyên (R-27) |
| US-11 | Nice-to-have | Lịch hẹn bật, `DTSTAMP` cách hôm nay không quá 400 ngày: smoke xanh | N/A: lần deploy đầu tiên tạo hai file trước khi đăng, nên không có lúc nào đã đăng mà chưa có file | Workflow đang chạy: GitHub Pages vẫn phục vụ bản cũ tới khi deploy xong | Chạy thất bại: CI đỏ, bản cũ giữ; bản cũ quá 400 ngày: smoke đỏ với "feeds/tet.ics cũ hơn 400 ngày" |
| US-12 | Nice-to-have | Hai dòng, mỗi dòng 3 đường dẫn và địa chỉ https | N/A: nội dung cố định, không phụ thuộc danh sách | N/A trên trang: ứng dụng lịch tự hiện tiến trình | Ứng dụng không mở được: người dùng dán địa chỉ https (R-28) |

## User stories

Phạm vi vòng này. Theo 01-brief.md, MVP gồm đúng các F-id `"must": true`; chỉ các story MVP có việc trong vòng này. Story Nice-to-have được viết đủ để làm sau, nhưng không có việc nào trong vòng này.

| Story | F-id | must | Vòng này |
|---|---|---|---|
| US-01 | F-01 | true | MVP: xác nhận test khóa |
| US-02 | F-02 | true | MVP |
| US-03 | F-03 | true | MVP với N = 10 cố định trên trang (Q-1 đã quyết: phương án A) |
| US-04 | F-04 | true | MVP |
| US-05 | F-05 | true | MVP |
| US-06 | F-06 | false | Nice-to-have, hoãn |
| US-07 | F-07 | true | MVP |
| US-08 | F-08 | true | MVP |
| US-09 | F-09 | false | Nice-to-have, hoãn (trang hiện có ô lời nhắc, mặc định "Không nhắc"; đổi mặc định là việc của US-09) |
| US-10, US-11, US-12 | F-10 | false | Nice-to-have, hoãn |

### US-01 (F-01): Ngày âm đúng theo lịch Việt Nam

Là chị Thảo, tôi muốn trang tính ngày âm theo lịch Việt Nam để ngày giỗ trong lịch của tôi không lệch như khi dùng công cụ tính theo lịch Trung Quốc.

- R-1: Ngày âm được tính bằng thuật toán Hồ Ngọc Đức ở múi giờ cố định UTC+7; kết quả phải khớp bảng đối chiếu bị khóa `tests/acceptance/issue-9-amlich.test.mjs`.
  - Ví dụ (thường): Given hôm nay là 06/02/2027 When tôi mở trang Then tôi thấy "Hôm nay theo âm lịch: 1/1/2027".
  - Ví dụ (biên, năm lịch Việt khác lịch Trung Quốc): Given hôm nay là 21/01/1985 When tôi mở trang Then tôi thấy "Hôm nay theo âm lịch: 1/1/1985"; Given hôm nay là 20/02/1985 When tôi mở trang Then tôi thấy "Hôm nay theo âm lịch: 1/2/1985" và không thấy "1/1/1985".
- R-2: "Hôm nay" là ngày theo giờ Asia/Ho_Chi_Minh, không theo múi giờ của máy.
  - Ví dụ (thường): Given máy đặt múi giờ America/New_York và thời điểm là 16/08/2027 17:30 UTC (đã là 17/08/2027 ở Việt Nam) When tôi mở trang Then tôi thấy "Hôm nay theo âm lịch: 16/7/2027".
  - Ví dụ (biên): Given thời điểm là 08/02/2027 00:10 giờ Việt Nam (vẫn là 07/02/2027 theo UTC) When tôi mở trang Then tôi thấy "Hôm nay theo âm lịch: 3/1/2027".
- R-3: Ngày thuộc tháng nhuận mang nhãn "(tháng nhuận)"; tháng thường không có nhãn này.
  - Ví dụ (thường): Given hôm nay là 22/03/2023 When tôi mở trang Then tôi thấy "Hôm nay theo âm lịch: 1/2/2023 (tháng nhuận)".
  - Ví dụ (biên): Given hôm nay là 20/04/2023 (đầu tháng 3 thường, ngay sau tháng 2 nhuận) When tôi mở trang Then tôi thấy "1/3/2023" và không thấy "(tháng nhuận)".
- Yêu cầu (EARS): The system SHALL tính mọi ngày âm theo UTC+7 bằng thuật toán Hồ Ngọc Đức.
- Yêu cầu (EARS): WHEN trang được mở, the system SHALL hiện ngày âm của ngày hôm nay theo giờ Asia/Ho_Chi_Minh.

- Given hôm nay là 22/03/2023 theo giờ Asia/Ho_Chi_Minh và trình duyệt dùng tiếng Việt
- When tôi mở trang
- Then tôi thấy "Hôm nay theo âm lịch: 1/2/2023 (tháng nhuận)"

### US-02 (F-02): Thêm một ngày giỗ và thấy ngày dương lần tới

Là chị Thảo, tôi muốn nhập tên và ngày âm của một ngày giỗ để biết ngay ngày đó rơi vào ngày dương nào và đưa nó vào lịch.

- R-4: Một ngày giỗ chỉ được thêm khi tên còn ít nhất 1 ký tự sau khi cắt khoảng trắng hai đầu, ngày âm là số nguyên 1 đến 30 và tháng âm là số nguyên 1 đến 12. Tên không có giới hạn độ dài và danh sách không có giới hạn số ngày giỗ (Q-7 đã quyết: phương án A). Nếu không hợp lệ, danh sách và phần `#` giữ nguyên và trang hiện đúng một thông báo cho lỗi đầu tiên theo thứ tự tên, ngày, tháng: "Nhập tên người đã khuất." / "Ngày âm lịch phải là số nguyên từ 1 đến 30." / "Tháng âm lịch phải là số nguyên từ 1 đến 12." (tiếng Anh: "Enter the name." / "Lunar day must be a whole number from 1 to 30." / "Lunar month must be a whole number from 1 to 12."). Thông báo mất khi thêm thành công. Tên được lưu ở dạng đã cắt khoảng trắng hai đầu.
  - Ví dụ (thường): Given danh sách trống When tôi nhập "Ông Nội" vào "Tên người đã khuất", nhập "15" vào "Ngày âm lịch (1-30)", nhập "7" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ" Then tôi thấy "Ông Nội — 15/7" và không thấy "Nhập tên người đã khuất.".
  - Ví dụ (biên): Given danh sách trống When tôi nhập "   " (3 khoảng trắng) vào "Tên người đã khuất", "15" vào "Ngày âm lịch (1-30)", "7" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ" Then tôi thấy "Nhập tên người đã khuất.", vẫn thấy "Chưa có ngày giỗ nào." và nút "Tải file .ics" vẫn tắt.
  - Ví dụ (biên): Given danh sách trống When tôi nhập "Dì Út" vào "Tên người đã khuất", "31" vào "Ngày âm lịch (1-30)", "12" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ" Then tôi thấy "Ngày âm lịch phải là số nguyên từ 1 đến 30." và không thấy "Dì Út — 31/12"; When tôi nhập "30" vào "Ngày âm lịch (1-30)", "13" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ" Then tôi thấy "Tháng âm lịch phải là số nguyên từ 1 đến 12."; When tôi nhập "2.5" vào "Ngày âm lịch (1-30)", "4" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ" Then tôi thấy "Ngày âm lịch phải là số nguyên từ 1 đến 30." và không thấy "Dì Út — 2.5/4".
  - Ví dụ (biên, khoảng trắng hai đầu): Given danh sách trống When tôi nhập "  Cô Sáu  " vào "Tên người đã khuất", "9" vào "Ngày âm lịch (1-30)", "2" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ" Then tôi thấy "Cô Sáu — 9/2", và phần `#` giải mã ra `"name": "Cô Sáu"` (không có khoảng trắng hai đầu).
  - Ví dụ (biên, tên dài): Given danh sách trống When tôi nhập 250 lần chữ "ễ" vào "Tên người đã khuất", "4" vào "Ngày âm lịch (1-30)", "9" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ" Then mục mới có đủ 250 chữ "ễ" và "— 4/9", và tôi không thấy thông báo lỗi nào.
- R-5: Mỗi mục trong danh sách hiện ngày âm và ngày dương lần tới dạng `DD/MM/YYYY` sau nhãn "Lần tới:"; lần tới là lần cúng sớm nhất từ hôm nay (tính cả hôm nay).
  - Ví dụ (thường): Given hôm nay là 10/12/2026 và danh sách có "Ông Nội" 15/7 When tôi mở trang Then tôi thấy "Ông Nội — 15/7" và "Lần tới: 16/08/2027".
  - Ví dụ (biên, giỗ đúng hôm nay): Given thời điểm 08/02/2027 00:10 giờ Việt Nam và danh sách có "Thầy" 3/1 When tôi mở trang Then tôi thấy "Lần tới: 08/02/2027".
  - Ví dụ (biên, vừa qua nửa đêm Việt Nam): Given thời điểm 16/08/2027 17:30 UTC (17/08/2027 ở Việt Nam) và danh sách có "Ông Nội" 15/7 When tôi mở trang Then tôi không thấy "Lần tới: 16/08/2027".
- R-6: Bấm "Xóa" ở một mục chỉ xóa đúng mục đó. Khi danh sách hết giỗ, trang hiện "Chưa có ngày giỗ nào." (tiếng Anh "No giỗ yet."); nếu không bật bộ nào thì nút "Tải file .ics" bị tắt, còn nếu có bộ đang bật thì nút vẫn bật.
  - Ví dụ (thường): Given danh sách có "Ông Nội — 15/7" và "Bà Nội — 30/3" When tôi bấm "Xóa" ở "Ông Nội" Then tôi thấy "Bà Nội — 30/3" và không thấy "Ông Nội — 15/7".
  - Ví dụ (biên): Given danh sách chỉ có "Chú Ba — 5/11" và không bật bộ nào When tôi bấm "Xóa" Then tôi thấy "Chưa có ngày giỗ nào." và nút "Tải file .ics" bị tắt.
  - Ví dụ (biên, còn bộ): Given danh sách chỉ có "Chú Ba — 5/11" và ô "Các ngày Tết" đang bật When tôi bấm "Xóa" Then tôi thấy "Chưa có ngày giỗ nào." và nút "Tải file .ics" vẫn bật.
- R-7: Trong file .ics, ngày giỗ là sự kiện cả ngày có tiêu đề `Giỗ {tên}`; ký tự đặc biệt trong tên được escape theo RFC 5545.
  - Ví dụ (thường): Given hôm nay là 10/12/2026 và danh sách chỉ có "Ông Nội" 15/7 When tôi bấm "Tải file .ics" Then sự kiện đầu tiên trong file có `DTSTART;VALUE=DATE:20270816`, `DTEND;VALUE=DATE:20270817` và `SUMMARY:Giỗ Ông Nội`.
  - Ví dụ (biên): Given danh sách có tên "Nguyễn Văn Tư, chú; út" When tôi bấm "Tải file .ics" Then file có dòng `SUMMARY:Giỗ Nguyễn Văn Tư\, chú\; út`.
- Yêu cầu (EARS): IF tên trống sau khi cắt khoảng trắng, hoặc ngày ngoài 1-30, hoặc tháng ngoài 1-12, THEN the system SHALL không thêm mục, giữ nguyên danh sách cùng phần `#` của URL và hiện thông báo lỗi của R-4.
- Yêu cầu (EARS): WHEN một ngày giỗ được thêm, the system SHALL lưu tên đã cắt khoảng trắng hai đầu và hiện mục đó cùng ngày "Lần tới:" mà không tải lại trang.
- Yêu cầu (EARS): WHEN mục giỗ cuối cùng bị xóa, the system SHALL hiện "Chưa có ngày giỗ nào.".
- Yêu cầu (EARS): The system SHALL hiển thị tên đúng như người dùng nhập (tên "Bà & Ông" hiện "Bà & Ông", không thành "Bà &amp; Ông").

- Given hôm nay là 10/12/2026 và danh sách trống
- When tôi nhập "Ông Nội" vào "Tên người đã khuất", "15" vào "Ngày âm lịch (1-30)", "7" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ"
- Then tôi thấy "Ông Nội — 15/7" và "Lần tới: 16/08/2027", không thấy "Chưa có ngày giỗ nào.", và nút "Tải file .ics" được bật

### US-03 (F-03): Một lần nhập cho nhiều năm, nhập lại không bị trùng

Là chị Thảo, tôi muốn file chứa ngày giỗ của nhiều năm tới để không phải tra và nhập lại mỗi năm, và tải lại file mà lịch không bị nhân đôi sự kiện.

- R-8: Trên trang, số năm N luôn là 10 (mặc định của F-03) và không có ô chọn số năm. Phần "configurable span" của F-03 là tham số `years` của `listEvents`: số nguyên ≥ 1, mặc định 10; giá trị khác bị từ chối bằng `RangeError`. `years` chỉ chỉnh được trong code, không có ô trên giao diện (Q-1 đã quyết: phương án A). Mọi sự kiện trong file (giỗ, Tết, rằm) có ngày dương nằm trong khoảng thời gian của file: hôm nay ≤ ngày < cùng ngày, cùng tháng của năm (năm nay + N). Mỗi ngày giỗ cho một sự kiện mỗi năm âm có lần cúng nằm trong khoảng đó (hai sự kiện nếu bật "cả hai tháng" và năm có tháng nhuận đó). Nếu hôm nay là 29/02 và năm (năm nay + N) không nhuận, khoảng kết thúc hết ngày 28/02 của năm đó.
  - Ví dụ (thường): Given hôm nay là 10/12/2026, N = 10 và danh sách chỉ có "Ông Nội" 15/7 When tôi bấm "Tải file .ics" Then file có đúng 10 dòng "BEGIN:VEVENT", dòng `DTSTART` đầu tiên là `DTSTART;VALUE=DATE:20270816` và mọi `DTSTART` nhỏ hơn `20361210`.
  - Ví dụ (biên, đầu khoảng): Given thời điểm 08/02/2027 00:10 giờ Việt Nam, N = 10 và danh sách chỉ có "Thầy" 3/1 When tôi bấm "Tải file .ics" Then dòng `DTSTART` đầu tiên là `DTSTART;VALUE=DATE:20270208` (hôm nay được tính) và file có đúng 10 dòng "BEGIN:VEVENT" (lần cúng năm 2037 rơi sau 08/02/2037 nên không có).
  - Ví dụ (biên, hôm nay 29/02): Given hôm nay là 29/02/2024, N = 10, mùng 1 Tết năm 2034 là 19/02/2034 (theo F-01) và danh sách có "Cô Năm" 10/1 và "Chú Bảy" 11/1 When tôi bấm "Tải file .ics" Then file có `DTSTART;VALUE=DATE:20340228` với `SUMMARY:Giỗ Cô Năm`, không có `DTSTART;VALUE=DATE:20340301`, và không `DTSTART` nào lớn hơn `20340228`.
  - Ví dụ (biên, mô-đun): Given `from` là `"2026-12-10"` và danh sách chỉ có "Ông Nội" 15/7 When gọi `listEvents` với `years: 1` Then kết quả có đúng 1 sự kiện, ngày `2027-08-16`, và không ngày nào từ `2027-12-10` trở đi; When gọi với `years: 2` Then kết quả có đúng 2 sự kiện, sự kiện đầu ngày `2027-08-16`, không ngày nào từ `2028-12-10` trở đi; When gọi với `years: 0` hoặc `years: 2.5` Then ném `RangeError`.
- R-9: UID của một sự kiện giỗ chỉ phụ thuộc vào tên (đã cắt khoảng trắng hai đầu, chuẩn hóa NFC), ngày âm, tháng âm, cờ nhuận, lần cúng (tháng thường hay tháng nhuận) và năm âm, theo đúng dạng ở Constraints. UID không phụ thuộc ngày tải, số năm, ngôn ngữ, lời nhắc hay cờ "ngày hôm sau".
  - Ví dụ (thường): Given danh sách có "Ông Nội" 15/7 When tôi tải file ngày 10/12/2026 Then sự kiện 16/08/2027 có `UID:gio-15-7-2027-d4.6e.67.20.4e.1ed9.69@amlich-ics`; When tôi chọn "Trước 3 ngày" ở "Nhắc trước mỗi sự kiện" và bấm "Tải file .ics" ngày 11/12/2026 Then sự kiện 16/08/2027 có cùng UID đó, nên nhập file thứ hai vào cùng lịch không sinh sự kiện thứ hai.
  - Ví dụ (biên, chữ hoa): Given tôi sửa tên thành "Ông nội" (chữ "n" thường) When tôi bấm "Tải file .ics" Then UID là `gio-15-7-2027-d4.6e.67.20.6e.1ed9.69@amlich-ics`, khác file cũ (xem Edge cases).
  - Ví dụ (biên, ký tự ngoài BMP): Given hôm nay là 10/12/2026 When tôi nhập "𡨸" vào "Tên người đã khuất", "1" vào "Ngày âm lịch (1-30)", "1" vào "Tháng âm lịch (1-12)", bấm "Thêm ngày giỗ" rồi bấm "Tải file .ics" Then sự kiện `DTSTART;VALUE=DATE:20270206` có `UID:gio-1-1-2027-21a38@amlich-ics`.
- Yêu cầu (EARS): The system SHALL ghi mỗi lần cúng thành một `VEVENT` cả ngày riêng, không dùng `RRULE`.
- Yêu cầu (EARS): WHEN cùng một danh sách được tải nhiều lần, the system SHALL tạo cùng UID cho cùng ngày giỗ trong cùng năm âm.
- Yêu cầu (EARS): IF `listEvents` nhận `years` không phải số nguyên ≥ 1, THEN the system SHALL ném `RangeError` và không trả về sự kiện nào.

- Given hôm nay là 10/12/2026 và danh sách chỉ có "Ông Nội" 15/7
- When tôi bấm "Tải file .ics"
- Then file "amlich.ics" có đúng 10 dòng "BEGIN:VEVENT", dòng đầu là `DTSTART;VALUE=DATE:20270816`, và mọi UID kết thúc bằng `@amlich-ics`

### US-04 (F-04): Ngày giỗ trong tháng nhuận và tháng thiếu

Là chị Thảo, tôi muốn ngày giỗ ghi ở tháng nhuận hoặc ngày 30 có ngày cúng rõ ràng mỗi năm theo đúng cách nhà tôi cúng, để cả nhà không nhầm ngày.

- R-10: Mặc định, giỗ ghi ở tháng nhuận được cúng vào cùng ngày của tháng thường cùng số, mỗi năm âm một lần; mục trong danh sách mang nhãn "(tháng nhuận)".
  - Ví dụ (thường): Given hôm nay là 01/05/2028 When tôi nhập "Bác Hai" vào "Tên người đã khuất", "10" vào "Ngày âm lịch (1-30)", "3" vào "Tháng âm lịch (1-12)", đánh dấu "Tháng nhuận" và bấm "Thêm ngày giỗ" Then tôi thấy "Bác Hai — 10/3", "(tháng nhuận)" và "Lần tới: 23/04/2029".
  - Ví dụ (biên): Given hôm nay là 01/01/2023 và danh sách chỉ có "Ông nội" 10/2 đánh dấu "Tháng nhuận" When tôi bấm "Tải file .ics" Then file có `DTSTART;VALUE=DATE:20230301` (10/2 tháng thường) và không có `DTSTART;VALUE=DATE:20230331` (10/2 nhuận); năm âm 2024 (không có tháng nhuận) có đúng 1 sự kiện `DTSTART;VALUE=DATE:20240319`.
- R-11: Khi đánh dấu cả "Tháng nhuận" và "Cúng cả tháng thường và tháng nhuận (chỉ cho giỗ tháng nhuận)", năm âm có tháng nhuận đó có 2 sự kiện (UID hậu tố `n` và `L`); năm khác có 1. Ô "cả hai tháng" không có tác dụng và không được lưu (không có khóa `both`) nếu không đánh dấu "Tháng nhuận".
  - Ví dụ (thường): Given hôm nay là 01/01/2025 When tôi nhập "Ông nội" vào "Tên người đã khuất", "10" vào "Ngày âm lịch (1-30)", "6" vào "Tháng âm lịch (1-12)", đánh dấu "Tháng nhuận" và "Cúng cả tháng thường và tháng nhuận (chỉ cho giỗ tháng nhuận)", bấm "Thêm ngày giỗ" rồi bấm "Tải file .ics" Then tôi thấy "(cả hai tháng)" trong danh sách, và file có `DTSTART;VALUE=DATE:20250704` với `UID:gio-10-6n-2025-d4.6e.67.20.6e.1ed9.69@amlich-ics` lẫn `DTSTART;VALUE=DATE:20250803` với `UID:gio-10-6L-2025-d4.6e.67.20.6e.1ed9.69@amlich-ics`.
  - Ví dụ (biên): Given danh sách trống When tôi nhập "Mợ" vào "Tên người đã khuất", "18" vào "Ngày âm lịch (1-30)", "8" vào "Tháng âm lịch (1-12)", đánh dấu "Cúng cả tháng thường và tháng nhuận (chỉ cho giỗ tháng nhuận)" nhưng không đánh dấu "Tháng nhuận" và bấm "Thêm ngày giỗ" Then tôi thấy "Mợ — 18/8", không thấy "(cả hai tháng)", và phần `#` giải mã ra mục không có khóa `both`.
- R-12: Giỗ ngày 30 rơi vào tháng thiếu (29 ngày) mặc định cúng vào ngày 29 của tháng đó. Khi đánh dấu ô "Ngày 30 gặp tháng thiếu: cúng ngày hôm sau" (tiếng Anh "Day 30 in a 29-day month: observe the next day"), giỗ đó cúng vào ngày dương liền sau ngày 29. Tháng đủ 30 ngày luôn giữ ngày 30. Ô chỉ có tác dụng khi ngày âm là 30; khi ngày âm khác 30, ô bị bỏ qua và không được lưu (không có khóa `next`). Mục có cờ này mang nhãn "(ngày hôm sau)" / "(next day)". Lựa chọn lưu theo từng ngày giỗ, trong link bằng khóa `next` (R-21), và không đổi UID (R-9).
  - Ví dụ (thường): Given hôm nay là 20/04/2027 (tháng 3 âm năm 2027 có 29 ngày) When tôi nhập "Bà Nội" vào "Tên người đã khuất", "30" vào "Ngày âm lịch (1-30)", "3" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ" Then tôi thấy "Lần tới: 05/05/2027"; When tôi nhập "Bà Ngoại" vào "Tên người đã khuất", "30" vào "Ngày âm lịch (1-30)", "3" vào "Tháng âm lịch (1-12)", đánh dấu "Ngày 30 gặp tháng thiếu: cúng ngày hôm sau" và bấm "Thêm ngày giỗ" Then mục đó có "(ngày hôm sau)" và "Lần tới: 06/05/2027".
  - Ví dụ (biên, qua năm dương): Given hôm nay là 01/12/2032 và danh sách có "Cụ Cố" 30/11 với cờ "ngày hôm sau" When tôi mở trang Then tôi thấy "Lần tới: 01/01/2033".
  - Ví dụ (biên, ô không tác dụng): Given danh sách trống When tôi nhập "Anh Cả" vào "Tên người đã khuất", "29" vào "Ngày âm lịch (1-30)", "8" vào "Tháng âm lịch (1-12)", đánh dấu "Ngày 30 gặp tháng thiếu: cúng ngày hôm sau" và bấm "Thêm ngày giỗ" Then tôi thấy "Anh Cả — 29/8", không thấy "(ngày hôm sau)", và phần `#` giải mã ra mục không có khóa `next`.
  - Ví dụ (biên, tháng Chạp): Given hôm nay là 01/01/2025 và danh sách có "Cụ" 30/12 (tháng Chạp năm âm 2024 có 29 ngày) When tôi bấm "Tải file .ics" Then mặc định file có `DTSTART;VALUE=DATE:20250128`; với cờ "ngày hôm sau" thì có `DTSTART;VALUE=DATE:20250129` (trùng Mùng 1 Tết) và cùng UID.
- Yêu cầu (EARS): WHERE giỗ được đánh dấu "Tháng nhuận" và không bật "cả hai tháng", the system SHALL tạo đúng một sự kiện mỗi năm âm, ở tháng thường.
- Yêu cầu (EARS): WHILE "Tháng nhuận" không được đánh dấu, the system SHALL bỏ qua ô "cả hai tháng" khi thêm mục và không ghi khóa `both`.
- Yêu cầu (EARS): WHILE ngày âm nhập vào khác 30, the system SHALL bỏ qua ô "ngày hôm sau" khi thêm mục và không ghi khóa `next`.
- Yêu cầu (EARS): IF ngày 30 không có trong tháng âm của một năm và giỗ không có cờ "ngày hôm sau", THEN the system SHALL dùng ngày 29 của tháng đó.
- Yêu cầu (EARS): WHERE giỗ có cờ "ngày hôm sau" và tháng âm thiếu, the system SHALL dùng ngày dương liền sau ngày 29.

- Given hôm nay là 20/04/2027 và danh sách trống
- When tôi nhập "Bà Nội" vào "Tên người đã khuất", "30" vào "Ngày âm lịch (1-30)", "3" vào "Tháng âm lịch (1-12)", đánh dấu "Ngày 30 gặp tháng thiếu: cúng ngày hôm sau" và bấm "Thêm ngày giỗ"
- Then tôi thấy "Bà Nội — 30/3", "(ngày hôm sau)" và "Lần tới: 06/05/2027"

### US-05 (F-05): Thêm các ngày Tết vào lịch

Là chị Thảo, tôi muốn bật các ngày Tết một lần để lịch tự có ông Công ông Táo, giao thừa và mùng 1-3 của mỗi năm.

- R-13: Ô "Các ngày Tết" (tiếng Anh "Tết days") khi bật cho mỗi năm âm đúng 5 sự kiện cả ngày: 23 tháng Chạp, giao thừa (ngày cuối tháng Chạp, 29 hoặc 30), mùng 1, mùng 2, mùng 3 tháng Giêng, với tiêu đề theo bảng ở Constraints; trạng thái lưu trong link bằng mã `"tet"`.
  - Ví dụ (thường, tháng Chạp đủ): Given hôm nay là 01/01/2024 When tôi bật "Các ngày Tết" và bấm "Tải file .ics" Then file có `20240202` "Ông Công ông Táo (23 tháng Chạp)", `20240209` "Giao thừa", `20240210` "Mùng 1 Tết", `20240211` "Mùng 2 Tết", `20240212` "Mùng 3 Tết".
  - Ví dụ (biên, tháng Chạp thiếu): Given hôm nay là 01/01/2026 When tôi bật "Các ngày Tết" và bấm "Tải file .ics" Then giao thừa là `20260216` (29 tháng Chạp), ông Táo là `20260210`, `20260217` là "Mùng 1 Tết" với `UID:tet-2026-mung-1@amlich-ics`.
- R-14: Sự kiện Tết theo khoảng thời gian chung của file (R-8): ngày Tết đã qua trước hôm nay không có trong file.
  - Ví dụ (thường): Given hôm nay là 17/12/2026, giao diện tiếng Việt When tôi bật "Các ngày Tết" và bấm "Tải file .ics" Then file có `DTSTART;VALUE=DATE:20270205` với `SUMMARY:Giao thừa` và `DTSTART;VALUE=DATE:20270206` với `SUMMARY:Mùng 1 Tết`.
  - Ví dụ (biên): Given hôm nay là 07/02/2027, giao diện tiếng Anh When tôi bật "Tết days" và bấm "Download .ics file" Then file không có `DTSTART;VALUE=DATE:20270206`, có `DTSTART;VALUE=DATE:20270207` với `SUMMARY:Lunar New Year (Tết)\, day 2`.
- Yêu cầu (EARS): WHERE "Các ngày Tết" được bật, the system SHALL thêm 5 sự kiện Tết của mỗi năm âm nằm trong khoảng thời gian của file.
- Yêu cầu (EARS): WHEN người dùng bật hoặc tắt "Các ngày Tết", the system SHALL cập nhật phần `#` của URL.

- Given hôm nay là 17/12/2026, danh sách giỗ trống
- When tôi bật "Các ngày Tết" và bấm "Tải file .ics"
- Then nút "Tải file .ics" được bật và file có `SUMMARY:Mùng 1 Tết` vào `DTSTART;VALUE=DATE:20270206`

### US-06 (F-06): Rằm và mùng 1 mỗi tháng, tùy chọn Vu Lan và Trung Thu

Nice-to-have, hoãn sau MVP (F-06 `"must": false`).

Là chị Thảo, tôi muốn lịch có rằm và mùng 1 mỗi tháng để nhắc mẹ đi chùa mà không phải mở ứng dụng lịch âm khác.

- R-15: Ô "Rằm và mùng 1" (tiếng Anh "Full moon and new moon days") khi bật cho một sự kiện ở mỗi ngày mùng 1 và ngày 15 của mọi tháng âm trong khoảng thời gian của file (R-8), kể cả tháng nhuận; lưu trong link bằng mã `"ram"`.
  - Ví dụ (thường): Given hôm nay là 01/01/2024 When tôi bật "Rằm và mùng 1" và bấm "Tải file .ics" Then file có `DTSTART;VALUE=DATE:20240224` với `SUMMARY:Rằm tháng 1` và `UID:ram-2024-1-15@amlich-ics`.
  - Ví dụ (biên, tháng nhuận): Given hôm nay là 01/01/2023 When tôi bật "Rằm và mùng 1" và bấm "Tải file .ics" Then file có `DTSTART;VALUE=DATE:20230322` với `SUMMARY:Mùng 1 tháng 2 nhuận` và `UID:ram-2023-2n-1@amlich-ics`; ở giao diện tiếng Anh tiêu đề là `New moon (1st of lunar month 2 (leap))`.
- R-16: Hai ô "Vu Lan (rằm tháng 7)" và "Trung Thu (rằm tháng 8)" chỉ bấm được khi "Rằm và mùng 1" đang bật; mỗi ô đổi tiêu đề của rằm tháng 7 hoặc rằm tháng 8 (tháng thường, không tháng nhuận) và lưu trong link bằng mã `"vulan"` và `"trungthu"`. Đổi tiêu đề không đổi UID.
  - Ví dụ (thường): Given hôm nay là 01/01/2025 và bật "Rằm và mùng 1" When tôi bật "Vu Lan (rằm tháng 7)" và bấm "Tải file .ics" Then file có `DTSTART;VALUE=DATE:20250906` với `SUMMARY:Vu Lan (rằm tháng 7)` và `UID:ram-2025-7-15@amlich-ics`; When tôi tắt "Vu Lan (rằm tháng 7)" và bấm "Tải file .ics" Then cùng ngày có `SUMMARY:Rằm tháng 7` và cùng UID.
  - Ví dụ (biên): Given hôm nay là 01/01/2026, bật "Rằm và mùng 1" và chỉ bật "Trung Thu (rằm tháng 8)" When tôi bấm "Tải file .ics" Then `DTSTART;VALUE=DATE:20260925` có `SUMMARY:Trung Thu (rằm tháng 8)` còn `DTSTART;VALUE=DATE:20260827` có `SUMMARY:Rằm tháng 7`; When tôi tắt "Rằm và mùng 1" và bấm "Tải file .ics" Then ô "Trung Thu (rằm tháng 8)" bị tắt và file không có `20260925`.
- Yêu cầu (EARS): WHERE "Rằm và mùng 1" được bật, the system SHALL thêm mọi ngày mùng 1 và 15 âm lịch trong khoảng thời gian của file, kể cả tháng nhuận.
- Yêu cầu (EARS): WHILE "Rằm và mùng 1" tắt, the system SHALL tắt hai ô "Vu Lan (rằm tháng 7)" và "Trung Thu (rằm tháng 8)".

- Given hôm nay là 01/01/2023
- When tôi bật "Rằm và mùng 1" và bấm "Tải file .ics"
- Then file có `SUMMARY:Mùng 1 tháng 2 nhuận` vào `DTSTART;VALUE=DATE:20230322`

### US-07 (F-07): Biểu mẫu song ngữ, tải một file, không gửi dữ liệu đi

Là anh Minh, tôi muốn dùng trang bằng tiếng Việt hoặc tiếng Anh và tải một file duy nhất chứa mọi ngày giỗ và ngày lễ, để nhập vào Outlook một lần mà tên người thân không bị gửi đi đâu.

- R-17: Ngôn ngữ giao diện: lựa chọn đã lưu (`"vi"` hoặc `"en"`) được ưu tiên; nếu chưa có, ngôn ngữ trình duyệt bắt đầu bằng `vi` thì dùng tiếng Việt, còn lại dùng tiếng Anh. Bấm nút đổi ngôn ngữ thì đổi mọi nhãn ngay, không tải lại trang, không đổi danh sách hay phần `#`, và lưu lựa chọn nếu `localStorage` cho phép.
  - Ví dụ (thường): Given trình duyệt dùng "vi-VN" và chưa lưu lựa chọn When tôi mở trang Then tôi thấy "Thêm ngày giỗ" và nút "English".
  - Ví dụ (biên): Given trình duyệt dùng "en-AU" When tôi mở trang Then tôi thấy "Add giỗ"; When tôi bấm "Tiếng Việt" rồi mở lại trang Then tôi thấy "Thêm ngày giỗ".
  - Ví dụ (biên, `localStorage` bị chặn): Given trình duyệt dùng "fr-FR", trang chặn lưu dữ liệu và danh sách có "Ông Nội" 15/7 When tôi bấm "Tiếng Việt" Then tôi thấy "Thêm ngày giỗ" và "Ông Nội — 15/7", không thấy "Error"; When tôi mở lại trang Then tôi thấy "Add giỗ".
- R-18: Nút "Tải file .ics" chỉ bật khi có ít nhất 1 ngày giỗ hoặc ít nhất 1 bộ ("Các ngày Tết", hoặc "Rằm và mùng 1" khi có US-06) được bật.
  - Ví dụ (thường): Given danh sách trống và không bật bộ nào When tôi mở trang Then nút "Tải file .ics" bị tắt và tôi thấy "Chưa có ngày giỗ nào.".
  - Ví dụ (biên): Given danh sách giỗ trống When tôi chỉ bật "Các ngày Tết" Then nút "Tải file .ics" được bật và tôi vẫn thấy "Chưa có ngày giỗ nào.".
- R-19: Bấm "Tải file .ics" tạo một file tên `amlich.ics`, kiểu `text/calendar;charset=utf-8`, chứa mọi ngày giỗ và các bộ đã bật; sự kiện trùng UID chỉ xuất hiện một lần (lần đầu được giữ). Nếu việc tạo file lỗi, trang hiện "Không tạo được file .ics. Tải lại trang rồi bấm "Tải file .ics" lần nữa." (tiếng Anh "Could not create the .ics file. Reload the page and click "Download .ics file" again.") và không tải file nào.
  - Ví dụ (thường): Given hôm nay là 10/12/2026, N = 10, danh sách có "Ông Nội" 15/7 và "Bà Nội" 30/3, bật "Các ngày Tết" When tôi bấm "Tải file .ics" Then tôi nhận đúng 1 file `amlich.ics` có 70 dòng "BEGIN:VEVENT": 20 sự kiện "Giỗ …" và 50 sự kiện Tết (5 × năm âm 2027-2036).
  - Ví dụ (biên): Given giao diện tiếng Anh và danh sách có "Ông Nội" 15/7 hai lần When tôi bấm "Download .ics file" Then file có `SUMMARY:Giỗ Ông Nội` (không dịch) và đúng 10 dòng "BEGIN:VEVENT" (trùng UID bị gộp).
- R-20: Không yêu cầu mạng nào chứa tên, ngày giỗ hay phần `#` của URL, trước, trong hay sau khi tải file. Sau khi trang tải xong, thêm, xóa, bật bộ và tải file không tạo yêu cầu mạng mới. Khi có bộ đếm GoatCounter, yêu cầu tới GoatCounter chỉ được gửi lúc trang tải và chỉ mang đường dẫn trang, không mang phần `#`.
  - Ví dụ (thường): Given trang đã tải xong và tab Network của DevTools đang ghi When tôi nhập "Trần Thị Lựu" vào "Tên người đã khuất", "9" vào "Ngày âm lịch (1-30)", "9" vào "Tháng âm lịch (1-12)", bấm "Thêm ngày giỗ" rồi bấm "Tải file .ics" Then số yêu cầu mạng mới là 0.
  - Ví dụ (biên, link có tên, có bộ đếm): Given `index.html` có bộ đếm GoatCounter, tôi đã thêm "Trần Thị Lựu" 9/9 và sao chép URL trên thanh địa chỉ (phần sau "#v1." gọi là P) When tôi mở URL đó ở tab mới và ghi tab Network Then tôi thấy "Trần Thị Lựu — 9/9", có đúng 1 yêu cầu tới máy GoatCounter, và không yêu cầu nào (kể cả yêu cầu đó) chứa "v1.", P, "Trần", "Lựu", "Tr%E1%BA%A7n" hay "L%E1%BB%B1u" trong URL, tiêu đề Referer hoặc nội dung gửi đi.
- R-29: Sự kiện trong file xếp theo `DTSTART` tăng dần; cùng ngày thì giỗ trước (theo thứ tự trong danh sách), rồi Tết, rồi rằm/mùng 1.
  - Ví dụ (thường): Given hôm nay là 10/12/2026, danh sách có "Ông Nội" 15/7, bật "Các ngày Tết" When tôi bấm "Tải file .ics" Then `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270130` và `SUMMARY:Ông Công ông Táo (23 tháng Chạp)`, đứng trước `DTSTART;VALUE=DATE:20270816`.
  - Ví dụ (biên, cùng ngày): Given hôm nay là 01/02/2027, danh sách có "Thầy" 3/1, bật "Các ngày Tết" When tôi bấm "Tải file .ics" Then ở ngày `20270208` có `SUMMARY:Giỗ Thầy` rồi mới tới `SUMMARY:Mùng 3 Tết`.
- Yêu cầu (EARS): The system SHALL tạo file .ics hoàn toàn trên trình duyệt.
- Yêu cầu (EARS): WHILE danh sách giỗ trống và không bộ nào được bật, the system SHALL tắt nút "Tải file .ics".
- Yêu cầu (EARS): IF `localStorage` bị chặn, THEN the system SHALL vẫn đổi ngôn ngữ cho lần truy cập này và không hiện lỗi.
- Yêu cầu (EARS): WHERE bộ đếm GoatCounter có trong trang, the system SHALL chỉ gửi cho nó đường dẫn trang, không gửi phần `#`.

- Given trình duyệt dùng "vi-VN", hôm nay là 10/12/2026, danh sách có "Ông Nội" 15/7
- When tôi bấm "Tải file .ics"
- Then trình duyệt lưu file `amlich.ics` có 10 dòng "BEGIN:VEVENT" và tab Network ghi 0 yêu cầu mới

### US-08 (F-08): Gửi đúng danh sách cho anh chị em bằng một link

Là chị Thảo, tôi muốn gửi một link để em trai ở Úc mở ra thấy đúng danh sách giỗ của nhà và tự tải file cho lịch của mình.

- R-21: Mỗi lần danh sách thay đổi (thêm, xóa, bật hoặc tắt bộ hay tùy chọn), phần `#` của URL được ghi lại theo dạng ShareListV1 ở Constraints: `gio` là mảng mục theo thứ tự thêm; `both` và `next` chỉ có mặt khi bằng `true` và đúng điều kiện (`leap` true cho `both`, `day` là 30 cho `next`); `presets` là mảng mã. Mở URL đó ở trình duyệt khác cho đúng danh sách, thứ tự và các ô đã bật. Trang không kiểm tra độ dài link và không cảnh báo (Q-7 đã quyết: phương án A).
  - Ví dụ (thường): Given tôi có "Ông Nội" 15/7 và "Bác Hai" 10/3 nhuận cúng cả hai tháng, bật "Các ngày Tết" When anh Minh mở URL tôi gửi trên máy ở Melbourne Then anh thấy "Ông Nội — 15/7", "Bác Hai — 10/3", "(cả hai tháng)" và ô "Các ngày Tết" đã bật.
  - Ví dụ (biên, mục cuối bị xóa): Given tôi xóa mục cuối cùng và không bật bộ nào When tôi mở URL trên thanh địa chỉ ở tab mới Then tôi thấy "Chưa có ngày giỗ nào.".
  - Ví dụ (biên, `next`): Given tôi có "Bà Ngoại" 30/3 với cờ "ngày hôm sau" When anh Minh mở URL tôi gửi Then anh thấy "Bà Ngoại — 30/3" và "(ngày hôm sau)", và phần `#` giải mã ra `{"name": "Bà Ngoại", "day": 30, "month": 3, "leap": false, "next": true}`.
  - Dữ liệu trong phần `#` của ví dụ thường (trước khi mã hóa base64url):

    Example for ShareListV1:
    ```json
    {"gio": [{"name": "Ông Nội", "day": 15, "month": 7, "leap": false}, {"name": "Bác Hai", "day": 10, "month": 3, "leap": true, "both": true}], "presets": ["tet"]}
    ```

- R-22: Link hỏng, bị cắt hoặc có phiên bản lạ cho trạng thái rỗng, không hiện lỗi kỹ thuật. Mục riêng lẻ bị bỏ khi `name` rỗng sau khi cắt khoảng trắng hoặc không phải chuỗi, hoặc khi `day`/`month` không phải số nguyên trong phạm vi (kể cả chuỗi `"15"` hay số `2.5`); các mục khác giữ nguyên thứ tự. Mã bộ lạ bị bỏ qua, mã trùng tính một lần, `"vulan"`/`"trungthu"` không có `"ram"` đi kèm bị bỏ qua (quy tắc đọc ShareListV1 ở Constraints).
  - Ví dụ (thường): Given URL kết thúc bằng `#v2.eyJ9` When tôi mở trang Then tôi thấy "Chưa có ngày giỗ nào." và không thấy "Error".
  - Ví dụ (biên): Given link chứa "Ông Nội" 15/7 và "Cụ Tám" ngày 31 tháng 1, `presets` là `["tet", "abc"]` When tôi mở trang Then tôi thấy "Ông Nội — 15/7", ô "Các ngày Tết" đã bật và không thấy "Cụ Tám".
  - Ví dụ (biên, kiểu sai): Given hôm nay là 10/12/2026 và link có ba mục `{"name":"   ","day":5,"month":5,"leap":false}`, `{"name":"Dượng","day":"15","month":7,"leap":false}`, `{"name":"Chú Út","day":8,"month":4,"leap":false}`, `presets` là `["vulan", "tet", "tet"]` When tôi mở trang và bấm "Tải file .ics" Then tôi thấy "Chú Út — 8/4", không thấy "Dượng", ô "Các ngày Tết" đã bật, file có đúng 1 dòng `DTSTART;VALUE=DATE:20270206` với `SUMMARY:Mùng 1 Tết` và không có `SUMMARY:Vu Lan (rằm tháng 7)`.
- R-23: Link tạo trước khi có `both` hoặc `next` vẫn mở được, hai cờ đó tắt. Số năm, lời nhắc và ngôn ngữ không nằm trong link: mỗi người mở link tự chọn.
  - Ví dụ (thường): Given link có mục `{"name":"Bác Hai","day":10,"month":3,"leap":true}` When tôi mở trang Then tôi thấy "Bác Hai — 10/3", "(tháng nhuận)" và không thấy "(cả hai tháng)".
  - Ví dụ (biên): Given chị Thảo chọn "Trước 7 ngày" ở "Nhắc trước mỗi sự kiện" rồi gửi link When anh Minh mở link Then ô "Nhắc trước mỗi sự kiện" của anh không hiện "Trước 7 ngày", và phần `#` giải mã ra JSON chỉ có hai khóa `gio` và `presets`.
- Yêu cầu (EARS): WHEN danh sách thay đổi, the system SHALL ghi danh sách vào phần `#` của URL và không gửi nó tới máy chủ nào.
- Yêu cầu (EARS): IF phần `#` không giải mã được thành danh sách `v1`, THEN the system SHALL hiện trạng thái rỗng.
- Yêu cầu (EARS): WHEN phần `#` đổi do người dùng dán link khác vào cùng tab, the system SHALL hiện danh sách mới mà không tải lại trang.

- Given chị Thảo có "Ông Nội" 15/7 và "Bà Nội" 30/3
- When anh Minh mở đúng URL đó (kể cả phần `#`) trên trình duyệt của anh
- Then anh thấy "Ông Nội — 15/7" rồi "Bà Nội — 30/3" theo đúng thứ tự

### US-09 (F-09): Lời nhắc trước mỗi sự kiện

Nice-to-have, hoãn sau MVP (F-09 `"must": false`). Trang hiện đã có ô "Nhắc trước mỗi sự kiện" (commit 22fe8e9) với mặc định "Không nhắc"; story này đổi mặc định theo F-09.

Là anh Minh, tôi muốn được nhắc trước mỗi ngày giỗ để kịp xin nghỉ hoặc gọi video về nhà.

- R-24: Ô "Nhắc trước mỗi sự kiện" có 4 lựa chọn: "Trước 1 ngày" (mặc định, theo F-09 "day before"), "Trước 3 ngày", "Trước 7 ngày", "Không nhắc" (tiếng Anh "1 day before", "3 days before", "7 days before", "None"). Lựa chọn N ngày: mỗi `VEVENT` có đúng một `VALARM` với `ACTION:DISPLAY`, `TRIGGER:-PND` và `DESCRIPTION` bằng tiêu đề sự kiện. "Không nhắc": file có 0 dòng `BEGIN:VALARM`.
  - Ví dụ (thường): Given danh sách có "Ông Nội" 15/7, N = 10 When tôi giữ mặc định và bấm "Tải file .ics" Then file có 10 dòng "BEGIN:VALARM", mỗi khối có `TRIGGER:-P1D` và `DESCRIPTION:Giỗ Ông Nội`.
  - Ví dụ (biên): Given bật "Các ngày Tết" When tôi chọn "Không nhắc" và bấm "Tải file .ics" Then file có 0 dòng "BEGIN:VALARM"; When tôi chọn "Trước 3 ngày" và bấm "Tải file .ics" Then mọi khối có `TRIGGER:-P3D`.
- R-25: Lời nhắc áp dụng cho mọi sự kiện trong file, cả ngày giỗ lẫn các bộ.
  - Ví dụ (thường): Given bật "Các ngày Tết" và chọn "Trước 7 ngày" When tôi bấm "Tải file .ics" Then sự kiện `SUMMARY:Mùng 1 Tết` có `TRIGGER:-P7D`.
  - Ví dụ (biên): Given 2 ngày giỗ, bật "Các ngày Tết", giữ "Trước 1 ngày" When tôi bấm "Tải file .ics" Then số dòng "BEGIN:VALARM" bằng số dòng "BEGIN:VEVENT".
- Yêu cầu (EARS): WHERE một lời nhắc khác "Không nhắc" được chọn, the system SHALL thêm đúng một `VALARM` có TRIGGER kiểu khoảng thời gian (DURATION) vào mỗi `VEVENT`.
- Yêu cầu (EARS): WHEN trang được mở, the system SHALL chọn sẵn "Trước 1 ngày".

- Given danh sách có "Ông Nội" 15/7 và tôi vừa mở trang
- When tôi bấm "Tải file .ics" mà không đổi "Nhắc trước mỗi sự kiện"
- Then mọi sự kiện trong file có `TRIGGER:-P1D`

### US-10 (F-10): Tạo file lịch dựng sẵn cho Tết và rằm

Nice-to-have, hoãn sau MVP (F-10 `"must": false`).

Là một người chỉ dùng điện thoại, tôi muốn có sẵn một lịch Tết và một lịch rằm/mùng 1 trên mạng để đăng ký mà không phải tạo và nhập file.

- R-26: Có đúng hai file công khai: `https://dioletone.github.io/amlich-ics/feeds/tet.ics` (bộ Tết) và `https://dioletone.github.io/amlich-ics/feeds/ram.ics` (bộ rằm, không bật Vu Lan, Trung Thu). Nội dung bằng file tải từ trang với đúng một bộ đó, tiêu đề tiếng Việt, khoảng thời gian 10 năm tính từ ngày tạo (giờ Asia/Ho_Chi_Minh), cùng UID, không có `VALARM` (mỗi người tự đặt thông báo), không bao giờ có sự kiện giỗ hay dữ liệu người dùng.
  - Ví dụ (thường): Given file được tạo ngày 01/01/2027 When tôi mở `feeds/tet.ics` Then `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270130`, `SUMMARY:Ông Công ông Táo (23 tháng Chạp)`, và file có `DTSTART;VALUE=DATE:20270206` với `UID:tet-2027-mung-1@amlich-ics`.
  - Ví dụ (biên): Given file được tạo ngày 01/01/2027 When tôi mở `feeds/ram.ics` Then `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270108` và `SUMMARY:Mùng 1 tháng 12`; tìm "Giỗ" và "BEGIN:VALARM" trong cả hai file đều ra 0 kết quả.
- Yêu cầu (EARS): The system SHALL không đưa bất kỳ dữ liệu người dùng nào vào lịch dựng sẵn.

- Given lịch dựng sẵn được tạo ngày 05/02/2027
- When tôi mở `https://dioletone.github.io/amlich-ics/feeds/tet.ics`
- Then `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270205` và `SUMMARY:Giao thừa`, và file không có `20270130`

### US-11 (F-10): Lịch dựng sẵn được tạo lại hằng năm

Nice-to-have, hoãn sau MVP (F-10 `"must": false`).

Là người đã đăng ký lịch Tết, tôi muốn lịch đó luôn còn ngày Tết của những năm sắp tới mà tôi không phải làm gì.

- R-27: Workflow `pages` tạo lại hai file ở mỗi lần deploy nhánh main và theo lịch hẹn `cron: "0 0 1 1 *"` (00:00 UTC ngày 01/01, tức 07:00 giờ Asia/Ho_Chi_Minh). Nếu tạo thất bại, workflow đỏ và GitHub Pages giữ bản đã đăng trước đó. Vì GitHub tắt lịch hẹn sau 60 ngày repo không hoạt động, smoke test báo lỗi khi `DTSTAMP` của `feeds/tet.ics` hoặc `feeds/ram.ics` cũ hơn 400 ngày (đề xuất: 1 năm cộng 35 ngày dự phòng), với thông báo "feeds/tet.ics cũ hơn 400 ngày".
  - Ví dụ (thường): Given lần chạy theo lịch hẹn ngày 01/01/2028 thành công When tôi mở `feeds/tet.ics` Then không có `DTSTART` nào nhỏ hơn `20280101` và `DTSTAMP` bắt đầu bằng `20280101T`.
  - Ví dụ (biên): Given `DTSTAMP` của `feeds/tet.ics` là `20260101T000000Z` When smoke test chạy ngày 06/02/2027 (401 ngày sau) Then smoke đỏ với "feeds/tet.ics cũ hơn 400 ngày"; When smoke chạy ngày 04/02/2027 (399 ngày sau) Then smoke xanh.
- Yêu cầu (EARS): IF lần tạo lại hằng năm thất bại, THEN the system SHALL giữ nguyên hai file đã đăng và báo đỏ trong CI.

- Given lịch hẹn ngày 01/01/2027 chạy thành công
- When tôi mở `feeds/ram.ics`
- Then `DTSTAMP` bắt đầu bằng `20270101T` và `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270108`

### US-12 (F-10): Nút thêm lịch dựng sẵn vào Google, Apple, Outlook

Nice-to-have, hoãn sau MVP (F-10 `"must": false`).

Là một người chỉ dùng điện thoại, tôi muốn bấm một nút để thêm lịch Tết vào ứng dụng lịch của mình.

- R-28: Trang có phần "Lịch dựng sẵn" (tiếng Anh "Ready-made calendars") với hai dòng "Các ngày Tết" và "Rằm và mùng 1". Mỗi dòng có 3 đường dẫn "Thêm vào Google", "Thêm vào Apple", "Thêm vào Outlook" (tiếng Anh "Add to Google", "Add to Apple", "Add to Outlook") và hiện nguyên văn địa chỉ https của file để dán tay. Đích của đường dẫn (với X là `tet` hoặc `ram`): Apple `webcal://dioletone.github.io/amlich-ics/feeds/X.ics`; Google `https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fdioletone.github.io%2Famlich-ics%2Ffeeds%2FX.ics`; Outlook `https://outlook.live.com/calendar/0/addfromweb?url=https%3A%2F%2Fdioletone.github.io%2Famlich-ics%2Ffeeds%2FX.ics`.
  - Ví dụ (thường): Given trang tiếng Việt When tôi xem dòng "Các ngày Tết" Then đường dẫn "Thêm vào Apple" có `href` là `webcal://dioletone.github.io/amlich-ics/feeds/tet.ics` và tôi thấy "https://dioletone.github.io/amlich-ics/feeds/tet.ics".
  - Ví dụ (biên): Given trang tiếng Anh When tôi xem dòng "Full moon and new moon days" Then đường dẫn "Add to Outlook" có `href` kết thúc bằng `feeds%2Fram.ics` và không có "#" hay "v1." trong `href`.
- Yêu cầu (EARS): The system SHALL hiện địa chỉ https của mỗi lịch dựng sẵn bên cạnh các nút.

- Given trang tiếng Việt đã mở
- When tôi xem dòng "Các ngày Tết" trong "Lịch dựng sẵn"
- Then tôi thấy "Thêm vào Google", "Thêm vào Apple", "Thêm vào Outlook" và "https://dioletone.github.io/amlich-ics/feeds/tet.ics"

**Kiểm tra INVEST (không phải một story):** chỉ các story MVP có việc trong vòng này; story Nice-to-have được đánh giá để làm sau, không lên kế hoạch việc.

| Story | Phạm vi | I | N | V | E | S | T | Ghi chú |
|---|---|---|---|---|---|---|---|---|
| US-01 | MVP | Có | Có | Có | Có | Có | Có | Đã có mã và test khóa; chỉ xác nhận |
| US-02 | MVP | Có | Có | Có | Có | Có | Có | Thông báo lỗi R-4 và câu trạng thái rỗng: 2 việc XS |
| US-03 | MVP | Có | Có | Có | Có | Có | Có | Khoảng thời gian chung với N = 10 và kiểm tra `years` ở mô-đun: 1 việc S |
| US-04 | MVP | Có | Có | Có | Có | Có | Có | Ô "ngày hôm sau" và khóa `next`: 1 việc S (`gio.js` đã có `shortMonth`) |
| US-05 | MVP | Có | Có | Có | Có | Có | Có | Ô "Các ngày Tết": 1 việc S |
| US-06 | Nice-to-have, hoãn | Có | Có | Có | Có | Có | Có | Không có việc vòng này; sau: 1-2 việc S |
| US-07 | MVP | Có | Có | Có | Có | Có | Có | Sắp xếp sự kiện và thông báo lỗi tạo file: 2 việc XS |
| US-08 | MVP | Có | Có | Có | Có | Có | Có | Thêm `next` vào ShareListV1: 1 việc XS |
| US-09 | Nice-to-have, hoãn | Có | Có | Có | Có | Có | Có | Không có việc vòng này; sau: 1 việc XS |
| US-10 | Nice-to-have, hoãn | Có | Có | Có | Có | Có | Có | Không có việc vòng này |
| US-11 | Nice-to-have, hoãn | Không hẳn (cần US-10) | Có | Có | Có | Có | Có | Không có việc vòng này |
| US-12 | Nice-to-have, hoãn | Không hẳn (cần US-10) | Có | Có | Có | Có | Có | Không có việc vòng này |

## Open questions

- Q-1 (resolved: O-6: A. Trang cố định 10 năm; chỉ tham số `years` của `listEvents` chỉnh được trong code, không thêm ô trên giao diện): Trang có cho người dùng chọn số năm của file không (F-03 ghi "configurable span (default 10 years)")? Áp dụng ở: R-8 (`years` là số nguyên ≥ 1, mặc định 10), US-03, định nghĩa N ở Constraints. (chủ sản phẩm đã quyết định)
- ~~Q-2: Có đưa lựa chọn "ngày hôm sau" cho giỗ ngày 30 ra giao diện không?~~ Đã bỏ (retired): features.json F-04 ghi "configurable to 'next day'", R-12 theo đúng F-04.
- ~~Q-3: Có ô cho Vu Lan và Trung Thu không?~~ Đã bỏ (retired): features.json F-06 ghi "optional Vu Lan (15/7) and Trung Thu (15/8)", R-16 theo đúng F-06.
- ~~Q-4: Có thêm nút "Sao chép link" không?~~ Đã bỏ (retired): không F-id nào yêu cầu; F-08 chỉ yêu cầu danh sách nằm trong URL.
- ~~Q-5: Lời nhắc có đổi sang một giờ cụ thể không?~~ Đã bỏ (retired): F-09 ghi "day before", R-24 dùng `TRIGGER:-P1D`; giờ hiện thật sự là giả định được ghi lại trong buổi thử nghiệm KPI 2.
- ~~Q-6: Lịch đăng ký F-10 đặt ở đâu, CI chạy khi nào?~~ Đã bỏ (retired): R-26, R-27, R-28 nêu đường dẫn, khoảng năm và lịch chạy.
- Q-7 (resolved: O-7: A. Không giới hạn độ dài tên hay số ngày giỗ, không kiểm tra độ dài link, không cảnh báo): Có giới hạn độ dài tên, số ngày giỗ, và trang làm gì khi link vượt trần 2MB của Chrome? Áp dụng ở: R-4, R-21, định dạng `name` và link ở Constraints, dòng tên dài và link quá dài ở Edge cases. (chủ sản phẩm đã quyết định)

## Edge cases

| Tình huống | Loại | Hành vi mong đợi |
|---|---|---|
| Hôm nay là 29/02/2024, N = 10 | Lịch / giới hạn | Khoảng thời gian kết thúc hết 28/02/2034: file có thể có `DTSTART;VALUE=DATE:20340228`, không có `DTSTART` nào từ `20340301` (R-8) |
| Link `v1` do bản cũ của trang tạo, trước khi có `both` hoặc `next` | Dữ liệu phiên bản cũ | Mở bình thường, đủ mục, đúng thứ tự, hai cờ tắt; lần thay đổi kế tiếp ghi lại link theo dạng hiện tại (R-23) |
| Link `v1` có `"next": true` với `day` khác 30, hoặc `"both": true` với `leap` false | Dữ liệu sai một phần | Mục được giữ, cờ bị coi là tắt (ShareListV1 ở Constraints) |
| Link `v1` có mục `name` rỗng, hoặc `day`/`month` là chuỗi `"15"` hay số `2.5`; `presets` có `"vulan"` mà không có `"ram"`, hoặc `["tet", "tet"]` | Dữ liệu sai một phần / trùng lặp | Mục sai bị bỏ, mục khác giữ thứ tự; `"vulan"` bị bỏ qua; mã trùng tính một lần (R-22) |
| Link `#v2.…` hoặc bị cắt giữa chừng | Dữ liệu phiên bản lạ / hỏng | Trạng thái rỗng, không lỗi kỹ thuật (R-22) |
| Chưa có ngày giỗ nào, không bật bộ nào | Trạng thái rỗng | Hiện "Chưa có ngày giỗ nào."; nút "Tải file .ics" bị tắt (R-6, R-18) |
| Xóa mục giỗ cuối cùng | Trạng thái rỗng | Hiện "Chưa có ngày giỗ nào."; nút tải tắt nếu không bật bộ nào, vẫn bật nếu có bộ (R-6) |
| Danh sách có đúng 1 ngày giỗ, N = 10 | Một mục | Nút "Tải file .ics" bật; file có 10 sự kiện (R-8) |
| 20 ngày giỗ + bộ Tết + bộ rằm, N = 10 | Nhiều mục | Một file duy nhất, tạo dưới 1 giây (NFR); danh sách giữ thứ tự thêm, file xếp theo ngày (R-29) |
| Ngày "1" hoặc "30", tháng "1" hoặc "12" | Giới hạn (hợp lệ) | Được thêm; ngày 30 trong tháng thiếu dùng ngày 29 hoặc ngày hôm sau (R-12) |
| Ngày "0", "31" hoặc "2.5"; tháng "0" hoặc "13" | Giới hạn (không hợp lệ) | Không thêm; hiện "Ngày âm lịch phải là số nguyên từ 1 đến 30." hoặc "Tháng âm lịch phải là số nguyên từ 1 đến 12." (R-4) |
| `listEvents` nhận `years` 0 hoặc 2.5 | Giới hạn (mô-đun) | Ném `RangeError`; trên trang không xảy ra vì N luôn là 10 (R-8, Q-1) |
| Tên chỉ có khoảng trắng | Input sai | Không thêm; hiện "Nhập tên người đã khuất." (R-4) |
| Tên có khoảng trắng hai đầu "  Cô Sáu  " | Input sai | Lưu và hiện "Cô Sáu"; UID tính trên tên đã cắt (R-4, R-9) |
| Tên chứa "Bà & Ông" | Input sai / bảo mật | Hiện nguyên văn "Bà & Ông", không thấy "&amp;" (US-02) |
| Tên chứa `,` `;` `\` | Input sai | Được thêm; file escape theo RFC 5545 (R-7) |
| Tên dài 250 ký tự có dấu | Văn bản dài | Được thêm, hiện nguyên văn, không báo lỗi (R-4, Q-7); file gấp dòng ≤ 75 octet, không cắt đôi ký tự (NFR bảo mật) |
| Link quá dài: danh sách làm phần `#` vượt 2MB | Giới hạn | Trang không chặn thêm mục và không cảnh báo (Q-7); danh sách vẫn hiện và tải file được trong tab đang mở, nhưng Chrome có thể không mở lại được link đó. Ước tính: 100 giỗ, mỗi tên 100 ký tự (tối đa 3 byte UTF-8 mỗi ký tự) cho dưới 50 KB sau base64url, dưới 3% trần 2MB |
| Thêm "Ông Nội" 15/7 hai lần | Trùng lặp | Danh sách hiện 2 dòng; file chỉ có một sự kiện mỗi năm vì UID trùng bị gộp (R-19) |
| "Ông Nội" và "Ông nội" cùng 15/7 | Trùng lặp (khác chữ hoa) | Hai ngày giỗ khác nhau, hai bộ UID khác nhau; sửa chữ hoa rồi nhập lại sinh sự kiện mới, sự kiện cũ vẫn còn trong lịch (R-9) |
| Bật cả bộ Tết và bộ rằm (khi có US-06) | Trùng ngày | Ngày 06/02/2027 có cả "Mùng 1 Tết" và "Mùng 1 tháng 1", UID khác nhau, Tết đứng trước (R-29) |
| Đã đăng ký `feeds/tet.ics` (khi có US-10) và tải file có bộ Tết | Trùng giữa hai lịch | Lịch hiện ngày Tết hai lần vì là hai lịch khác nhau; dưới ô "Các ngày Tết" có gợi ý "Nếu đã đăng ký lịch Tết dựng sẵn, không cần bật ô này." |
| Mất mạng trước khi mở trang lần đầu | Offline / network | Trình duyệt báo không tải được trang; sản phẩm không có chế độ ngoại tuyến |
| Mất mạng sau khi trang đã tải | Offline / network | Given trang đã tải và DevTools đặt "Offline" When nhập "Ông Nội", "15", "7", bấm "Thêm ngày giỗ", bấm "English" rồi bấm "Download .ics file" Then thấy "Ông Nội — 15/7" và "Add giỗ", trình duyệt lưu `amlich.ics`, không hiện lỗi mạng (R-20) |
| GoatCounter không trả lời hoặc bị trình chặn quảng cáo chặn | Offline / timeout | Trang chạy bình thường, không hiện lỗi; chỉ mất một lượt đếm KPI 4 |
| Hết thời gian chờ / lỗi một phần khi gọi máy chủ | Timeout | N/A: sau khi tải trang, sản phẩm không gọi máy chủ nào với dữ liệu người dùng |
| Ứng dụng lịch không lấy được `feeds/tet.ics` (mất mạng, khi có US-10) | Offline / network | Ứng dụng giữ bản đã lấy trước đó; Outlook có thể cập nhật chậm hơn 24 giờ (00-research.md) |
| Trình duyệt chặn tải file | Lỗi một phần / quyền | Không có file; danh sách và link giữ nguyên; người dùng cho phép tải rồi bấm "Tải file .ics" lại |
| Tạo file ném lỗi | Lỗi | Hiện "Không tạo được file .ics. Tải lại trang rồi bấm "Tải file .ics" lần nữa." (R-19) |
| `localStorage` bị chặn (chặn cookie, chế độ riêng tư) | Quyền bị từ chối | Ngôn ngữ vẫn đổi được trong lần truy cập này, không báo lỗi (R-17) |
| Hai tab mở hai link khác nhau | Dùng đồng thời | Mỗi tab giữ danh sách trong URL riêng, không ghi đè nhau; chỉ ngôn ngữ đã lưu là dùng chung |
| Anh Minh ở Melbourne (UTC+10/+11, có giờ mùa hè) | Múi giờ / DST | "Hôm nay", "Lần tới:" và khoảng thời gian của file tính theo UTC+7 (R-2); sự kiện là ngày (DATE), không có giờ (giả định hiện đúng ngày, cần thử thật) |
| Giao diện tiếng Anh | Locale | Ngày dương vẫn `DD/MM/YYYY`, ngày âm vẫn `d/m`; tiêu đề bộ theo bảng tiếng Anh, tiêu đề giỗ giữ "Giỗ" (R-19) |
| Giỗ tháng nhuận ở năm không có tháng nhuận đó | Lịch | Chỉ cúng tháng thường (R-10, R-11) |
| Lịch hẹn CI bị GitHub tắt sau 60 ngày không hoạt động (khi có US-11) | Lỗi một phần | File cũ vẫn phục vụ với ít nhất 9 năm sự kiện; smoke đỏ khi quá 400 ngày (R-27) |
| Năm nhập vào | Giới hạn năm | N/A: người dùng không nhập năm; khoảng thời gian tính từ hôm nay |

## Permissions

Một role: mọi người dùng như nhau, không đăng nhập, không có quản trị viên. Lý do: sản phẩm không có máy chủ hay dữ liệu dùng chung; ai có link là có danh sách, danh sách chỉ nằm trên thiết bị và trong link của người đó. Lịch dựng sẵn (Nice-to-have) là file công khai chỉ đọc, chỉ CI của repo (quyền ghi repo) tạo ra. Bảng số liệu GoatCounter chỉ chủ dự án xem được và không chứa dữ liệu người dùng.
