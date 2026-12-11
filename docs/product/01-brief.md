# Brief: Âm lịch ICS — ngày giỗ và Tết trong lịch bạn đang dùng

## Problem

Người con, cháu được giao giữ lịch giỗ cho gia đình phải nhớ vài ngày giỗ ghi theo âm lịch, cùng các ngày Tết. Google Calendar và Outlook không lặp sự kiện theo ngày âm (xem 00-research.md: Outlook phải đổi ngày tay từng năm, Google chỉ hiển thị lịch âm, yêu cầu lặp âm lịch của Lightning bị đóng WONTFIX); Apple Calendar cũng không lặp theo âm lịch Việt Nam (giả định, chưa có nguồn). Vì vậy mỗi năm người giữ lịch tra lịch vạn niên rồi nhập lại từng ngày, còn anh chị em, nhất là người ở nước ngoài, hoặc tự tra lại lần nữa hoặc chờ được gọi điện nhắc. Cái giá: khoảng 15-30 phút mỗi năm cho mỗi người tự nhập (giả định). Quan trọng hơn là nguy cơ quên hoặc nhập lệch ngày giỗ, khiến cả nhà chuẩn bị cỗ sai ngày hoặc người ở xa không kịp xin nghỉ. Một ứng dụng lịch âm Trung Quốc cũng không thay được, vì Tết Việt Nam và Trung Quốc có năm lệch nhau tới một tháng (1985, xem 00-research.md).

Job to be done: Khi tôi được giao nhớ các ngày giỗ và ngày Tết của gia đình, tôi muốn đưa tất cả vào lịch tôi vẫn xem hằng ngày một lần cho nhiều năm và gửi đúng danh sách đó cho anh chị em, để cả nhà được nhắc đúng ngày âm lịch Việt Nam mà không ai phải tra và nhập lại mỗi năm.

## Persona

Người dùng chính: chị Thảo, 34 tuổi, nhân viên văn phòng ở TP.HCM. Chị dùng iPhone và laptop công ty, mạng wifi/4G ổn định. Lịch công việc của chị là Google Calendar. Chị dùng thạo email, đặt lịch họp, tải và mở file, nhưng không biết gì về .ics hay RFC. Mẹ giao chị nhớ 4 ngày giỗ (ông bà nội, ông bà ngoại), trong đó có một ngày giỗ rơi vào tháng nhuận, và báo cho em trai đang ở Úc. Mục tiêu: không bao giờ quên hay nhầm một ngày giỗ, không phải hỏi lại mẹ "năm nay giỗ ông là ngày mấy dương", và không phải nhắn từng ngày cho em. Chị cũng muốn thấy rằm, mùng 1 để nhắc mẹ đi chùa, nhưng đó là mong muốn phụ: hiện chị xem được trên ứng dụng lịch âm của điện thoại, nên nằm ở Nice-to-have.

Người dùng phụ: anh Minh, 38 tuổi, kỹ sư người Việt ở Melbourne (UTC+10/+11), dùng Outlook ở công ty. Anh cần ngày giỗ tính theo âm lịch Việt Nam (UTC+7); một công cụ tính theo lịch Trung Quốc có thể lệch ngày ở một số năm (xem 00-research.md). Anh nhận danh sách từ chị gái và cần biết sớm để xin nghỉ hoặc gọi video về nhà.

## Context

Chị Thảo làm việc này vài lần trong năm: lúc đầu năm, khi họ hàng nhắc thêm một ngày giỗ, hoặc khi mẹ hỏi. Chị tạo file trên laptop vào giờ nghỉ trưa, vì Google Calendar chỉ cho nhập file .ics trên máy tính (xem 00-research.md). Sau đó chị nhận lời nhắc trên điện thoại. Chị gửi link cho anh Minh và các em để họ mở cùng danh sách và tải file cho lịch của mình. Giao diện tiếng Việt là mặc định, có tiếng Anh cho người ở nước ngoài. Ngày âm lịch được tính theo múi giờ Asia/Ho_Chi_Minh (UTC+7) dù người dùng ở đâu. Sự kiện là sự kiện cả ngày; giả định là ứng dụng lịch hiển thị nó đúng ngày dù người xem ở múi giờ khác (chưa có nguồn, kiểm tra trong thử nghiệm, xem Risks). Tên người mất là dữ liệu riêng của gia đình: không gửi lên máy chủ, không cần tài khoản. Trang chỉ đếm lượt xem bằng GoatCounter (không cookie, chỉ gửi đường dẫn trang); danh sách giỗ nằm trong phần # của URL nên không đi kèm lượt đếm (giả định, kiểm tra trong Risks).

## KPIs

Cả 4 chỉ số đều là đề xuất. Hiện chưa có số liệu nền: trang chưa gắn bộ đếm. Mức sử dụng thật sẽ đo bằng GoatCounter (bộ đếm lượt xem không cookie, không nhận dữ liệu người dùng).

- Độ đúng của ngày (chỉ số kết quả): 100% ngày dương trong file .ics khớp bảng đối chiếu amlich-oracle.md (gồm các năm lịch Việt khác lịch Trung Quốc và các năm có tháng nhuận). Thêm 0 lỗi trong 30 ngày giỗ/Tết chọn ngẫu nhiên giai đoạn 2026-2036, đối chiếu tay với một lịch vạn niên in. Đo bằng `node --test` trên mỗi PR, cộng một lần đối chiếu tay trước 31/01/2027. Nền: bảng đối chiếu đang đạt (F-01 passes); phần đối chiếu tay chưa làm.
- Người dùng thấy ngày giỗ đúng trong lịch của mình (chỉ số kết quả): ít nhất 4 trên 5 người tham gia thử nghiệm (người giữ lịch giỗ trong gia đình, chưa từng dùng sản phẩm) tự nhập được file vào Google/Apple/Outlook và thấy ngày giỗ kế tiếp đúng ngày, không cần trợ giúp. Đo bằng buổi thử nghiệm có quan sát, mỗi người dùng 1 danh sách giỗ thật của nhà mình, ghi đạt/không đạt. Thời hạn: trong 2 tuần sau khi F-02, F-07, F-08 đạt, chậm nhất 31/03/2027. Nền: chưa biết, đo lần đầu.
- Thời gian tạo lịch: trung vị dưới 3 phút để nhập 3 ngày giỗ, bật bộ Tết và tải về một file .ics, so với cách làm tay hiện nay (giả định 15-30 phút mỗi năm). Đo bằng đồng hồ trong cùng buổi thử nghiệm trên, tính từ lúc mở trang đến lúc file được tải xuống, chậm nhất 31/03/2027. Nền: chưa biết, đo lần đầu.
- Mức sử dụng thật: ít nhất 100 người truy cập khác nhau trong 30 ngày trước Tết Đinh Mùi (07/01/2027 – 06/02/2027), nếu trang phát hành sau mốc đó thì tính 30 ngày đầu sau phát hành. Đo bằng GoatCounter (số người truy cập, `/api/v0/stats/total`). Con số 100 là đề xuất để có cỡ mẫu đủ đọc xu hướng, chưa có căn cứ thị trường. Nền: 0, trang chưa gắn bộ đếm.

## Scope

### In-scope (MVP)

- F-01 Đổi ngày dương ↔ âm theo thuật toán Hồ Ngọc Đức, UTC+7, khớp bảng đối chiếu: nếu sai ngày thì cả sản phẩm vô nghĩa (Problem: nhầm ngày giỗ).
- F-02 Một ngày giỗ: nhập ngày/tháng âm và tên, nhận file .ics hợp lệ RFC 5545 với lần giỗ kế tiếp là sự kiện cả ngày (JTBD: đưa ngày giỗ vào lịch đang dùng).
- F-03 Lặp hằng năm: trải ngày giỗ thành từng sự kiện cả ngày cho 10 năm (mặc định), UID ổn định để nhập lại không bị trùng (JTBD: một lần cho nhiều năm).
- F-04 Quy tắc tháng nhuận và tháng thiếu: giỗ ghi ở tháng nhuận cúng vào tháng thường (có thể chọn "cả hai tháng"); ngày 30 trong tháng 29 ngày lùi về ngày 29 (Problem: tránh nhập lệch ngày).
- F-05 Bộ Tết: mùng 1-3 Tết, 23 tháng Chạp, giao thừa (JTBD: các ngày Tết của gia đình).
- F-07 Biểu mẫu tiếng Việt/tiếng Anh chạy hoàn toàn trên trình duyệt: lập danh sách giỗ và bộ Tết rồi tải về một file .ics, không gửi dữ liệu đi (JTBD: đưa tất cả vào lịch một lần; Context: tên người mất là dữ liệu riêng).
- Bộ đếm GoatCounter trên trang (không cookie, không gửi phần # của URL): cần để đo KPI 4; không phải F-id, harness chèn bằng một PR riêng.
- F-08 Link chia sẻ: danh sách được mã hóa trong phần # của URL, không gửi lên máy chủ (JTBD: "gửi đúng danh sách đó cho anh chị em"; Problem: anh chị em ở xa phải tự tra lại hoặc chờ gọi điện nhắc).

MVP vừa một vòng lặp: F-01, F-03, F-04, F-05 đã đạt; còn F-02, F-07, F-08 chưa đạt.

### Nice-to-have

- F-06 Bộ rằm và mùng 1 mỗi tháng (kể cả tháng nhuận), tùy chọn Vu Lan (15/7) và Trung Thu (15/8). Persona muốn có, nhưng không thuộc JTBD (nhớ ngày giỗ và Tết) và đã xem được trên ứng dụng lịch âm sẵn có.
- F-09 Lời nhắc VALARM trước mỗi sự kiện (mặc định trước 1 ngày, chỉnh được). Lịch của người dùng đã có thông báo mặc định cho sự kiện.
- F-10 Lịch đăng ký dựng sẵn (Tết, rằm/mùng 1) đăng trên GitHub Pages, CI tạo lại hằng năm, có nút "Thêm vào Google/Apple/Outlook".

### Out-of-scope

- Link đăng ký động có máy chủ (`/api/feed?d=...`): tên người mất sẽ đi qua máy chủ và log, trái với nguyên tắc không có máy chủ; ngoài ra phải trả phí vận hành.
- Tài khoản, đồng bộ đám mây, ứng dụng điện thoại riêng, thông báo đẩy hay SMS: nhu cầu nhắc đã do lịch của người dùng lo.
- Giờ hoàng đạo, ngày tốt xấu, phong thủy: gây tranh cãi, dễ phình phạm vi, không phục vụ việc nhớ đúng ngày.
- Âm lịch Trung Quốc, Hàn Quốc và các lịch âm khác: khác lịch Việt ở một số năm (xem 00-research.md), sẽ làm sai lệch phép tính lõi.
- Phát hành gói npm: không phục vụ persona; để sau khi có người dùng.
- Lặp bằng RRULE RSCALE: RFC 7529 cho phép ứng dụng lịch bỏ qua quy tắc này, nên sự kiện có thể biến mất (xem 00-research.md).

## Risks

- Rủi ro: tính sai một ngày âm lịch (tháng nhuận, năm lịch Việt khác lịch Trung Quốc) làm mất niềm tin ngay lần đầu. Cách kiểm tra: bảng đối chiếu bị khóa trong CI, cộng đối chiếu tay 30 ngày với lịch vạn niên in (KPI 1).
- Rủi ro: không tuyển được 5 người giữ lịch giỗ chưa từng dùng sản phẩm, mỗi người mang theo danh sách giỗ thật, nên KPI 2 và KPI 3 không đo được (giả định là tuyển được qua người quen). Cách kiểm tra: bắt đầu tuyển ngay khi F-07 đạt, đặt mốc có 5 người đồng ý trước 28/02/2027. Phương án dự phòng: nếu chỉ có 3-4 người thì vẫn chạy và báo kết quả theo số thật (ví dụ 3/3), ghi rõ cỡ mẫu nhỏ; người không muốn chia sẻ tên thật dùng danh sách giỗ mẫu có tháng nhuận và ghi chú điều đó.
- Rủi ro: người dùng Google chỉ có điện thoại không nhập được file .ics (Google chỉ hướng dẫn nhập trên máy tính). Cách kiểm tra: trong buổi thử nghiệm, ghi bao nhiêu người chỉ có điện thoại và họ có làm xong không; nếu nhiều người kẹt thì ưu tiên F-10 hoặc hướng dẫn riêng.
- Rủi ro: sự kiện cả ngày hiện lệch một ngày ở múi giờ khác UTC+7 (giả định là không lệch, chưa có nguồn). Cách kiểm tra: nhập cùng file vào Google, Apple, Outlook với máy đặt múi giờ Asia/Ho_Chi_Minh và Australia/Melbourne, so ngày hiển thị.
- Rủi ro: quy tắc giỗ tháng nhuận hay ngày 30 tháng thiếu của gia đình khác với mặc định (giả định). Cách kiểm tra: hỏi 5 người tham gia thử nghiệm nhà họ cúng ngày nào; đếm bao nhiêu người phải đổi tùy chọn.
- Rủi ro: file chỉ có 10 năm, người dùng không biết khi nào phải tạo lại; nhập lại có thể trùng sự kiện nếu UID thay đổi. Cách kiểm tra: test UID ổn định (F-03); trong thử nghiệm, nhập cùng danh sách hai lần và đếm sự kiện trùng.
- Rủi ro: link chia sẻ chứa tên người mất, có thể lộ khi dán vào nhóm chat công khai, và có thể quá dài khi danh sách dài. Cách kiểm tra: đo độ dài URL với 20 ngày giỗ có dấu tiếng Việt; ghi cảnh báo trong giao diện; xác nhận phần # không được gửi lên máy chủ GitHub Pages.
- Rủi ro: GoatCounter đếm thiếu (trình chặn quảng cáo chặn script đếm) hoặc vô tình gửi phần # chứa tên người mất. Cách kiểm tra: mở trang với một danh sách giỗ, xem tab Network để chắc yêu cầu đếm không chứa phần #; đọc KPI 4 là số tối thiểu, không phải số chính xác.
