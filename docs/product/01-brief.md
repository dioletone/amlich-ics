# Brief: Âm lịch ICS: ngày giỗ và Tết trong lịch bạn đang dùng

## Problem

Trong gia đình, một người con hoặc cháu thường được giao giữ lịch giỗ: phải nhớ vài ngày giỗ ghi theo âm lịch, cùng các ngày Tết. Google Calendar và Outlook không lặp sự kiện theo ngày âm. Theo 00-research.md, Outlook bắt người dùng đổi ngày tay từng năm, Google chỉ hiển thị lịch âm, và yêu cầu lặp theo âm lịch của Lightning đã bị đóng WONTFIX. Apple Calendar cũng không lặp theo âm lịch Việt Nam (giả định, chưa có nguồn). Vì vậy mỗi năm người giữ lịch tra lịch vạn niên rồi nhập lại từng ngày. Anh chị em, nhất là người ở nước ngoài, thì tự tra lại lần nữa hoặc chờ được gọi điện nhắc.

Cái giá là khoảng 15-30 phút mỗi năm cho mỗi người tự nhập (giả định). Quan trọng hơn là nguy cơ quên hoặc nhập lệch ngày giỗ: cả nhà chuẩn bị cỗ sai ngày, hoặc người ở xa không kịp xin nghỉ. Kể cả khi đã nhập, sự kiện từ file có thể không có lời nhắc nào, vì Outlook có thể không gắn lời nhắc mặc định cho file thiếu VALARM (xem 00-research.md). Một ứng dụng lịch âm Trung Quốc cũng không thay được, vì có năm Tết Việt Nam và Tết Trung Quốc lệch nhau tới một tháng (ví dụ 1985, xem 00-research.md).

Job to be done: Khi tôi được giao nhớ các ngày giỗ và ngày Tết của gia đình, tôi muốn đưa tất cả vào lịch tôi vẫn xem hằng ngày một lần cho nhiều năm, kèm lời nhắc trước ngày, và gửi đúng danh sách đó cho anh chị em, để cả nhà được nhắc đúng ngày âm lịch Việt Nam mà không ai phải tra và nhập lại mỗi năm.

## Persona

Người dùng chính: chị Thảo, 34 tuổi, nhân viên văn phòng ở TP.HCM. Chị dùng iPhone và laptop công ty, mạng wifi/4G ổn định. Lịch công việc của chị là Google Calendar. Chị dùng thạo email, đặt lịch họp, tải và mở file, nhưng không biết .ics hay RFC là gì. Mẹ giao chị nhớ 4 ngày giỗ (ông bà nội, ông bà ngoại), trong đó một ngày rơi vào tháng nhuận, và giao chị báo cho em trai đang ở Úc. Mục tiêu của chị: không quên hay nhầm một ngày giỗ nào, không phải hỏi lại mẹ "năm nay giỗ ông là ngày mấy dương", và không phải nhắn từng ngày cho em. Chị cũng muốn thấy rằm, mùng 1 để nhắc mẹ đi chùa. Đó là mong muốn phụ, vì hiện chị đã xem được trên ứng dụng lịch âm của điện thoại, nên nó nằm ở Nice-to-have.

Người dùng phụ: anh Minh, 38 tuổi, kỹ sư người Việt ở Melbourne (UTC+10/+11), dùng Outlook ở công ty. Anh cần ngày giỗ tính theo âm lịch Việt Nam (UTC+7); một công cụ tính theo lịch Trung Quốc có thể lệch ngày ở một số năm (xem 00-research.md). Anh nhận danh sách từ chị gái và cần được nhắc vài ngày trước để xin nghỉ hoặc gọi video về nhà.

## Context

Chị Thảo làm việc này vài lần trong năm: lúc đầu năm, khi họ hàng nhắc thêm một ngày giỗ, hoặc khi mẹ hỏi. Chị tạo file trên laptop vào giờ nghỉ trưa, vì Google Calendar chỉ cho nhập file .ics trên máy tính (xem 00-research.md). Sau đó chị nhận lời nhắc trên điện thoại. Chị gửi link cho anh Minh và các em để họ mở cùng danh sách và tải file cho lịch của mình.

Giao diện mặc định là tiếng Việt, có tiếng Anh cho người ở nước ngoài. Ngày âm lịch được tính theo múi giờ Asia/Ho_Chi_Minh (UTC+7) dù người dùng ở đâu. Mỗi ngày giỗ là một sự kiện cả ngày. Giả định là ứng dụng lịch hiển thị đúng ngày dù người xem ở múi giờ khác (chưa có nguồn, xem Risks). Lời nhắc đi kèm trong file dưới dạng VALARM, do ứng dụng lịch của người dùng hiển thị. Google và Apple có giữ lời nhắc này khi nhập file hay không thì chưa có nguồn chính thức (xem Risks). Tên người mất là dữ liệu riêng của gia đình: không gửi lên máy chủ, không cần tài khoản. Trang chỉ đếm lượt xem bằng GoatCounter (không cookie, chỉ gửi đường dẫn trang). Danh sách giỗ nằm trong phần # của URL nên không đi kèm lượt đếm (giả định, xem Risks).

## KPIs

Cả 4 chỉ số đều là đề xuất. Hiện chưa có số liệu nền cho KPI 2, 3 và 4.

- KPI 1. Độ đúng của ngày (chỉ số kết quả): 100% ngày dương trong file .ics khớp bảng đối chiếu amlich-oracle.md, gồm các năm lịch Việt khác lịch Trung Quốc và các năm có tháng nhuận. Thêm vào đó, 0 lỗi trong 30 ngày giỗ/Tết chọn ngẫu nhiên giai đoạn 2026-2036 khi đối chiếu tay với một lịch vạn niên in. Đo bằng `node --test` trên mỗi PR, cộng một lần đối chiếu tay trước 31/01/2027. Nền: bảng đối chiếu đang đạt (F-01 passes); phần đối chiếu tay chưa làm.
- KPI 2. Người dùng thấy ngày giỗ đúng trong lịch của mình (chỉ số kết quả): ít nhất 4 trên 5 người tham gia thử nghiệm tự nhập được file vào Google/Apple/Outlook và thấy ngày giỗ kế tiếp đúng ngày, không cần trợ giúp. Người tham gia là người giữ lịch giỗ trong gia đình, chưa từng dùng sản phẩm. Đo bằng buổi thử nghiệm có quan sát: mỗi người dùng 1 danh sách giỗ thật của nhà mình, ghi đạt/không đạt. Thời hạn: trong 2 tuần sau khi F-02, F-07, F-08 được xác nhận đạt, chậm nhất 31/03/2027. Nền: chưa biết, đo lần đầu.
- KPI 3. Thời gian tạo lịch: trung vị dưới 3 phút để nhập 3 ngày giỗ, bật bộ Tết, chọn lời nhắc và tải về một file .ics. Mốc so sánh là cách làm tay hiện nay (giả định 15-30 phút mỗi năm). Đo bằng đồng hồ trong cùng buổi thử nghiệm ở KPI 2, tính từ lúc mở trang đến lúc file được tải xuống, chậm nhất 31/03/2027. Nền: chưa biết, đo lần đầu.
- KPI 4. Mức sử dụng thật: ít nhất 100 người truy cập khác nhau trong 30 ngày trước Tết Đinh Mùi, tức từ 07/01/2027 đến hết 05/02/2027 (giờ Asia/Ho_Chi_Minh, tính cả hai đầu). 05/02/2027 là giao thừa, ngày cuối năm Bính Ngọ; cửa sổ không gồm mùng 1 Tết 06/02/2027 (xem 00-research.md). Nếu trang phát hành sau 07/01/2027 thì tính 30 ngày đầu sau phát hành. Đo bằng GoatCounter (số người truy cập, `/api/v0/stats/total`); bước P8 đọc số này. Con số 100 là đề xuất để có cỡ mẫu đủ đọc xu hướng, chưa có căn cứ thị trường. Nền: chưa biết, đo lần đầu.

Vì sao cần KPI 4 và bộ đếm. Problem dựa trên giả định rằng nhiều người giữ lịch giỗ đang phải nhập tay mỗi năm, nhưng 00-research.md chưa có trích dẫn trực tiếp nào từ người Việt. Mùa chuẩn bị Tết là lúc gia đình xem lại lịch giỗ của năm mới. Nếu trong 30 ngày đó gần như không ai tìm đến trang, thì hoặc vấn đề không phổ biến như giả định, hoặc người cần không tìm thấy sản phẩm; cả hai đều phải biết trước khi làm thêm. Bộ đếm GoatCounter là công cụ đo của KPI 4, không phải tính năng cho người dùng, nên không nằm trong danh sách In-scope bên dưới. Harness đã cấu hình GoatCounter cho dự án này và sẽ chèn bộ đếm vào trang bằng một PR riêng trước 07/01/2027. Điều kiện của bộ đếm là không cookie và không gửi phần # của URL (kiểm tra ở Risks).

## Scope

### In-scope (MVP)

- F-01 Đổi ngày dương ↔ âm theo thuật toán Hồ Ngọc Đức, UTC+7, khớp bảng đối chiếu. Nếu sai ngày thì cả sản phẩm vô nghĩa (Problem: nhầm ngày giỗ).
- F-02 Một ngày giỗ: nhập ngày/tháng âm và tên, nhận file .ics hợp lệ RFC 5545 với lần giỗ kế tiếp là sự kiện cả ngày (JTBD: đưa ngày giỗ vào lịch đang dùng).
- F-03 Lặp hằng năm: trải ngày giỗ thành từng sự kiện cả ngày cho 10 năm (mặc định), UID ổn định để nhập lại không bị trùng (JTBD: một lần cho nhiều năm).
- F-04 Quy tắc tháng nhuận và tháng thiếu: giỗ ghi ở tháng nhuận cúng vào tháng thường (có thể chọn "cả hai tháng"); ngày 30 trong tháng 29 ngày lùi về ngày 29 (Problem: tránh nhập lệch ngày).
- F-05 Bộ Tết: mùng 1-3 Tết, 23 tháng Chạp, giao thừa (JTBD: các ngày Tết của gia đình).
- F-07 Biểu mẫu tiếng Việt/tiếng Anh chạy hoàn toàn trên trình duyệt: lập danh sách giỗ và bộ Tết rồi tải về một file .ics, không gửi dữ liệu đi (JTBD: đưa tất cả vào lịch một lần; Context: tên người mất là dữ liệu riêng).
- F-08 Link chia sẻ: danh sách được mã hóa trong phần # của URL, không gửi lên máy chủ (JTBD: "gửi đúng danh sách đó cho anh chị em"; Problem: anh chị em ở xa phải tự tra lại hoặc chờ gọi điện nhắc).
- F-09 Lời nhắc VALARM trước mỗi sự kiện, chọn được "không nhắc", 1, 3 hoặc 7 ngày trước (JTBD: "kèm lời nhắc trước ngày", "để cả nhà được nhắc"; Persona: anh Minh cần biết trước để xin nghỉ; Problem: sự kiện nhập từ file có thể không có lời nhắc nếu thiếu VALARM, xem 00-research.md).

MVP vừa một vòng lặp. F-01, F-03, F-04, F-05 đã đạt theo features.json. Với F-02, F-07, F-08, F-09, features.json còn ghi `passes: false`, nhưng mã và test chấp nhận đã có trong repo: issue-18, issue-20, issue-25 (giỗ, biểu mẫu, tải file), issue-8 (link chia sẻ), issue-19 và issue-40 (lời nhắc, commit 22fe8e9 #48). Việc còn lại của vòng này là xác nhận các test đó đạt, đối chiếu từng tính năng với mô tả F-id rồi cập nhật cờ trong features.json, không phải viết lại tính năng.

### Nice-to-have

- F-06 Bộ rằm và mùng 1 mỗi tháng (kể cả tháng nhuận), tùy chọn Vu Lan (15/7) và Trung Thu (15/8). Persona muốn có, nhưng nó không thuộc JTBD (nhớ ngày giỗ và Tết) và đã xem được trên ứng dụng lịch âm sẵn có.
- F-10 Lịch đăng ký dựng sẵn (Tết, rằm/mùng 1) đăng trên GitHub Pages, CI tạo lại hằng năm, có nút "Thêm vào Google/Apple/Outlook". Có ích cho người chỉ có điện thoại (xem Risks), nhưng không chứa ngày giỗ riêng của gia đình.

### Out-of-scope

- Link đăng ký động có máy chủ (`/api/feed?d=...`): tên người mất sẽ đi qua máy chủ và log, trái với nguyên tắc không có máy chủ; ngoài ra phải trả phí vận hành.
- Tài khoản, đồng bộ đám mây, ứng dụng điện thoại riêng, thông báo đẩy hay SMS: đều cần máy chủ lưu danh sách giỗ và thông tin liên lạc, trái với nguyên tắc không tài khoản. Lời nhắc trong MVP đi bằng VALARM trong file (F-09); nếu thử nghiệm cho thấy ứng dụng lịch bỏ qua VALARM thì xem lại mục này (xem Risks).
- Giờ hoàng đạo, ngày tốt xấu, phong thủy: gây tranh cãi, dễ phình phạm vi, không phục vụ việc nhớ đúng ngày.
- Âm lịch Trung Quốc, Hàn Quốc và các lịch âm khác: khác lịch Việt ở một số năm (xem 00-research.md), sẽ làm sai lệch phép tính lõi.
- Phát hành gói npm: không phục vụ persona; để sau khi có người dùng.
- Lặp bằng RRULE RSCALE: RFC 7529 cho phép ứng dụng lịch bỏ qua quy tắc này, nên sự kiện có thể biến mất (xem 00-research.md).

## Risks

- Rủi ro: tính sai một ngày âm lịch (tháng nhuận, năm lịch Việt khác lịch Trung Quốc) làm mất niềm tin ngay lần đầu. Cách kiểm tra: bảng đối chiếu bị khóa trong CI, cộng đối chiếu tay 30 ngày với lịch vạn niên in (KPI 1).
- Rủi ro: ứng dụng lịch bỏ qua VALARM khi nhập file, nên phần "được nhắc" trong JTBD và nhu cầu biết trước của anh Minh không xảy ra. Outlook chỉ nhận VALARM có TRIGGER kiểu khoảng thời gian; với Google có dấu hiệu bỏ qua lời nhắc nhưng chưa có nguồn đọc được; với Apple chưa có nguồn (xem 00-research.md). Cách kiểm tra: trước 31/01/2027, tạo file có một sự kiện giỗ cách hôm nay 3 ngày với lời nhắc 1 ngày trước, nhập vào Google Calendar (máy tính, xem trên iPhone), Apple Calendar và Outlook, ghi lại lời nhắc có hiện trong chi tiết sự kiện và có bật thông báo đúng hôm trước không. Nếu ứng dụng nào bỏ qua: thêm dòng hướng dẫn tự đặt thông báo cho lịch đó trong giao diện và ghi lại kết quả để xem lại phạm vi.
- Rủi ro: không tuyển được 5 người giữ lịch giỗ chưa từng dùng sản phẩm, mỗi người mang theo danh sách giỗ thật, nên KPI 2 và KPI 3 không đo được (giả định là tuyển được qua người quen). Cách kiểm tra: bắt đầu tuyển ngay khi F-07 được xác nhận đạt, đặt mốc có 5 người đồng ý trước 28/02/2027. Phương án dự phòng: nếu chỉ có 3-4 người thì vẫn chạy và báo kết quả theo số thật (ví dụ 3/3), ghi rõ cỡ mẫu nhỏ; người không muốn chia sẻ tên thật dùng danh sách giỗ mẫu có tháng nhuận và ghi chú điều đó.
- Rủi ro: người dùng Google chỉ có điện thoại không nhập được file .ics, vì Google chỉ hướng dẫn nhập trên máy tính. Cách kiểm tra: trong buổi thử nghiệm, ghi bao nhiêu người chỉ có điện thoại và họ có làm xong không; nếu nhiều người kẹt thì ưu tiên F-10 hoặc viết hướng dẫn riêng.
- Rủi ro: sự kiện cả ngày hiện lệch một ngày ở múi giờ khác UTC+7 (giả định là không lệch, chưa có nguồn). Cách kiểm tra: nhập cùng một file vào Google, Apple, Outlook với máy đặt múi giờ Asia/Ho_Chi_Minh và Australia/Melbourne, so ngày hiển thị.
- Rủi ro: quy tắc giỗ tháng nhuận hay ngày 30 tháng thiếu của gia đình khác với mặc định (giả định). Cách kiểm tra: hỏi 5 người tham gia thử nghiệm nhà họ cúng ngày nào; đếm bao nhiêu người phải đổi tùy chọn.
- Rủi ro: file chỉ có 10 năm nên người dùng không biết khi nào phải tạo lại; nhập lại có thể trùng sự kiện nếu UID thay đổi. Cách kiểm tra: test UID ổn định (F-03); trong thử nghiệm, nhập cùng danh sách hai lần và đếm sự kiện trùng.
- Rủi ro: link chia sẻ chứa tên người mất, có thể lộ khi dán vào nhóm chat công khai, và có thể quá dài khi danh sách dài. Cách kiểm tra: đo độ dài URL với 20 ngày giỗ có dấu tiếng Việt; ghi cảnh báo trong giao diện; xác nhận phần # không được gửi lên máy chủ GitHub Pages.
- Rủi ro: vấn đề không phổ biến như Problem giả định (chưa có trích dẫn trực tiếp từ người Việt). Cách kiểm tra: KPI 4 trong 30 ngày trước Tết Đinh Mùi; nếu dưới 100 người truy cập thì đọc kết quả cùng buổi thử nghiệm KPI 2 trước khi làm thêm tính năng.
- Rủi ro: GoatCounter đếm thiếu (trình chặn quảng cáo chặn script đếm) hoặc vô tình gửi phần # chứa tên người mất. Cách kiểm tra: mở trang với một danh sách giỗ, xem tab Network để chắc yêu cầu đếm không chứa phần #; coi KPI 4 là số tối thiểu, không phải số chính xác.
