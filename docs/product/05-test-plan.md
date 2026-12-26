# Test plan: Âm lịch ICS: ngày giỗ, Tết và rằm trong lịch bạn đang dùng

Quy ước chung cho mọi ca dưới đây:

- "Hôm nay" và mọi thời điểm là giờ Asia/Ho_Chi_Minh (UTC+7), trừ khi ghi rõ UTC. Ngày dương viết DD/MM/YYYY, ngày âm viết d/m. Mọi ngày trong ca lấy nguyên văn từ ví dụ của 02-prd.md hoặc suy ra trực tiếp từ chúng (ví dụ rằm tháng 7 năm 2026 là 27/08/2026 theo R-16 (US-06)).
- Ca mô-đun gọi hàm trực tiếp bằng `node --test`. Ca trang chạy trong DOM giả của `tests/page.test.mjs` với đồng hồ giả. Ca "trang thật" chạy bằng smoke Playwright (`tests/smoke/site.spec.mjs`) trên `https://dioletone.github.io/amlich-ics/`.
- `[edge]` đánh dấu ca biên hoặc ca đặc biệt lấy từ bảng Edge cases của 02-prd.md. Hai dòng của bảng đó ghi N/A ("Hết thời gian chờ / lỗi một phần khi gọi máy chủ" và "Năm nhập vào") không có ca, vì trang không gọi máy chủ với dữ liệu người dùng và người dùng không nhập năm. Ca "Thuộc tính" (property) chạy trên mọi ngày của một khoảng, hoặc trên mẫu ngẫu nhiên có seed cố định ghi trong file test, để kết quả lặp lại được.
- File `tests/acceptance/issue-9-amlich.test.mjs` bị khóa trong `.loop/locked-tests.txt`. Không ca nào sửa file đó; ca mới nằm trong file test khác. Các test khóa issue-8, issue-20, issue-39 cũng giữ nguyên (O-10): quy tắc lọc R-22 nằm trong hàm riêng `sanitizeList` (share.js) chạy sau `decodeList`; ô "ngày hôm sau" đặt ngoài thẻ form `#gio-form`; file đếm GoatCounter được tự host trong repo.
- Khi một ca trích rule của story khác, phần thân ca ghi rule kèm story sở hữu nó theo 02-prd.md, dạng "R-6 (US-02)"; tiêu đề ca chỉ ghi US của task sở hữu và mã rule. Trong backlog.json, `rules` của một task chỉ gồm rule thuộc story `ac` của nó; rule của story khác (R-18 (US-07), R-29 (US-07) ở T-15) được ghi trong `title` của task.
- Nền đã có trên main trước T-1 (theo mục "Khoảng cách với mã hiện tại" của 04-architecture.md): form thêm giỗ (nhập sai thì bỏ qua, không báo gì), mục "Tên — d/m" có "Lần tới:", nút "Xóa" và các nhãn "(tháng nhuận)", "(cả hai tháng)" (khóa `leapMonth`, `gioBothMark` đã có trong `i18n.js`; T-8 kiểm đủ các tổ hợp của hai nhãn này), link `#v1.` cho `name`, `day`, `month`, `leap`, `both`, các hàm `listEvents`, `gioEvents`, `tetEvents`, `ramEvents`, `buildIcs`, ô "Nhắc trước mỗi sự kiện" (mặc định "Không nhắc"), nút đổi ngôn ngữ và `pickLang`. Mỗi ca chỉ dựa vào nền này và vào các task trong `depends` (trực tiếp hoặc gián tiếp) của task sở hữu nó trong backlog.json. US của mỗi ca trùng với `ac` của task sở hữu.
- Ca đã bỏ vẫn giữ ID và mang nhãn "retired". TC-02-15 chuyển thành TC-05-9 (task sở hữu T-10, US-05). TC-07-18 chuyển thành TC-06-7 (task sở hữu T-15, US-06).
- Phạm vi: TC-06-x, TC-09-x, TC-10-x và các task T-15 đến T-21 (M4, M5) thuộc story Nice-to-have, hoãn sau vòng này (02-prd.md). Các ca này được viết sẵn để làm sau, không chạy trong vòng này. T-22 (M3) thuộc MVP: nó tách từ T-12 (T-12 giữ R-18, T-22 nhận R-19) nên mang số mới, và đứng ngay sau T-12 trong backlog.json.

## Test cases

### TC-01-1 (US-01, R-1): Ngày âm hôm nay vào mùng 1 Tết 2027

- Given hôm nay là 06/02/2027 và trình duyệt dùng "vi-VN"
- When tôi mở trang
- Then tôi thấy "Hôm nay theo âm lịch: 1/1/2027"

### TC-01-2 (US-01, R-1): Năm 1985 lịch Việt khác lịch Trung Quốc [edge]

- Given hôm nay là 21/01/1985, rồi hôm nay là 20/02/1985
- When tôi mở trang mỗi lần
- Then lần đầu tôi thấy "Hôm nay theo âm lịch: 1/1/1985"; lần sau tôi thấy "Hôm nay theo âm lịch: 1/2/1985" và không thấy "1/1/1985"

### TC-01-3 (US-01, R-2): Máy ở New York vẫn dùng ngày Việt Nam [edge]

- Given máy đặt múi giờ America/New_York và thời điểm là 16/08/2027 17:30 UTC (đã là 17/08/2027 ở Việt Nam)
- When tôi mở trang
- Then tôi thấy "Hôm nay theo âm lịch: 16/7/2027"

### TC-01-4 (US-01, R-2): Ranh giới nửa đêm giờ Việt Nam [edge]

- Given máy đặt múi giờ UTC
- When tôi mở trang lúc 07/02/2027 16:59 UTC (23:59 ngày 07/02/2027 ở Việt Nam), rồi lúc 07/02/2027 17:00 UTC (00:00 ngày 08/02/2027), rồi lúc 07/02/2027 17:10 UTC (00:10 ngày 08/02/2027)
- Then lần lượt tôi thấy "Hôm nay theo âm lịch: 2/1/2027", "Hôm nay theo âm lịch: 3/1/2027", "Hôm nay theo âm lịch: 3/1/2027"

### TC-01-5 (US-01, R-3): Ngày trong tháng nhuận có nhãn

- Given hôm nay là 22/03/2023 và trình duyệt dùng "vi-VN"
- When tôi mở trang
- Then tôi thấy "Hôm nay theo âm lịch: 1/2/2023 (tháng nhuận)"

### TC-01-6 (US-01, R-3): Tháng thường ngay sau tháng nhuận không có nhãn [edge]

- Given hôm nay là 20/04/2023 (đầu tháng 3 thường, ngay sau tháng 2 nhuận)
- When tôi mở trang
- Then tôi thấy "Hôm nay theo âm lịch: 1/3/2023" và không thấy "(tháng nhuận)"

### TC-01-7 (US-01, R-1): Thuộc tính đổi lịch trên mọi ngày 2019-2036

- Given mọi ngày dương d từ 01/01/2019 đến 31/12/2036, gồm 29/02/2020, 29/02/2024, 29/02/2028, 29/02/2032, 29/02/2036 và mọi ngày 31/12
- When gọi `solarToLunar(d)` rồi `lunarToSolar(day, month, year, leap)` của kết quả
- Then (a) kết quả quay về đúng d; (b) ngày âm của d+1 bằng ngày âm của d cộng 1, hoặc bằng 1 khi sang tháng mới; (c) mỗi tháng âm nằm trọn trong khoảng dài 29 hoặc 30 ngày; (d) mỗi năm âm nằm trọn trong khoảng (2019 đến 2035; bỏ năm âm 2018 và 2036 vì bị cắt ở hai đầu) có 12 hoặc 13 tháng, và năm 13 tháng có đúng một tháng mang `leap: true`; (e) mùng 1 tháng 1 âm luôn rơi từ 21/01 đến 20/02 dương lịch

### TC-01-8 (US-01, R-1): Khung chạy được trên trang thật

- Given workflow `pages` vừa deploy nhánh main
- When smoke Playwright mở `https://dioletone.github.io/amlich-ics/`
- Then phản hồi có mã HTTP 200, và trong 3 giây dòng ngày âm khớp mẫu `Hôm nay theo âm lịch: \d{1,2}/\d{1,2}/\d{4}` (không còn "…")

### TC-02-1 (US-02, R-4): Thêm một ngày giỗ hợp lệ

- Given hôm nay là 10/12/2026 và danh sách trống
- When tôi nhập "Ông Nội" vào "Tên người đã khuất", "15" vào "Ngày âm lịch (1-30)", "7" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ"
- Then tôi thấy "Ông Nội — 15/7", không thấy "Nhập tên người đã khuất.", và vùng `role="alert"` rỗng ("Lần tới:" và nút tải được kiểm ở TC-02-20, thuộc T-5)

### TC-02-2 (US-02, R-4): Tên chỉ có khoảng trắng bị từ chối [edge]

- Given danh sách trống và URL không có phần `#`
- When tôi nhập "   " (3 khoảng trắng) vào "Tên người đã khuất", "15" vào "Ngày âm lịch (1-30)", "7" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ"
- Then tôi thấy đúng 1 thông báo "Nhập tên người đã khuất." trong vùng `role="alert"`, tiêu điểm ở ô "Tên người đã khuất", vẫn thấy "Chưa có ngày giỗ nào.", URL vẫn không có phần `#`, và nút "Tải file .ics" vẫn tắt; When tôi nhập "A" (1 ký tự) và bấm lại Then tôi thấy "A — 15/7"

### TC-02-3 (US-02, R-4): Giá trị biên của ngày âm [edge]

- Given danh sách trống, tên "Dì Út", tháng "12"
- When tôi lần lượt nhập vào "Ngày âm lịch (1-30)" các giá trị trong bảng và bấm "Thêm ngày giỗ" sau mỗi lần
- Then kết quả đúng như bảng; mỗi lần bị từ chối thì tiêu điểm về ô ngày, ô có `aria-invalid="true"`, danh sách và phần `#` giữ nguyên

| Ngày nhập | Kết quả |
|---|---|
| 0 | "Ngày âm lịch phải là số nguyên từ 1 đến 30.", không thêm |
| 1 | thêm "Dì Út — 1/12" |
| 2 | thêm "Dì Út — 2/12" |
| 29 | thêm "Dì Út — 29/12" |
| 30 | thêm "Dì Út — 30/12" |
| 31 | "Ngày âm lịch phải là số nguyên từ 1 đến 30.", không thấy "Dì Út — 31/12" |

### TC-02-4 (US-02, R-4): Giá trị biên của tháng âm [edge]

- Given danh sách trống, tên "Cô Sáu", ngày "9"
- When tôi lần lượt nhập vào "Tháng âm lịch (1-12)" các giá trị trong bảng và bấm "Thêm ngày giỗ" sau mỗi lần
- Then kết quả đúng như bảng

| Tháng nhập | Kết quả |
|---|---|
| 0 | "Tháng âm lịch phải là số nguyên từ 1 đến 12.", không thêm |
| 1 | thêm "Cô Sáu — 9/1" |
| 2 | thêm "Cô Sáu — 9/2" |
| 11 | thêm "Cô Sáu — 9/11" |
| 12 | thêm "Cô Sáu — 9/12" |
| 13 | "Tháng âm lịch phải là số nguyên từ 1 đến 12.", không thêm |

### TC-02-5 (US-02, R-4): Ngày không phải số nguyên [edge]

- Given danh sách trống, tên "Dì Út", tháng "4"
- When tôi nhập "2.5", rồi "abc", rồi để trống ô "Ngày âm lịch (1-30)" và bấm "Thêm ngày giỗ" sau mỗi lần
- Then cả ba lần tôi thấy "Ngày âm lịch phải là số nguyên từ 1 đến 30.", không thấy "Dì Út — 2.5/4", và trình duyệt không hiện bong bóng lỗi riêng (form có `novalidate`)

### TC-02-6 (US-02, R-4): Chỉ báo lỗi đầu tiên theo thứ tự tên, ngày, tháng [edge]

- Given danh sách trống
- When tôi nhập tên "   ", ngày "31", tháng "13" và bấm "Thêm ngày giỗ"; rồi sửa tên thành "Dì Út" và bấm lại; rồi sửa ngày thành "30" và bấm lại; rồi sửa tháng thành "12" và bấm lại
- Then lần lượt vùng `role="alert"` chứa đúng một câu: "Nhập tên người đã khuất.", rồi "Ngày âm lịch phải là số nguyên từ 1 đến 30.", rồi "Tháng âm lịch phải là số nguyên từ 1 đến 12."; lần cuối tôi thấy "Dì Út — 30/12" và vùng `role="alert"` rỗng

### TC-02-7 (US-02, R-4): Tên có khoảng trắng hai đầu được cắt [edge]

- Given danh sách trống
- When tôi nhập "  Cô Sáu  " vào "Tên người đã khuất", "9" vào "Ngày âm lịch (1-30)", "2" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ"
- Then tôi thấy "Cô Sáu — 9/2", và phần `#` giải mã ra `"name": "Cô Sáu"` (không có khoảng trắng hai đầu)

### TC-02-8 (US-02, R-4): Tên dài 250 ký tự có dấu [edge]

- Given danh sách trống
- When tôi nhập 250 lần chữ "ễ" vào "Tên người đã khuất", "4" vào "Ngày âm lịch (1-30)", "9" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ"
- Then mục mới có đủ 250 chữ "ễ" và "— 4/9", và không có thông báo lỗi nào

### TC-02-9 (US-02, R-4): Thông báo lỗi tiếng Anh

- Given trình duyệt dùng "en-AU" và danh sách trống
- When tôi để trống tên và bấm "Add giỗ"; rồi nhập tên "Dì Út", ngày "0"; rồi ngày "5", tháng "13"
- Then lần lượt tôi thấy "Enter the name.", "Lunar day must be a whole number from 1 to 30.", "Lunar month must be a whole number from 1 to 12."

### TC-02-10 (US-02, R-5): Ngày dương lần tới

- Given hôm nay là 10/12/2026 và link có "Ông Nội" 15/7
- When tôi mở trang
- Then tôi thấy "Ông Nội — 15/7" và "Lần tới: 16/08/2027"

### TC-02-11 (US-02, R-5): Giỗ đúng hôm nay được tính là lần tới [edge]

- Given thời điểm 08/02/2027 00:10 giờ Việt Nam và link có "Thầy" 3/1
- When tôi mở trang
- Then tôi thấy "Lần tới: 08/02/2027"

### TC-02-12 (US-02, R-5): Vừa qua nửa đêm Việt Nam [edge]

- Given link có "Ông Nội" 15/7
- When tôi mở trang lúc 16/08/2027 16:59 UTC (23:59 ngày 16/08/2027 ở Việt Nam), rồi lúc 16/08/2027 17:30 UTC (17/08/2027 ở Việt Nam)
- Then lần đầu tôi thấy "Lần tới: 16/08/2027"; lần sau tôi không thấy "Lần tới: 16/08/2027", và tôi thấy "Lần tới: 03/09/2028" (rằm tháng 7 âm năm 2028, `lunarToSolar(15, 7, 2028)` của F-01)

### TC-02-13 (US-02, R-6): Xóa đúng một mục

- Given danh sách có "Ông Nội — 15/7" và "Bà Nội — 30/3"
- When tôi bấm "Xóa" ở "Ông Nội"
- Then tôi thấy "Bà Nội — 30/3", không thấy "Ông Nội — 15/7", tiêu điểm ở nút "Xóa" của "Bà Nội", và phần `#` giải mã ra `gio` chỉ có "Bà Nội"

### TC-02-14 (US-02, R-6): Xóa mục cuối khi không bật bộ nào [edge]

- Given danh sách chỉ có "Chú Ba — 5/11" và không bật bộ nào
- When tôi bấm "Xóa"
- Then tôi thấy "Chưa có ngày giỗ nào.", nút "Tải file .ics" bị tắt, và tiêu điểm ở ô "Tên người đã khuất"; ở giao diện tiếng Anh câu rỗng là "No giỗ yet."

### TC-02-15 (US-02, R-6): Xóa mục cuối khi còn bộ Tết [edge] (retired)

- Given ca này đã bỏ (retired) vì cần ô "Các ngày Tết" của T-10
- When tôi tìm ca kiểm tra "xóa mục giỗ cuối khi bộ Tết đang bật"
- Then ca đó là TC-05-9, thuộc T-10; TC-02-15 không còn được chạy

### TC-02-16 (US-02, R-7): Sự kiện giỗ cả ngày trong file

- Given hôm nay là 10/12/2026 và danh sách chỉ có "Ông Nội" 15/7
- When tôi bấm "Tải file .ics"
- Then `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270816`, `DTEND;VALUE=DATE:20270817` và `SUMMARY:Giỗ Ông Nội`

### TC-02-17 (US-02, R-7): Escape ký tự đặc biệt trong tên [edge]

- Given danh sách có "Nguyễn Văn Tư, chú; út" 1/1 và "A\B" 2/1
- When tôi bấm "Tải file .ics"
- Then file có dòng `SUMMARY:Giỗ Nguyễn Văn Tư\, chú\; út` và dòng `SUMMARY:Giỗ A\\B`

### TC-02-18 (US-02, R-7): Tên hiện nguyên văn, không thành HTML [edge]

- Given danh sách trống
- When tôi thêm "Bà & Ông" 1/1, rồi thêm 2/1 với tên H là chữ "Chú" nằm giữa thẻ HTML mở và thẻ đóng của phần tử `b` (gõ đủ các dấu U+003C và U+003E)
- Then tôi thấy "Bà & Ông — 1/1" (không thấy "&amp;"); `textContent` của mục thứ hai chứa nguyên văn H rồi " — 2/1", kể cả các dấu U+003C và U+003E; trong danh sách không có phần tử `b` nào

### TC-02-19 (US-02, R-7): Gấp dòng tên dài không cắt đôi ký tự [edge]

- Given danh sách có tên 250 chữ "ễ" ngày 4/9
- When tôi bấm "Tải file .ics"
- Then mọi dòng của file dài tối đa 75 octet (không tính CRLF), mỗi dòng giải mã UTF-8 được riêng, và sau khi bỏ gấp dòng có `SUMMARY:Giỗ ` theo sau đúng 250 chữ "ễ"

### TC-02-20 (US-02, R-5, R-6): Ca chấp nhận của US-02

- Given hôm nay là 10/12/2026, danh sách trống và không bật bộ nào
- When tôi nhập "Ông Nội" vào "Tên người đã khuất", "15" vào "Ngày âm lịch (1-30)", "7" vào "Tháng âm lịch (1-12)" và bấm "Thêm ngày giỗ"
- Then tôi thấy "Ông Nội — 15/7" và "Lần tới: 16/08/2027", không thấy "Chưa có ngày giỗ nào.", và nút "Tải file .ics" được bật. Trước khi thêm, nút này có thuộc tính `disabled`.

### TC-02-21 (US-02, R-7): Biên 75 octet khi gấp dòng [edge]

- Given `foldLine` nhận các dòng (không tính CRLF) trong bảng. "ễ" là U+1EC5, chiếm 3 octet UTF-8.
- When gọi `foldLine(line)` cho từng dòng
- Then kết quả đúng như bảng. Mỗi dòng con dài tối đa 75 octet. Dòng tiếp nối bắt đầu bằng CRLF và một khoảng trắng. Bỏ gấp dòng thì được lại đúng dòng ban đầu.

| Dòng vào | Độ dài | Kết quả |
|---|---|---|
| 74 chữ "a" | 74 octet | 1 dòng, giữ nguyên |
| 75 chữ "a" | 75 octet | 1 dòng, giữ nguyên |
| 76 chữ "a" | 76 octet | 2 dòng: 75 chữ "a", rồi " a" |
| 72 chữ "a" + "ễ" | 75 octet | 1 dòng, giữ nguyên |
| 73 chữ "a" + "ễ" | 76 octet | 2 dòng: 73 chữ "a" (73 octet, không cắt đôi "ễ"), rồi " ễ" |
| 74 chữ "a" + "ễ" | 77 octet | 2 dòng: 74 chữ "a", rồi " ễ" |

### TC-02-22 (US-02, R-5): Ngày "Next:" ở giao diện tiếng Anh vẫn là DD/MM/YYYY [edge]

- Given trình duyệt dùng "en-AU", chưa lưu lựa chọn ngôn ngữ, hôm nay là 10/12/2026 và link có "Ông Nội" 15/7
- When tôi mở trang
- Then tôi thấy "Ông Nội — 15/7" (ngày âm dạng `d/m`) và "Next: 16/08/2027" (ngày dương dạng `DD/MM/YYYY`); không thấy "7/15", "08/16/2027" hay "Lần tới:"

### TC-03-1 (US-03, R-8): File 10 năm cho một ngày giỗ [edge]

- Given hôm nay là 10/12/2026, N = 10 và danh sách chỉ có "Ông Nội" 15/7
- When tôi bấm "Tải file .ics"
- Then file "amlich.ics" có đúng 10 dòng "BEGIN:VEVENT", dòng `DTSTART` đầu tiên là `DTSTART;VALUE=DATE:20270816`, mọi `DTSTART` nhỏ hơn `20361210`, và mọi UID kết thúc bằng `@amlich-ics`

### TC-03-2 (US-03, R-8): Hôm nay là đầu khoảng [edge]

- Given thời điểm 08/02/2027 00:10 giờ Việt Nam, N = 10 và danh sách chỉ có "Thầy" 3/1
- When tôi bấm "Tải file .ics"
- Then dòng `DTSTART` đầu tiên là `DTSTART;VALUE=DATE:20270208` và file có đúng 10 dòng "BEGIN:VEVENT" (lần cúng năm 2037 rơi sau 08/02/2037 nên không có)

### TC-03-3 (US-03, R-8): Hôm nay là 29/02 [edge]

- Given hôm nay là 29/02/2024, N = 10, mùng 1 Tết năm 2034 lấy từ `lunarToSolar(1, 1, 2034)` là 19/02/2034, và danh sách có "Cô Năm" 10/1 và "Chú Bảy" 11/1
- When tôi bấm "Tải file .ics"
- Then file có `DTSTART;VALUE=DATE:20340228` với `SUMMARY:Giỗ Cô Năm`, không có `DTSTART;VALUE=DATE:20340301`, và không `DTSTART` nào lớn hơn `20340228`

### TC-03-4 (US-03, R-8): Giá trị biên của `years` [edge]

- Given `from` là `"2026-12-10"` và danh sách chỉ có "Ông Nội" 15/7
- When gọi `listEvents` với từng giá trị `years` trong bảng
- Then kết quả đúng như bảng

| `years` | Kết quả |
|---|---|
| -1 | ném `RangeError` |
| 0 | ném `RangeError` |
| 1 | đúng 1 sự kiện, ngày `2027-08-16`, không ngày nào từ `2027-12-10` |
| 2 | đúng 2 sự kiện, sự kiện đầu ngày `2027-08-16`, không ngày nào từ `2028-12-10` |
| 2.5 | ném `RangeError` |
| `"10"` (chuỗi) | ném `RangeError` |
| không truyền | như 10: đúng 10 sự kiện |

### TC-03-5 (US-03, R-8): Cuối khoảng là mở, đầu khoảng là đóng [edge]

- Given danh sách chỉ có "Ông Nội" 15/7; lần cúng năm âm 2026 là 27/08/2026 (rằm tháng 7 năm 2026, R-16 (US-06)) và năm âm 2027 là 16/08/2027
- When gọi `listEvents` với `years: 1` và `from` lần lượt là `"2026-08-16"`, `"2026-08-27"`, `"2026-08-28"`
- Then lần lượt nhận: đúng 1 sự kiện `2026-08-27` (vì `2027-08-16` bằng cuối khoảng nên bị loại); đúng 2 sự kiện `2026-08-27` và `2027-08-16`; đúng 1 sự kiện `2027-08-16`

### TC-03-6 (US-03, R-9): UID không đổi theo ngày tải và lời nhắc

- Given danh sách có "Ông Nội" 15/7
- When tôi tải file ngày 10/12/2026 với "Không nhắc", rồi chọn "Trước 3 ngày" và tải file ngày 11/12/2026
- Then trong cả hai file sự kiện 16/08/2027 có `UID:gio-15-7-2027-d4.6e.67.20.4e.1ed9.69@amlich-ics`

### TC-03-7 (US-03, R-9): Đổi chữ hoa thì đổi UID [edge]

- Given danh sách có "Ông nội" 15/7 (chữ "n" thường) và hôm nay là 10/12/2026
- When tôi bấm "Tải file .ics"
- Then sự kiện 16/08/2027 có `UID:gio-15-7-2027-d4.6e.67.20.6e.1ed9.69@amlich-ics`, khác UID của "Ông Nội"

### TC-03-8 (US-03, R-9): Ký tự ngoài BMP là một mã [edge]

- Given hôm nay là 10/12/2026
- When tôi nhập "𡨸" vào "Tên người đã khuất", "1" vào "Ngày âm lịch (1-30)", "1" vào "Tháng âm lịch (1-12)", bấm "Thêm ngày giỗ" rồi bấm "Tải file .ics"
- Then sự kiện `DTSTART;VALUE=DATE:20270206` có `UID:gio-1-1-2027-21a38@amlich-ics`

### TC-03-9 (US-03, R-9): Tên dạng tổ hợp được chuẩn hóa NFC [edge]

- Given hôm nay là 10/12/2026 và tên được nhập là "O" + U+0302 + "ng Nội" (chữ "Ô" dạng tổ hợp)
- When tôi thêm ngày 15/7 và bấm "Tải file .ics"
- Then sự kiện 16/08/2027 có `UID:gio-15-7-2027-d4.6e.67.20.4e.1ed9.69@amlich-ics` và `SUMMARY:Giỗ Ông Nội` ở dạng NFC, giống hệt khi nhập "Ông Nội" dạng dựng sẵn

### TC-03-10 (US-03, R-8): Thuộc tính của khoảng thời gian

- Given 200 ngày `from` ngẫu nhiên (seed cố định) từ 2024-01-01 đến 2030-12-31, luôn gồm 2024-02-29, 2028-02-29 và 2026-12-31; `years` từ 1 đến 10; một ngày giỗ ngẫu nhiên với ngày 1-30, tháng 1-12, `leap` false
- When gọi `listEvents` cho mỗi bộ giá trị
- Then (a) mọi ngày d thỏa `from ≤ d < cuối khoảng` của R-8; (b) các ngày tăng dần, không trùng; (c) hai lần cúng liền nhau cách 353-385 ngày (352-386 ngày khi ngày âm là 30, do lùi về 29 hoặc sang hôm sau); (d) kết quả với `years: k` là phần đầu của kết quả với `years: k + 1` (đơn điệu); (e) mọi UID khác nhau

### TC-03-11 (US-03, R-8): Không dùng RRULE

- Given hôm nay là 10/12/2026 và danh sách có "Ông Nội" 15/7 và "Bà Nội" 30/3
- When tôi bấm "Tải file .ics"
- Then file có 0 dòng chứa `RRULE` và 0 dòng chứa `RSCALE`, và có đúng 20 dòng "BEGIN:VEVENT" (mỗi lần cúng là một `VEVENT`)

### TC-03-12 (US-03, R-8): Máy ở Melbourne đã sang ngày mới, Việt Nam thì chưa [edge]

- Nguồn rule: R-2 (US-01) cho "Hôm nay", R-5 (US-02) cho "Lần tới:"
- Given máy đặt múi giờ Australia/Melbourne, N = 10, không bật bộ nào, thời điểm và link theo từng dòng của bảng (dòng 1 là giờ mùa hè UTC+11, dòng 2 là giờ chuẩn UTC+10)
- When tôi mở trang rồi bấm "Tải file .ics"
- Then trang và file đúng như bảng: cả ba giá trị theo ngày ở Việt Nam, không theo ngày của máy; mỗi file có đúng 10 dòng "BEGIN:VEVENT", mọi `DTSTART` có dạng `DTSTART;VALUE=DATE:YYYYMMDD` (không có giờ, không có `TZID`)

| Thời điểm UTC | Giờ Việt Nam | Giờ Melbourne | Link có | Hôm nay theo âm lịch | Lần tới | `DTSTART` đầu tiên | Mọi `DTSTART` nhỏ hơn |
|---|---|---|---|---|---|---|---|
| 07/02/2027 16:30 | 07/02/2027 23:30 | 08/02/2027 03:30 | "Thầy" 2/1 | 2/1/2027 | 07/02/2027 | `20270207` | `20370207` |
| 16/08/2027 16:30 | 16/08/2027 23:30 | 17/08/2027 02:30 | "Ông Nội" 15/7 | 15/7/2027 | 16/08/2027 | `20270816` | `20370816` |

### TC-04-1 (US-04, R-10): Giỗ tháng nhuận cúng ở tháng thường

- Given hôm nay là 01/05/2028
- When tôi nhập "Bác Hai" vào "Tên người đã khuất", "10" vào "Ngày âm lịch (1-30)", "3" vào "Tháng âm lịch (1-12)", đánh dấu "Tháng nhuận" và bấm "Thêm ngày giỗ"
- Then tôi thấy "Bác Hai — 10/3", "(tháng nhuận)" và "Lần tới: 23/04/2029"

### TC-04-2 (US-04, R-10): Năm có và năm không có tháng nhuận đó [edge]

- Given hôm nay là 01/01/2023 và danh sách chỉ có "Ông nội" 10/2 đánh dấu "Tháng nhuận"
- When tôi bấm "Tải file .ics"
- Then file có `DTSTART;VALUE=DATE:20230301` (10/2 tháng thường), không có `DTSTART;VALUE=DATE:20230331` (10/2 nhuận), và năm âm 2024 có đúng 1 sự kiện `DTSTART;VALUE=DATE:20240319`

### TC-04-3 (US-04, R-11): Cúng cả hai tháng

- Given hôm nay là 01/01/2025
- When tôi nhập "Ông nội", "10", "6", đánh dấu "Tháng nhuận" và "Cúng cả tháng thường và tháng nhuận (chỉ cho giỗ tháng nhuận)", bấm "Thêm ngày giỗ" rồi bấm "Tải file .ics"
- Then tôi thấy "(cả hai tháng)" trong danh sách, và file có `DTSTART;VALUE=DATE:20250704` với `UID:gio-10-6n-2025-d4.6e.67.20.6e.1ed9.69@amlich-ics` lẫn `DTSTART;VALUE=DATE:20250803` với `UID:gio-10-6L-2025-d4.6e.67.20.6e.1ed9.69@amlich-ics`

### TC-04-4 (US-04, R-11): "Cả hai tháng" không tác dụng khi không nhuận [edge]

- Given danh sách trống
- When tôi nhập "Mợ", "18", "8", đánh dấu "Cúng cả tháng thường và tháng nhuận (chỉ cho giỗ tháng nhuận)" nhưng không đánh dấu "Tháng nhuận" và bấm "Thêm ngày giỗ"
- Then tôi thấy "Mợ — 18/8", không thấy "(cả hai tháng)", và phần `#` giải mã ra mục không có khóa `both`

### TC-04-5 (US-04, R-11): Bảng quyết định "Tháng nhuận" × "cả hai tháng"

- Given danh sách trống và hôm nay là 01/01/2025
- When tôi thêm "Ông nội" 10/6 với từng tổ hợp ô trong bảng rồi bấm "Tải file .ics"
- Then nhãn, khóa trong phần `#` và số sự kiện năm âm 2025 đúng như bảng (4 tổ hợp, không tổ hợp nào bất khả)

| Tháng nhuận | Cả hai tháng | Nhãn trong danh sách | Khóa trong `#` | Sự kiện năm âm 2025 |
|---|---|---|---|---|
| tắt | tắt | không nhãn | `leap: false`, không `both` | 1, ngày tháng 6 thường |
| tắt | bật | không nhãn | `leap: false`, không `both` | 1, ngày tháng 6 thường |
| bật | tắt | "(tháng nhuận)" | `leap: true`, không `both` | 1: `20250704`, UID hậu tố `n` |
| bật | bật | "(tháng nhuận)" "(cả hai tháng)" | `leap: true`, `both: true` | 2: `20250704` (`n`) và `20250803` (`L`) |

### TC-04-6 (US-04, R-12): Ngày 30 gặp tháng thiếu, mặc định và "ngày hôm sau"

- Given hôm nay là 20/04/2027 (tháng 3 âm năm 2027 có 29 ngày)
- When tôi thêm "Bà Nội" 30/3 không đánh dấu gì; rồi thêm "Bà Ngoại" 30/3 có đánh dấu "Ngày 30 gặp tháng thiếu: cúng ngày hôm sau"
- Then mục "Bà Nội — 30/3" có "Lần tới: 05/05/2027"; mục "Bà Ngoại — 30/3" có "(ngày hôm sau)" và "Lần tới: 06/05/2027"; phần `#` giải mã ra `{"name": "Bà Ngoại", "day": 30, "month": 3, "leap": false, "next": true}`

### TC-04-7 (US-04, R-12): "Ngày hôm sau" qua năm dương [edge]

- Given hôm nay là 01/12/2032 và link có "Cụ Cố" 30/11 với `next: true`
- When tôi mở trang
- Then tôi thấy "Cụ Cố — 30/11", "(ngày hôm sau)" và "Lần tới: 01/01/2033"

### TC-04-8 (US-04, R-12): "Ngày hôm sau" bị bỏ qua khi ngày khác 30 [edge]

- Given danh sách trống
- When tôi nhập "Anh Cả", "29", "8", đánh dấu "Ngày 30 gặp tháng thiếu: cúng ngày hôm sau" và bấm "Thêm ngày giỗ"
- Then tôi thấy "Anh Cả — 29/8", không thấy "(ngày hôm sau)", và phần `#` giải mã ra mục không có khóa `next`

### TC-04-9 (US-04, R-12): Tháng Chạp thiếu, "ngày hôm sau" trùng mùng 1 Tết [edge]

- Given hôm nay là 01/01/2025 và danh sách có "Cụ" 30/12 (tháng Chạp năm âm 2024 có 29 ngày)
- When tôi bấm "Tải file .ics" khi chưa có cờ, rồi bật cờ "ngày hôm sau" và bấm lại
- Then file đầu có `DTSTART;VALUE=DATE:20250128`; file sau có `DTSTART;VALUE=DATE:20250129`; cả hai sự kiện có cùng `UID:gio-30-12-2024-43.1ee5@amlich-ics`

### TC-04-10 (US-04, R-12): Tháng đủ 30 ngày luôn giữ ngày 30 [edge]

- Given hôm nay là 01/01/2024 và danh sách có "Cụ" 30/12 (tháng Chạp năm âm 2023 có 30 ngày, giao thừa là 09/02/2024 theo R-13 (US-05))
- When tôi bấm "Tải file .ics" khi chưa có cờ, rồi bật cờ "ngày hôm sau" và bấm lại
- Then cả hai file có `DTSTART;VALUE=DATE:20240209` với `UID:gio-30-12-2023-43.1ee5@amlich-ics`, và không file nào có `20240210` cho "Giỗ Cụ"

### TC-04-11 (US-04, R-12): Bảng quyết định ngày 30 × "ngày hôm sau" × độ dài tháng

- Given các mục trong bảng, hôm nay là 20/04/2027 (tháng 3 âm năm 2027 thiếu) hoặc 01/01/2024 (tháng Chạp năm âm 2023 đủ)
- When tôi thêm mục và xem "Lần tới:" cùng phần `#`
- Then kết quả đúng như bảng (8 tổ hợp; 2 tổ hợp "ngày khác 30" không phụ thuộc độ dài tháng nên gộp thành 1 dòng mỗi cờ)

| Ngày âm | Ngày hôm sau | Tháng | Lần cúng | Khóa `next` | Nhãn |
|---|---|---|---|---|---|
| 30 | tắt | thiếu (3/2027) | 05/05/2027 (ngày 29) | không có | không |
| 30 | bật | thiếu (3/2027) | 06/05/2027 | `true` | "(ngày hôm sau)" |
| 30 | tắt | đủ (12/2023) | 09/02/2024 (ngày 30) | không có | không |
| 30 | bật | đủ (12/2023) | 09/02/2024 (ngày 30) | `true` | "(ngày hôm sau)" |
| 29 | tắt | bất kỳ | ngày 29 | không có | không |
| 29 | bật | bất kỳ | ngày 29 | không có | không |

### TC-04-12 (US-04, R-12): Nhãn tiếng Anh của "ngày hôm sau"

- Given trình duyệt dùng "en-AU" và link có "Bà Ngoại" 30/3 với `next: true`
- When tôi mở trang
- Then tôi thấy ô "Day 30 in a 29-day month: observe the next day" và mục có "(next day)"

### TC-04-13 (US-04, R-12): Thuộc tính lùi ngày cho giỗ ngày 30

- Given mọi tháng âm m từ 1 đến 12, `from` là `"2026-01-01"`, `years: 10`, và hai mục 30/m: một không cờ, một `next: true`
- When gọi `listEvents` cho từng mục
- Then với mỗi sự kiện, `solarToLunar(date)` là ngày 30 tháng m khi tháng đó đủ; khi tháng thiếu thì là ngày 29 tháng m (không cờ), hoặc là ngày 1 của tháng âm liền sau (có cờ); hai mục cùng năm âm luôn có cùng UID

### TC-05-1 (US-05, R-13): Năm âm có tháng Chạp đủ

- Given hôm nay là 01/01/2024
- When tôi bật "Các ngày Tết" và bấm "Tải file .ics"
- Then file có `20240202` "Ông Công ông Táo (23 tháng Chạp)", `20240209` "Giao thừa", `20240210` "Mùng 1 Tết", `20240211` "Mùng 2 Tết", `20240212` "Mùng 3 Tết"

### TC-05-2 (US-05, R-13): Năm âm có tháng Chạp thiếu [edge]

- Given hôm nay là 01/01/2026
- When tôi bật "Các ngày Tết" và bấm "Tải file .ics"
- Then giao thừa là `20260216` (29 tháng Chạp), ông Táo là `20260210`, và `20260217` là "Mùng 1 Tết" với `UID:tet-2026-mung-1@amlich-ics`

### TC-05-3 (US-05, R-14): Tết sắp tới có trong file

- Given hôm nay là 17/12/2026, giao diện tiếng Việt, danh sách giỗ trống
- When tôi bật "Các ngày Tết" và bấm "Tải file .ics"
- Then nút "Tải file .ics" được bật, và file có `DTSTART;VALUE=DATE:20270205` với `SUMMARY:Giao thừa` và `DTSTART;VALUE=DATE:20270206` với `SUMMARY:Mùng 1 Tết`

### TC-05-4 (US-05, R-14): Ngày Tết đã qua bị bỏ, tiêu đề tiếng Anh [edge]

- Given hôm nay là 07/02/2027, giao diện tiếng Anh
- When tôi bật "Tết days" và bấm "Download .ics file"
- Then file không có `DTSTART;VALUE=DATE:20270206` và có `DTSTART;VALUE=DATE:20270207` với `SUMMARY:Lunar New Year (Tết)\, day 2`

### TC-05-5 (US-05, R-14): Ngày Tết đúng hôm nay được giữ [edge]

- Given "Các ngày Tết" đang bật
- When tôi bấm "Tải file .ics" ngày 05/02/2027, rồi ngày 06/02/2027
- Then file thứ nhất có `DTSTART;VALUE=DATE:20270205` với `SUMMARY:Giao thừa` và không có `20270130`; file thứ hai có `DTSTART;VALUE=DATE:20270206` với `SUMMARY:Mùng 1 Tết` là `VEVENT` đầu tiên và không có `20270205`

### TC-05-6 (US-05, R-13): Ô "Các ngày Tết" ghi vào link

- Given danh sách có "Ông Nội" 15/7 và ô "Các ngày Tết" tắt
- When tôi bật ô "Các ngày Tết", mở URL trên thanh địa chỉ ở tab mới, rồi tắt ô đó
- Then sau khi bật, phần `#` giải mã ra `"presets": ["tet"]`; ở tab mới ô "Các ngày Tết" đã bật và tôi thấy "Ông Nội — 15/7"; sau khi tắt, phần `#` giải mã ra `"presets": []`

### TC-05-7 (US-05, R-13): Đúng 5 sự kiện mỗi năm âm trong 10 năm

- Given hôm nay là 10/12/2026, N = 10, danh sách giỗ trống
- When tôi bật "Các ngày Tết" và bấm "Tải file .ics"
- Then file có đúng 50 dòng "BEGIN:VEVENT" (5 × năm âm 2027-2036)

### TC-05-8 (US-05, R-13): Thuộc tính của bộ Tết

- Given mọi năm âm y từ 2020 đến 2040
- When gọi `tetEvents(y)`
- Then có đúng 5 sự kiện; mùng 1, 2, 3 lần lượt là giao thừa cộng 1, 2, 3 ngày; ông Táo là giao thừa trừ 6 ngày khi giao thừa là ngày 29, trừ 7 ngày khi là ngày 30; `solarToLunar` của mùng 1 là 1/1 năm y; UID có dạng `tet-{y}-{ong-tao|giao-thua|mung-1|mung-2|mung-3}`

### TC-05-9 (US-05, R-6): Xóa mục giỗ cuối khi bộ Tết đang bật [edge]

- Nguồn rule: R-6 (US-02)
- Given link có "Chú Ba" 5/11 và `presets` là `["tet"]`, ô "Các ngày Tết" đã bật
- When tôi bấm "Xóa"
- Then tôi thấy "Chưa có ngày giỗ nào.", nút "Tải file .ics" vẫn bật, ô "Các ngày Tết" vẫn bật, và phần `#` giải mã ra `{"gio": [], "presets": ["tet"]}`

### TC-06-1 (US-06, R-15): Rằm tháng Giêng

- Given hôm nay là 01/01/2024
- When tôi bật "Rằm và mùng 1" và bấm "Tải file .ics"
- Then file có `DTSTART;VALUE=DATE:20240224` với `SUMMARY:Rằm tháng 1` và `UID:ram-2024-1-15@amlich-ics`

### TC-06-2 (US-06, R-15): Tháng nhuận cũng có mùng 1 và rằm [edge]

- Given hôm nay là 01/01/2023
- When tôi bật "Rằm và mùng 1" và bấm "Tải file .ics", rồi đổi sang tiếng Anh và bấm "Download .ics file"
- Then file đầu có `DTSTART;VALUE=DATE:20230322` với `SUMMARY:Mùng 1 tháng 2 nhuận` và `UID:ram-2023-2n-1@amlich-ics`; file sau có cùng ngày với `SUMMARY:New moon (1st of lunar month 2 (leap))` và cùng UID

### TC-06-3 (US-06, R-16): Vu Lan đổi tiêu đề, không đổi UID

- Given hôm nay là 01/01/2025 và "Rằm và mùng 1" đang bật
- When tôi bật "Vu Lan (rằm tháng 7)" và bấm "Tải file .ics"; rồi tắt nó và bấm lại
- Then file đầu có `DTSTART;VALUE=DATE:20250906` với `SUMMARY:Vu Lan (rằm tháng 7)` và `UID:ram-2025-7-15@amlich-ics`; file sau cùng ngày có `SUMMARY:Rằm tháng 7` và cùng UID

### TC-06-4 (US-06, R-16): Tắt "Rằm và mùng 1" thì tắt Trung Thu [edge]

- Given hôm nay là 01/01/2026, bật "Rằm và mùng 1" và chỉ bật "Trung Thu (rằm tháng 8)"
- When tôi bấm "Tải file .ics"; rồi tắt "Rằm và mùng 1" và bấm lại
- Then file đầu có `DTSTART;VALUE=DATE:20260925` với `SUMMARY:Trung Thu (rằm tháng 8)` và `DTSTART;VALUE=DATE:20260827` với `SUMMARY:Rằm tháng 7`; sau khi tắt, ô "Trung Thu (rằm tháng 8)" có thuộc tính `disabled` và bị bỏ đánh dấu, tôi thấy "Bật "Rằm và mùng 1" để chọn.", và file sau không có `20260925`

### TC-06-5 (US-06, R-16): Bảng quyết định Rằm × Vu Lan × Trung Thu

- Given hôm nay là 01/01/2026
- When tôi đặt các ô theo từng dòng của bảng và bấm "Tải file .ics"
- Then tiêu đề của `20260827` (rằm tháng 7) và `20260925` (rằm tháng 8) cùng phần `presets` đúng như bảng; 8 tổ hợp, trong đó 3 tổ hợp bất khả trên giao diện (Rằm tắt mà Vu Lan hoặc Trung Thu bật). Ba tổ hợp này được kiểm qua link ở TC-08-6, với ba link có `presets` là `["vulan"]`, `["trungthu"]` và `["vulan", "trungthu"]`, không có `"ram"`. Ở T-16, khi mở ba link đó: ô "Rằm và mùng 1" tắt; hai ô Vu Lan, Trung Thu có `disabled` và không được đánh dấu; file không có `20260827` và không có `20260925`

| Rằm và mùng 1 | Vu Lan | Trung Thu | `20260827` | `20260925` | `presets` |
|---|---|---|---|---|---|
| tắt | tắt | tắt | không có | không có | `[]` |
| bật | tắt | tắt | Rằm tháng 7 | Rằm tháng 8 | `["ram"]` |
| bật | bật | tắt | Vu Lan (rằm tháng 7) | Rằm tháng 8 | `["ram", "vulan"]` |
| bật | tắt | bật | Rằm tháng 7 | Trung Thu (rằm tháng 8) | `["ram", "trungthu"]` |
| bật | bật | bật | Vu Lan (rằm tháng 7) | Trung Thu (rằm tháng 8) | `["ram", "vulan", "trungthu"]` |
| tắt | bật | tắt | bất khả: ô Vu Lan `disabled` | | |
| tắt | tắt | bật | bất khả: ô Trung Thu `disabled` | | |
| tắt | bật | bật | bất khả | | |

### TC-06-6 (US-06, R-15): Thuộc tính của bộ rằm

- Given `from` là `"2023-01-01"`, `years: 10`, `presets` là `["ram"]`
- When gọi `listEvents`
- Then mọi tháng âm có ngày mùng 1 trong khoảng (kể cả tháng nhuận) có đúng 1 sự kiện mùng 1, tương tự cho ngày 15; `solarToLunar(date).day` luôn là 1 hoặc 15; mỗi năm âm trọn vẹn trong khoảng có 24 sự kiện (năm 12 tháng) hoặc 26 sự kiện (năm 13 tháng)

### TC-06-7 (US-06, R-29): Tết và rằm cùng ngày [edge]

- Nguồn rule: R-29 (US-07)
- Given hôm nay là 10/12/2026, bật "Các ngày Tết" và "Rằm và mùng 1"
- When tôi bấm "Tải file .ics"
- Then ở ngày `20270206`, `SUMMARY:Mùng 1 Tết` (`UID:tet-2027-mung-1@amlich-ics`) đứng trước `SUMMARY:Mùng 1 tháng 1` (`UID:ram-2027-1-1@amlich-ics`)

### TC-06-8 (US-06, R-18): Nút tải với ô "Rằm và mùng 1"

- Nguồn rule: R-18 (US-07)
- Given số ngày giỗ, ô "Các ngày Tết" và ô "Rằm và mùng 1" theo từng dòng của bảng
- When trang vẽ lại sau mỗi thay đổi
- Then trạng thái nút đúng như bảng (4 tổ hợp có Rằm bật; 4 tổ hợp Rằm tắt nằm ở TC-07-7)

| Số giỗ | Tết | Rằm | Nút |
|---|---|---|---|
| 0 | tắt | bật | bật, gợi ý cách bật ẩn |
| 0 | bật | bật | bật |
| 1 | tắt | bật | bật |
| 1 | bật | bật | bật |

### TC-07-1 (US-07, R-17): Trình duyệt tiếng Việt

- Given trình duyệt dùng "vi-VN" và chưa lưu lựa chọn
- When tôi mở trang
- Then tôi thấy "Thêm ngày giỗ" và nút "English"

### TC-07-2 (US-07, R-17): Đổi sang tiếng Việt và nhớ cho lần sau [edge]

- Given trình duyệt dùng "en-AU", link có "Ông Nội" 15/7
- When tôi mở trang, bấm "Tiếng Việt", rồi mở lại trang
- Then lần đầu tôi thấy "Add giỗ"; sau khi bấm, tôi thấy "Thêm ngày giỗ" ngay, trang không tải lại, phần `#` không đổi và vẫn thấy "Ông Nội — 15/7"; `localStorage["amlich-ics.lang"]` là `"vi"`; lần mở lại tôi thấy "Thêm ngày giỗ"

### TC-07-3 (US-07, R-17): `localStorage` bị chặn [edge]

- Given trình duyệt dùng "fr-FR", mọi truy cập `localStorage` ném `SecurityError`, và link có "Ông Nội" 15/7
- When tôi bấm "Tiếng Việt", rồi mở lại trang
- Then sau khi bấm tôi thấy "Thêm ngày giỗ" và "Ông Nội — 15/7", không thấy "Error"; lần mở lại tôi thấy "Add giỗ"

### TC-07-4 (US-07, R-17): Bảng quyết định ngôn ngữ

- Given giá trị đã lưu và ngôn ngữ trình duyệt theo từng dòng
- When gọi `pickLang(stored, browserLang)` và mở trang
- Then ngôn ngữ đúng như bảng

| Đã lưu | Trình duyệt | Ngôn ngữ |
|---|---|---|
| `"vi"` | "en-AU" | vi |
| `"en"` | "vi-VN" | en |
| không có | "vi-VN" | vi |
| không có | "vi" | vi |
| không có | "en-AU" | en |
| không có | "fr-FR" | en |
| `"xx"` (giá trị lạ) | "vi-VN" | vi |
| bị chặn (`SecurityError`) | "vi-VN" | vi |

### TC-07-5 (US-07, R-18): Nút tải tắt khi trống [edge]

- Given danh sách trống và không bật bộ nào
- When tôi mở trang
- Then nút "Tải file .ics" có thuộc tính `disabled`, tôi thấy "Chưa có ngày giỗ nào." và gợi ý "Thêm một ngày giỗ hoặc bật "Các ngày Tết" để tải file." gắn bằng `aria-describedby`

### TC-07-6 (US-07, R-18): Chỉ bật bộ Tết cũng tải được [edge]

- Given danh sách giỗ trống
- When tôi chỉ bật "Các ngày Tết"
- Then nút "Tải file .ics" được bật, gợi ý cách bật biến mất, và tôi vẫn thấy "Chưa có ngày giỗ nào."

### TC-07-7 (US-07, R-18): Bảng quyết định nút "Tải file .ics"

- Given số ngày giỗ và ô "Các ngày Tết" theo từng dòng. Các tổ hợp có ô "Rằm và mùng 1" nằm ở TC-06-8 (T-15).
- When trang vẽ lại sau mỗi thay đổi
- Then trạng thái nút và gợi ý đúng như bảng (4 tổ hợp, không tổ hợp nào bất khả)

| Số giỗ | Tết | Nút | Gợi ý "Thêm một ngày giỗ hoặc bật "Các ngày Tết" để tải file." |
|---|---|---|---|
| 0 | tắt | tắt | hiện |
| 0 | bật | bật | ẩn |
| 1 | tắt | bật | ẩn |
| 1 | bật | bật | ẩn |

### TC-07-8 (US-07, R-18): Chuyển trạng thái của danh sách

- Given ba trạng thái: A "rỗng, nút tắt" (0 giỗ, 0 bộ), B "rỗng, nút bật" (0 giỗ, ít nhất 1 bộ), C "có giỗ"
- When tôi làm từng bước chuyển trong bảng
- Then trang tới đúng trạng thái đích; hai bước không hợp lệ không đổi trạng thái

| Từ | Hành động | Tới |
|---|---|---|
| A | thêm "Ông Nội" 15/7 hợp lệ | C |
| A | bật "Các ngày Tết" | B |
| B | tắt "Các ngày Tết" | A |
| B | thêm "Ông Nội" 15/7 | C |
| C | xóa mục cuối, không bộ nào bật | A |
| C | xóa mục cuối, "Các ngày Tết" bật | B |
| C | thêm mục thứ hai, hoặc xóa khi còn 2 mục | C |
| bất kỳ | mở link `#v2.eyJ9` | A |
| bất kỳ | mở từng link trong 4 bản cắt của TC-08-8 | A, hiện "Chưa có ngày giỗ nào.", không thấy "Error" |
| A | bấm "Tải file .ics" đang tắt (không hợp lệ) | A, không có file nào được tạo |
| A | bấm "Thêm ngày giỗ" với tên trống (không hợp lệ) | A, hiện "Nhập tên người đã khuất." |

### TC-07-9 (US-07, R-19): Một file cho mọi giỗ và bộ Tết

- Given hôm nay là 10/12/2026, N = 10, danh sách có "Ông Nội" 15/7 và "Bà Nội" 30/3, bật "Các ngày Tết"
- When tôi bấm "Tải file .ics"
- Then tôi nhận đúng 1 file `amlich.ics`, kiểu `text/calendar;charset=utf-8`, có 70 dòng "BEGIN:VEVENT" (20 sự kiện "Giỗ …" và 50 sự kiện Tết); dòng đầu là `BEGIN:VCALENDAR`, ba dòng sau là `VERSION:2.0`, `PRODID:-//amlich-ics//Am lich ICS//VI`, `CALSCALE:GREGORIAN`, dòng cuối là `END:VCALENDAR`; mọi dòng kết thúc bằng CRLF; không có `METHOD` và `X-WR-CALNAME`

### TC-07-10 (US-07, R-19): UID trùng bị gộp, tiêu đề giỗ không dịch [edge]

- Given giao diện tiếng Anh, hôm nay là 10/12/2026, danh sách có "Ông Nội" 15/7 hai lần
- When tôi bấm "Download .ics file"
- Then danh sách hiện 2 dòng "Ông Nội — 15/7", còn file có `SUMMARY:Giỗ Ông Nội` và đúng 10 dòng "BEGIN:VEVENT"

### TC-07-11 (US-07, R-19): Tạo file lỗi [edge]

- Given test thay `buildIcs` bằng hàm ném `Error`, danh sách có "Ông Nội" 15/7
- When tôi bấm "Tải file .ics" ở giao diện tiếng Việt, rồi ở giao diện tiếng Anh
- Then vùng `role="alert"` hiện "Không tạo được file .ics. Tải lại trang rồi bấm "Tải file .ics" lần nữa.", rồi "Could not create the .ics file. Reload the page and click "Download .ics file" again."; không có `URL.createObjectURL` nào được gọi và không có file nào được tải; danh sách và phần `#` giữ nguyên

### TC-07-12 (US-07, R-20): Không có yêu cầu mạng sau khi trang tải

- Given trang đã tải xong và tab Network của DevTools đang ghi
- When tôi nhập "Trần Thị Lựu", "9", "9", bấm "Thêm ngày giỗ", bật "Các ngày Tết", bấm "Xóa", thêm lại rồi bấm "Tải file .ics"
- Then số yêu cầu mạng mới là 0

### TC-07-13 (US-07, R-20): Bộ đếm GoatCounter không nhận phần # [edge]

- Given `index.html` có bộ đếm GoatCounter, tôi đã thêm "Trần Thị Lựu" 9/9 và sao chép URL trên thanh địa chỉ (phần sau "#v1." gọi là P)
- When tôi mở URL đó ở tab mới, ghi tab Network, rồi bật "Các ngày Tết"
- Then tôi thấy "Trần Thị Lựu — 9/9"; có đúng 1 yêu cầu tới máy GoatCounter (lúc tải trang, không thêm khi phần `#` đổi); không yêu cầu nào chứa "v1.", P, "Trần", "Lựu", "Tr%E1%BA%A7n" hay "L%E1%BB%B1u" trong URL, tiêu đề Referer hoặc nội dung gửi đi; khi GoatCounter bị chặn, trang vẫn chạy và không hiện lỗi

### TC-07-14 (US-07, R-29): Sự kiện xếp theo ngày

- Given hôm nay là 10/12/2026, danh sách có "Ông Nội" 15/7, bật "Các ngày Tết"
- When tôi bấm "Tải file .ics"
- Then `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270130` và `SUMMARY:Ông Công ông Táo (23 tháng Chạp)`, đứng trước `DTSTART;VALUE=DATE:20270816`; các `DTSTART` không bao giờ giảm

### TC-07-15 (US-07, R-29): Cùng ngày thì giỗ trước Tết [edge]

- Given hôm nay là 01/02/2027, danh sách có "Thầy" 3/1, bật "Các ngày Tết"
- When tôi bấm "Tải file .ics"
- Then ở ngày `20270208` có `SUMMARY:Giỗ Thầy` rồi mới tới `SUMMARY:Mùng 3 Tết`

### TC-07-16 (US-07, R-20): Mất mạng sau khi trang đã tải [edge]

- Given trang đã tải và DevTools đặt "Offline"
- When tôi nhập "Ông Nội", "15", "7", bấm "Thêm ngày giỗ", bấm "English" rồi bấm "Download .ics file"
- Then tôi thấy "Ông Nội — 15/7" và "Add giỗ", trình duyệt lưu `amlich.ics`, và không có lỗi mạng nào hiện ra

### TC-07-17 (US-07, R-19): Hiệu năng 20 giỗ + Tết + rằm [edge]

- Given 20 ngày giỗ khác nhau, `presets` là `["tet", "ram"]`, `years: 10`, Chrome máy tính. Ca gọi thẳng `listEvents` ở mô-đun, và `ramEvents` đã có trong nền (MOD-3 không có khoảng cách với mã hiện tại), nên không cần ô "Rằm và mùng 1" của T-15.
- When đo `performance.now()` quanh `listEvents` + `buildIcs` 5 lần
- Then trung vị dưới 1000 ms và kết quả là một chuỗi IcsExport duy nhất

### TC-07-18 (US-07, R-29): Tết và rằm cùng ngày [edge] (retired)

- Given ca này đã bỏ (retired) vì cần ô "Rằm và mùng 1" của T-15 (US-06)
- When tôi tìm ca kiểm tra "Tết và rằm cùng ngày"
- Then ca đó là TC-06-7, thuộc T-15; TC-07-18 không còn được chạy

### TC-07-19 (US-07, R-19): Trình duyệt chặn tải xuống [edge]

- Given hôm nay là 10/12/2026 và danh sách có "Ông Nội" 15/7. Test thay `a.click()` của phần tử tải bằng hàm không làm gì, giống khi trình duyệt chặn tải.
- When tôi bấm "Tải file .ics", rồi khôi phục `a.click()` và bấm lại
- Then lần đầu: trang không hiện thông báo lỗi nào (trang không phát hiện được việc bị chặn), vẫn thấy "Ông Nội — 15/7", phần `#` không đổi và nút "Tải file .ics" vẫn bật. Lần hai: `URL.createObjectURL` được gọi lần thứ hai và file `amlich.ics` có 10 dòng "BEGIN:VEVENT".

### TC-07-20 (US-07, R-20): Thẻ CSP chặn yêu cầu ra ngoài

- Given `index.html` sau T-13, chưa có bộ đếm GoatCounter
- When test đọc phần head của `index.html`, rồi tôi mở trang trên Chrome, thêm "Ông Nội" 15/7 và bấm "Tải file .ics"
- Then có đúng 1 thẻ meta `http-equiv="Content-Security-Policy"` với `content` đúng bằng `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`; trình duyệt lưu `amlich.ics`, và console có 0 lỗi vi phạm CSP. Khi làm T-14, giá trị mong đợi chỉ được thêm đúng miền đếm của GoatCounter vào `connect-src` và `img-src`; `script-src` vẫn là `'self'` vì file đếm được tự host.

### TC-07-21 (US-07, R-19): Danh sách làm phần # vượt 2MB vẫn tải được file [edge]

- Nguồn rule: R-4 (US-02) và R-21 (US-08), không giới hạn và không cảnh báo
- Given hôm nay là 10/12/2026, trang chạy trong DOM giả và mở link có 4.500 mục giống nhau, mỗi mục có tên là 100 chữ "ễ", ngày 4/9, không bộ nào bật. Phần `#` dài khoảng 2.058.000 ký tự, dưới trần 2MB (2.097.152 ký tự).
- When tôi nhập 20.000 lần chữ "ễ" vào "Tên người đã khuất", "5" vào "Ngày âm lịch (1-30)", "11" vào "Tháng âm lịch (1-12)", bấm "Thêm ngày giỗ" rồi bấm "Tải file .ics"
- Then chuỗi `encodeList` của danh sách mới dài hơn 2.097.152 ký tự (khoảng 2.138.000); danh sách hiện đủ 4.501 mục, mục cuối có "— 5/11"; vùng `role="alert"` rỗng và trang không có cảnh báo nào về độ dài link; tôi nhận 1 file `amlich.ics` có đúng 20 dòng "BEGIN:VEVENT" (10 của mục 4/9 vì UID trùng được gộp, 10 của mục 5/11). Ca này không đòi Chrome mở lại được link đó (Edge cases của 02-prd.md).

### TC-07-22 (US-07, R-20): Mất mạng trước khi mở trang lần đầu [edge]

- Given Playwright Chromium tạo một browser context mới (chưa từng mở trang, bộ nhớ đệm trống) và đặt `context.setOffline(true)`
- When tôi mở `https://dioletone.github.io/amlich-ics/`; rồi đặt `context.setOffline(false)` và mở lại
- Then lần đầu `page.goto` ném lỗi mạng của chính trình duyệt, chứa `net::ERR_INTERNET_DISCONNECTED`, và không có phần nào của trang hiện ra (không thấy "Âm lịch ICS"); lần hai phản hồi có mã HTTP 200, và `navigator.serviceWorker.getRegistrations()` trả mảng rỗng (sản phẩm không có service worker, không có chế độ ngoại tuyến)

### TC-08-1 (US-08, R-21): Người nhận thấy đúng danh sách

- Given chị Thảo có "Ông Nội" 15/7 và "Bác Hai" 10/3 nhuận cúng cả hai tháng, bật "Các ngày Tết"; phần `#` là `v1.` + base64url của `{"gio": [{"name": "Ông Nội", "day": 15, "month": 7, "leap": false}, {"name": "Bác Hai", "day": 10, "month": 3, "leap": true, "both": true}], "presets": ["tet"]}`
- When anh Minh mở URL đó trên máy đặt múi giờ Australia/Melbourne (ca này chỉ kiểm danh sách; các ngày tính theo UTC+7 trên máy ở Melbourne được kiểm ở TC-03-12, thuộc T-7)
- Then anh thấy "Ông Nội — 15/7" rồi "Bác Hai — 10/3", "(cả hai tháng)", và `decodeList` trả `presets` là `["tet"]`

### TC-08-2 (US-08, R-21): Link sau khi xóa mục cuối [edge]

- Given danh sách chỉ có "Chú Ba" 5/11 và không bật bộ nào
- When tôi bấm "Xóa" rồi mở URL trên thanh địa chỉ ở tab mới
- Then danh sách ở tab mới không có mục nào (không còn "Chú Ba — 5/11") và phần `#` giải mã ra `{"gio": [], "presets": []}`. Câu rỗng "Chưa có ngày giỗ nào." được kiểm ở TC-02-14 (T-5).

### TC-08-3 (US-08, R-21): Ghi và đọc khóa `next` [edge]

- Given danh sách `{"gio": [{"name": "Bà Ngoại", "day": 30, "month": 3, "leap": false, "next": true}], "presets": []}`
- When gọi `encodeList` rồi `decodeList` với kết quả
- Then JSON trong chuỗi `v1.` là đúng `{"gio": [{"name": "Bà Ngoại", "day": 30, "month": 3, "leap": false, "next": true}], "presets": []}`, và `decodeList` trả lại đúng danh sách ban đầu

### TC-08-4 (US-08, R-21): Bảng quyết định khi ghi `both` và `next`

- Given các mục theo từng dòng
- When gọi `encodeList`
- Then JSON của mục có đúng các khóa như bảng; không bao giờ có `"both": false` hay `"next": false`

| `leap` | `both` vào | `day` | `next` vào | Khóa được ghi |
|---|---|---|---|---|
| true | true | 10 | không | `name, day, month, leap, both` |
| true | false | 10 | không | `name, day, month, leap` |
| false | true | 10 | không | `name, day, month, leap` |
| false | không | 30 | true | `name, day, month, leap, next` |
| false | không | 30 | false | `name, day, month, leap` |
| false | không | 29 | true | `name, day, month, leap` |
| true | true | 30 | true | `name, day, month, leap, both, next` |

### TC-08-5 (US-08, R-22): Link phiên bản lạ [edge]

- Given URL kết thúc bằng `#v2.eyJ9`
- When tôi mở trang
- Then danh sách không có mục nào, `decodeList("v2.eyJ9")` trả `{"gio": [], "presets": []}`, và tôi không thấy "Error". Câu rỗng và nút tắt của trạng thái này được kiểm ở TC-07-8 (T-12).

### TC-08-6 (US-08, R-22): Mục ngoài phạm vi và mã bộ lạ [edge]

- Given link A chứa "Ông Nội" 15/7 và "Cụ Tám" ngày 31 tháng 1, `presets` là `["tet", "abc"]`. Ba link B, C, D có cùng `gio` là `[{"name":"Ông Nội","day":15,"month":7,"leap":false}]`, với `presets` lần lượt là `["vulan"]`, `["trungthu"]` và `["vulan", "trungthu"]` (không có `"ram"`).
- When tôi mở trang với từng link
- Then link A: tôi thấy "Ông Nội — 15/7", không thấy "Cụ Tám", và `sanitizeList(decodeList(s))` trả `presets` là `["tet"]`. Link B, C, D: cả ba lần `sanitizeList(decodeList(s))` trả `presets` là `[]`, tôi vẫn thấy "Ông Nội — 15/7" và không thấy "Error".

### TC-08-7 (US-08, R-22): Kiểu sai và mã trùng [edge]

- Given hôm nay là 10/12/2026 và link có ba mục `{"name":"   ","day":5,"month":5,"leap":false}`, `{"name":"Dượng","day":"15","month":7,"leap":false}`, `{"name":"Chú Út","day":8,"month":4,"leap":false}`, `presets` là `["vulan", "tet", "tet"]`
- When tôi mở trang và gọi `listEvents` với danh sách đã đọc và lọc (`sanitizeList(decodeList(s))`)
- Then tôi thấy "Chú Út — 8/4", không thấy "Dượng"; `sanitizeList(decodeList(s))` trả `presets` là `["tet"]`; kết quả có đúng 1 sự kiện ngày `2027-02-06` với tiêu đề "Mùng 1 Tết" và không có "Vu Lan (rằm tháng 7)"

### TC-08-8 (US-08, R-22): Link bị cắt giữa chừng [edge]

- Given chuỗi `v1.…` hợp lệ của TC-08-1, và các bản cắt của nó còn 1, 2, 3 ký tự sau `v1.` cùng bản bỏ ký tự cuối
- When tôi mở trang với từng bản cắt
- Then với cả 4 bản cắt (1, 2, 3 ký tự sau `v1.` và bản bỏ ký tự cuối), `decodeList` không ném lỗi và trả đúng `{"gio": [], "presets": []}` (không cứu một phần danh sách); danh sách trên trang không có mục nào và không thấy "Error". Câu rỗng của trạng thái này (bảng US-08 của 02-prd.md) được kiểm ở TC-07-8 (T-12).

### TC-08-9 (US-08, R-22): Cờ sai điều kiện bị coi là tắt [edge]

- Given link có `{"name":"Bác Hai","day":10,"month":3,"leap":"yes"}`, `{"name":"Mợ","day":18,"month":8,"leap":false,"both":true}`, `{"name":"Anh Cả","day":15,"month":8,"leap":false,"next":true}`
- When tôi mở trang
- Then tôi thấy đủ ba mục "Bác Hai — 10/3", "Mợ — 18/8", "Anh Cả — 15/8" theo thứ tự đó; không mục nào có "(tháng nhuận)", "(cả hai tháng)" hay "(ngày hôm sau)"

### TC-08-10 (US-08, R-23): Link cũ không có `both` [edge]

- Given link có mục `{"name":"Bác Hai","day":10,"month":3,"leap":true}`
- When tôi mở trang, rồi thêm "Chú Ba" 5/11
- Then tôi thấy "Bác Hai — 10/3", "(tháng nhuận)" và không thấy "(cả hai tháng)". Sau khi thêm, phần `#` mới vẫn không có khóa `both` cho mục "Bác Hai".

### TC-08-11 (US-08, R-23): Lời nhắc và ngôn ngữ không nằm trong link [edge]

- Given chị Thảo chọn "Trước 7 ngày" ở "Nhắc trước mỗi sự kiện" và giao diện tiếng Anh, rồi gửi link
- When anh Minh mở link trên trình duyệt "vi-VN"
- Then ô "Nhắc trước mỗi sự kiện" của anh không hiện "Trước 7 ngày", giao diện là tiếng Việt, và phần `#` giải mã ra JSON chỉ có hai khóa `gio` và `presets`

### TC-08-12 (US-08, R-21): Dán link khác vào cùng tab [edge]

- Given trang đang mở với "Ông Nội" 15/7
- When tôi dán vào thanh địa chỉ URL của cùng trang có phần `#` chứa "Bà Nội" 30/3 và bấm Enter
- Then trang không tải lại, tôi thấy "Bà Nội — 30/3" và không thấy "Ông Nội — 15/7"; bấm Quay lại của trình duyệt thì thấy lại "Ông Nội — 15/7"

### TC-08-13 (US-08, R-21): Thuộc tính khứ hồi và không ném lỗi

- Given 500 danh sách hợp lệ ngẫu nhiên (seed cố định): 0-20 mục, tên gồm chữ có dấu, "𡨸", `,`, `;`, `\`, `"` và khoảng trắng ở giữa; ngày 1-30, tháng 1-12, `both`/`next` chỉ khi đúng điều kiện; `presets` là tập con của `tet`, `ram`, `vulan`, `trungthu` theo quy tắc ghi; cùng 500 chuỗi ngẫu nhiên bất kỳ (kể cả `""`, `"v1."`, `"v1.@@"`)
- When gọi `decodeList(encodeList(x))` với mỗi danh sách, và `decodeList(s)` với mỗi chuỗi
- Then mọi kết quả khứ hồi bằng đúng x; mọi chuỗi `encodeList` khớp `^v1\.[A-Za-z0-9_-]*$`; `decodeList` không bao giờ ném lỗi và luôn trả object có hai mảng `gio`, `presets`

### TC-08-14 (US-08, R-21): Hai tab, hai link [edge]

- Given tab 1 mở link có "Ông Nội" 15/7, tab 2 mở link có "Bà Nội" 30/3
- When tôi thêm "Chú Ba" 5/11 ở tab 1
- Then tab 2 vẫn chỉ có "Bà Nội — 30/3" sau khi tải lại; tab 1 có "Ông Nội — 15/7" và "Chú Ba — 5/11"

### TC-08-15 (US-08, R-21): Danh sách dài không bị chặn, không cảnh báo [edge]

- Given 100 ngày giỗ, mỗi tên là 100 chữ "ễ"
- When tôi mở link chứa danh sách đó
- Then tôi thấy đủ 100 mục, phần `#` dài dưới 50.000 ký tự, không có cảnh báo nào về độ dài link, và `decodeList` trả đúng 100 mục theo thứ tự

### TC-09-1 (US-09, R-24): Mặc định nhắc trước 1 ngày

- Given danh sách có "Ông Nội" 15/7, N = 10, và tôi vừa mở trang
- When tôi giữ "Nhắc trước mỗi sự kiện" ở mặc định và bấm "Tải file .ics"
- Then ô chọn hiện "Trước 1 ngày"; file có 10 dòng "BEGIN:VALARM", mỗi khối có `ACTION:DISPLAY`, `TRIGGER:-P1D` và `DESCRIPTION:Giỗ Ông Nội`

### TC-09-2 (US-09, R-24): "Không nhắc" và "Trước 3 ngày" [edge]

- Given bật "Các ngày Tết"
- When tôi chọn "Không nhắc" và bấm "Tải file .ics"; rồi chọn "Trước 3 ngày" và bấm lại
- Then file đầu có 0 dòng "BEGIN:VALARM"; file sau có mọi khối với `TRIGGER:-P3D`; ở giao diện tiếng Anh bốn lựa chọn là "1 day before", "3 days before", "7 days before", "None"

### TC-09-3 (US-09, R-24): Giá trị biên của `daysBefore` [edge]

- Given một `CalendarEvent` ngày `2027-08-16` tiêu đề "Giỗ Ông Nội"
- When gọi `buildIcs` với `alarm` lần lượt là `{daysBefore: 0}`, `{daysBefore: 1}`, `{daysBefore: 2}`, `{daysBefore: 29}`, `{daysBefore: 30}`, `{daysBefore: 31}`, `null`
- Then kết quả lần lượt là: ném `RangeError`; có `TRIGGER:-P1D`; có `TRIGGER:-P2D`; có `TRIGGER:-P29D`; có `TRIGGER:-P30D`; ném `RangeError`; 0 dòng `BEGIN:VALARM`

### TC-09-4 (US-09, R-25): Lời nhắc cho sự kiện Tết

- Given hôm nay là 17/12/2026, bật "Các ngày Tết" và chọn "Trước 7 ngày"
- When tôi bấm "Tải file .ics"
- Then sự kiện `SUMMARY:Mùng 1 Tết` (`DTSTART;VALUE=DATE:20270206`) có `TRIGGER:-P7D`

### TC-09-5 (US-09, R-25): Mỗi sự kiện đúng một lời nhắc [edge]

- Given 2 ngày giỗ ("Ông Nội" 15/7, "Bà Nội" 30/3), bật "Các ngày Tết", giữ "Trước 1 ngày"
- When tôi bấm "Tải file .ics"
- Then số dòng "BEGIN:VALARM" bằng số dòng "BEGIN:VEVENT", và không `VEVENT` nào có hai khối `VALARM`

### TC-10-1 (US-10, R-26): Lịch Tết dựng sẵn

- Given `feeds/tet.ics` được tạo ngày 01/01/2027
- When tôi mở `feeds/tet.ics`
- Then `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270130` và `SUMMARY:Ông Công ông Táo (23 tháng Chạp)`, và file có `DTSTART;VALUE=DATE:20270206` với `UID:tet-2027-mung-1@amlich-ics`

### TC-10-2 (US-10, R-26): Lịch rằm không có dữ liệu người dùng [edge]

- Given hai file được tạo ngày 01/01/2027
- When tôi mở `feeds/ram.ics` và tìm trong cả hai file
- Then `VEVENT` đầu tiên của `feeds/ram.ics` có `DTSTART;VALUE=DATE:20270108` và `SUMMARY:Mùng 1 tháng 12`; tìm "Giỗ", "BEGIN:VALARM", "Vu Lan" và "Trung Thu" trong cả hai file đều ra 0 kết quả

### TC-10-3 (US-10, R-26): Tạo đúng ngày giao thừa [edge]

- Given lịch dựng sẵn được tạo ngày 05/02/2027
- When tôi mở `https://dioletone.github.io/amlich-ics/feeds/tet.ics`
- Then `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270205` và `SUMMARY:Giao thừa`, và file không có `20270130`

### TC-10-4 (US-11, R-27): Lần chạy theo lịch hẹn hằng năm

- Given `.github/workflows/pages.yml` có `schedule` với `cron: "0 0 1 1 *"` và lần chạy ngày 01/01/2028 thành công
- When tôi mở `feeds/tet.ics`
- Then không có `DTSTART` nào nhỏ hơn `20280101` và `DTSTAMP` bắt đầu bằng `20280101T`

### TC-10-5 (US-11, R-27): Kiểm tra độ cũ 400 ngày [edge]

- Given `DTSTAMP` của `feeds/tet.ics` là `20260101T000000Z`
- When smoke test chạy ngày 04/02/2027 (399 ngày sau), ngày 05/02/2027 (400 ngày sau) và ngày 06/02/2027 (401 ngày sau)
- Then hai lần đầu smoke xanh; lần thứ ba smoke đỏ với "feeds/tet.ics cũ hơn 400 ngày"

### TC-10-6 (US-11, R-27): Tạo lại thất bại thì giữ bản cũ [edge]

- Given hai file đã đăng có `DTSTAMP` `20270101T…Z`, và `scripts/build-feeds.mjs` thoát với mã 1
- When workflow `pages` chạy
- Then job đỏ, bước deploy không chạy, và `https://dioletone.github.io/amlich-ics/feeds/tet.ics` vẫn trả bản có `DTSTAMP` bắt đầu bằng `20270101T`

### TC-10-10 (US-11, R-27): Lịch rằm sau lần chạy hẹn ngày 01/01/2027

- Given lịch hẹn ngày 01/01/2027 chạy thành công
- When tôi mở `feeds/ram.ics`
- Then `DTSTAMP` bắt đầu bằng `20270101T` và `VEVENT` đầu tiên có `DTSTART;VALUE=DATE:20270108`

### TC-10-11 (US-11, R-27): Chỉ lịch rằm quá cũ thì smoke vẫn đỏ [edge]

- Given `DTSTAMP` của `feeds/tet.ics` là `20270101T000000Z` và `DTSTAMP` của `feeds/ram.ics` là `20260101T000000Z`
- When smoke test chạy ngày 05/02/2027 (`feeds/ram.ics` cũ 400 ngày), rồi ngày 06/02/2027 (`feeds/ram.ics` cũ 401 ngày)
- Then lần đầu smoke xanh; lần sau smoke đỏ với "feeds/ram.ics cũ hơn 400 ngày" và không có thông báo nào về `feeds/tet.ics`

### TC-10-7 (US-12, R-28): Đường dẫn "Thêm vào Apple"

- Given trang tiếng Việt đã mở
- When tôi xem dòng "Các ngày Tết" trong "Lịch dựng sẵn"
- Then tôi thấy "Thêm vào Google", "Thêm vào Apple", "Thêm vào Outlook"; đường dẫn "Thêm vào Apple" có `href` là `webcal://dioletone.github.io/amlich-ics/feeds/tet.ics`; và tôi thấy "https://dioletone.github.io/amlich-ics/feeds/tet.ics"

### TC-10-8 (US-12, R-28): Đường dẫn Outlook ở giao diện tiếng Anh [edge]

- Given trang tiếng Anh, URL trang có phần `#v1.…` chứa "Ông Nội"
- When tôi xem dòng "Full moon and new moon days" trong "Ready-made calendars"
- Then đường dẫn "Add to Outlook" có `href` là `https://outlook.live.com/calendar/0/addfromweb?url=https%3A%2F%2Fdioletone.github.io%2Famlich-ics%2Ffeeds%2Fram.ics`, kết thúc bằng `feeds%2Fram.ics`, và không có "#" hay "v1." trong `href`

### TC-10-9 (US-12, R-28): Đường dẫn Google và địa chỉ dán tay

- Given trang tiếng Việt đã mở
- When tôi xem dòng "Rằm và mùng 1"
- Then đường dẫn "Thêm vào Google" có `href` là `https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fdioletone.github.io%2Famlich-ics%2Ffeeds%2Fram.ics`, và địa chỉ "https://dioletone.github.io/amlich-ics/feeds/ram.ics" hiện nguyên văn cạnh câu "Không mở được? Sao chép địa chỉ này, dán vào mục thêm lịch từ URL:"

### TC-10-12 (US-12, R-28): Gợi ý tránh trùng ngày Tết giữa hai lịch [edge]

- Given trang tiếng Việt đã mở, có phần "Lịch dựng sẵn", ô "Các ngày Tết" đang tắt
- When tôi xem ô "Các ngày Tết" ở vùng "Thêm vào file", rồi bật ô đó
- Then trước và sau khi bật, ngay dưới ô tôi thấy "Nếu đã đăng ký lịch Tết dựng sẵn, không cần bật ô này."; gợi ý không chặn việc bật: ô được đánh dấu và nút "Tải file .ics" bật

### TC-10-13 (US-12, R-28): Ứng dụng lịch không lấy được feeds/tet.ics [edge]

- Given ca làm tay, vì đây là hành vi của ứng dụng bên thứ ba: iPhone đã đăng ký `feeds/tet.ics` (tạo ngày 01/01/2027) bằng "Thêm vào Apple", và Apple Calendar đang hiện "Mùng 1 Tết" ngày 06/02/2027
- When tôi bật chế độ máy bay, làm mới lịch trong Apple Calendar, rồi xem ngày 06/02/2027
- Then "Mùng 1 Tết" vẫn hiện đúng 1 lần ở ngày 06/02/2027 (ứng dụng giữ bản đã lấy trước đó); ghi đạt hoặc không đạt vào PR của T-21. Outlook có thể cập nhật chậm hơn 24 giờ (00-research.md), nên ca này không đo thời gian làm mới
