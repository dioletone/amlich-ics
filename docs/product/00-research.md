# Research: Âm lịch ICS (ngày giỗ, rằm, Tết trong lịch Google/Apple/Outlook)

Mỗi gạch đầu dòng là một khẳng định kèm đúng một nguồn đã đọc. Điều chưa có nguồn nằm ở đoạn "Giả định:" bên dưới, không phải gạch đầu dòng. Kết luận của từng mục nằm ở đoạn cuối mục. Các nguồn mới trong bản sửa này được kiểm tra ngày 12/12/2026.

## Competitors and alternatives

- MoonCal là công cụ web miễn phí, biến sinh nhật, ngày kỷ niệm theo âm lịch và lễ Trung Quốc thành link đăng ký lịch (webcal/ICS) cho Apple, Google, Outlook. Trang mô tả đây là "Chinese lunar dates", không nhắc tới âm lịch Việt Nam hay múi giờ dùng để tính: https://alternativeto.net/software/mooncal/about/
- vLunar (iOS) là ứng dụng lịch âm Việt có widget và "sự kiện lặp mỗi tháng âm hoặc năm âm", nhưng sự kiện nằm trong ứng dụng, không đưa ra file hay link cho lịch Google/Apple/Outlook: https://apps.apple.com/us/app/id1531851878
- Google Calendar có "lịch thay thế" (lunar, solar, moon phases) bật trong View options. Trang hướng dẫn chỉ mô tả việc hiển thị, không nói tới tạo sự kiện lặp theo ngày âm: https://support.google.com/calendar/answer/13748650
- Cách làm tay được khuyên trên diễn đàn Microsoft: tra ngày dương bằng công cụ đổi lịch, tạo sự kiện lặp hằng năm rồi sửa ngày mỗi năm, hoặc tạo riêng từng năm: https://learn.microsoft.com/en-us/answers/questions/4655066/how-can-i-create-a-yearly-event-base-off-of-the-lu

Kết luận: đã có công cụ tạo link lịch cho âm lịch Trung Quốc, và có ứng dụng lịch âm Việt nhưng sự kiện khóa trong ứng dụng. Khoảng trống là một file lịch tính theo âm lịch Việt Nam, chứa ngày giỗ riêng của gia đình, dùng được trong lịch người dùng đang có.

## User pain

- Người dùng Outlook gốc Hoa hỏi cách để sinh nhật âm lịch tự hiện mỗi năm. Câu trả lời xác nhận Outlook không hỗ trợ âm lịch và chỉ có cách đổi ngày tay từng năm: https://learn.microsoft.com/en-us/answers/questions/4655066/how-can-i-create-a-yearly-event-base-off-of-the-lu
- Yêu cầu cho Mozilla Lightning được lặp theo ngày âm lịch đã bị đóng WONTFIX, lý do là đưa mọi kiểu lặp vào hộp thoại sẽ khiến nó khó dùng: https://bugzilla.mozilla.org/show_bug.cgi?id=452716
- Một người dùng Outlook đặt lời nhắc mặc định 15 phút nhưng sự kiện từ file .ics không có VALARM lại hiện lời nhắc "None". Câu trả lời được chấp nhận chỉ đưa ra cách sửa là tự chèn khối VALARM vào file: https://learn.microsoft.com/en-us/answers/questions/5530858/why-does-outlook-not-apply-my-default-15-minute-re

Kết luận: nhu cầu lặp theo âm lịch có thật và kéo dài nhiều năm, nhưng các nhà làm lịch lớn không làm, nên người dùng phải tự nhập lại mỗi năm. Ngoài ra, một sự kiện nhập từ file có thể không có lời nhắc nào nếu file không mang VALARM. Chưa có trích dẫn trực tiếp từ người Việt về ngày giỗ. Một chủ đề trên Tinh Tế xuất hiện trong kết quả tìm kiếm nhưng không đọc được (HTTP 403), nên không dùng làm nguồn. Chủ đề MacRumors về lặp sự kiện âm lịch trong Apple Calendar cũng trả về HTTP 403 khi kiểm tra ngày 11/12/2026, nên chưa có nguồn cho hành vi của Apple Calendar.

## Domain constraints

- RFC 5545: VALARM phải nằm trong VEVENT/VTODO; TRIGGER là khoảng thời gian trước khi sự kiện bắt đầu; ACTION DISPLAY bắt buộc có DESCRIPTION. Như vậy file .ics tự mang lời nhắc mà không cần máy chủ: https://datatracker.ietf.org/doc/html/rfc5545
- Tài liệu đặc tả của Microsoft (MS-STANOICAL) ghi rằng khi nhập file, Outlook bỏ qua VALARM không có TRIGGER hoặc có TRIGGER không phải kiểu khoảng thời gian (DURATION), và chỉ dùng VALARM hợp lệ đầu tiên trong mỗi VEVENT: https://learn.microsoft.com/en-us/openspecs/exchange_standards/ms-stanoical/908dc008-2a3a-48c1-88d0-633cdc0aaeee
- Trên diễn đàn hỗ trợ Google Calendar có một chủ đề tên "Issue: Google Calendar ignores Alarms (Notifications) in Events!". Chỉ đọc được tiêu đề, phần nội dung không tải được, nên đây chỉ là dấu hiệu cảnh báo, chưa phải bằng chứng: https://support.google.com/calendar/thread/9627602?hl=en
- RFC 7529 thêm RSCALE (ví dụ `RRULE:RSCALE=CHINESE;FREQ=YEARLY`) và SKIP cho tháng nhuận, nhưng cho phép ứng dụng không hỗ trợ bỏ qua RRULE hoặc bỏ qua cả thành phần. Vì vậy không thể dựa vào RSCALE, phải trải từng năm thành VEVENT riêng: https://datatracker.ietf.org/doc/html/rfc7529
- Google Calendar API mô tả trường lặp bằng RRULE/RDATE/EXDATE theo RFC 5545. Trang không nhắc tới RSCALE hay lịch không phải dương lịch: https://developers.google.com/workspace/calendar/api/concepts/events-calendars
- Google Calendar chỉ cho nhập file .ics trên máy tính (Settings → Import & export), không hướng dẫn nhập trên ứng dụng điện thoại: https://support.google.com/calendar/answer/37118
- Âm lịch phụ thuộc giờ chuẩn địa phương. Miền Bắc Việt Nam đổi từ UTC+8 sang UTC+7 ngày 08/08/1967. Năm 1985, Tết Việt Nam là 21/01/1985 còn Tết Trung Quốc là 20/02/1985, lệch một tháng, nên lịch Trung Quốc không dùng thay được cho lịch Việt: https://en.wikipedia.org/wiki/Vietnamese_calendar
- Mùng 1 Tết Đinh Mùi là thứ Bảy 06/02/2027 (dương lịch). Tháng Chạp năm Bính Ngọ chỉ có 29 ngày, nên giao thừa là 05/02/2027: https://vtcnews.vn/tet-nguyen-dan-2027-la-ngay-nao-duong-lich-ar1053523.html

Kết luận: sản phẩm phải tự tính âm lịch theo UTC+7 và xuất từng lần xuất hiện thành sự kiện cả ngày riêng (không dùng RSCALE). Người dùng Google cần máy tính để nhập file. Nếu muốn có lời nhắc, file phải tự mang VALARM với TRIGGER kiểu khoảng thời gian (ví dụ `TRIGGER:-P1D`), vì Outlook có thể không gắn lời nhắc mặc định cho sự kiện nhập từ file. Việc Google và Apple có giữ VALARM khi nhập file hay không thì chưa có nguồn chính thức, phải thử thật.

Giả định: cộng đồng người Việt ở nước ngoài khoảng 5 triệu người (số trong docs/ideas.md, chưa kiểm chứng). Mỗi gia đình thường có 3-6 ngày giỗ cần nhớ, và người giữ lịch mất khoảng 15-30 phút mỗi năm để tra và nhập lại. Quy tắc giỗ rơi vào tháng nhuận (cúng ở tháng thường hay cả hai tháng) khác nhau giữa các gia đình. Apple Calendar không lặp sự kiện theo âm lịch Việt Nam (có thể có tùy chọn lặp theo lịch Trung Quốc, chưa đọc được nguồn). Google Calendar và Apple Calendar giữ lời nhắc VALARM khi nhập file .ics, và lời nhắc của sự kiện cả ngày thực sự hiện trên điện thoại (chưa có nguồn chính thức). Sự kiện cả ngày (DTSTART kiểu DATE) hiện cùng một ngày trong Google/Apple/Outlook dù người xem ở múi giờ khác; cần thử thật trên cả ba ứng dụng. Thuật toán Hồ Ngọc Đức là chuẩn được dùng rộng rãi cho âm lịch Việt (trang gốc trên informatik.uni-leipzig.de trả về 404 khi kiểm tra ngày 11/12/2026; repo dùng bảng đối chiếu riêng trong amlich-oracle.md). Tất cả cần kiểm chứng bằng phỏng vấn người dùng, thử nghiệm thật hoặc nguồn chính thức.
