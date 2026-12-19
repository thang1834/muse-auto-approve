# CHANGELOG — muse-auto-approve

Theo mẫu LMS, rút gọn. Ngày giờ theo giờ VN (Asia/Saigon).

## Chưa phát hành

- Bù bookkeeping 20/12/2026: bổ sung mục 1.0.0/1.0.1 còn thiếu, đồng bộ tiêu đề GĐ2/GĐ3 giữa issue-catalog, ke-hoach-rut-gon, 01-product và 06-planning theo tiêu đề issue thật #1/#2, sửa chữ "fork" thành clean-room, cập nhật trạng thái thật vào issue #1/#2. Board #18 sync riêng qua trình duyệt (ghi nợ nếu chưa sync được).
- GĐ2 (issue #1, kiểm thử trên các trạng thái thẻ, tránh nhấn nhầm và ghi nhật ký): 23 test tự động xanh, còn chờ kiểm chứng thủ công trên muse.ai thật (chữ thẻ tiếng Việt) trước khi đóng issue.
- GĐ3 (issue #2, đóng gói, tài liệu cài đặt và cập nhật khi giao diện muse.ai thay đổi): phần đóng gói/phát hành đã có (scripts/pack.sh, install.sh/install.ps1, Release v1.0.1), còn cài thử trên Cốc Cốc và theo dõi thay đổi giao diện trước khi đóng issue.
- Thêm test đóng gói (tests/package.test.js): manifest chỉ quyền storage và chỉ chạy muse.ai, mọi file tham chiếu tồn tại, version README khớp manifest, từ điển Anh/Việt đủ khóa như nhau. Tổng 23 test xanh.

## 18/12/2026

- Thêm bộ 13 file tài liệu mẫu LMS rút gọn (docs/README.md liệt kê).
- Tạo issue GĐ2–GĐ3 (#1, #2) và gắn board #18.
- GĐ0–GĐ1 khung extension và quy tắc auto-approve: đã xong (ke-hoach-rut-gon.md).

## 1.0.1 — 16/12/2026 19:21

- Bản vá an toàn: "chỉ lần này" (just once) chỉ bấm đúng nút một lần; đường dự phòng theo nhãn nút không bao giờ chọn nút từ chối (deny); thẻ mua hàng/thanh toán không tự phê duyệt, popup chỉ cho chọn "chỉ lần này" hoặc bỏ qua.
- 19/19 test xanh tại thời điểm phát hành; Release v1.0.1 là bản Latest, kèm muse-auto-approve.zip.

## 1.0.0 — 16/12/2026 18:59

- Bản đầu tiên viết lại clean-room (mã gốc tiếng Anh, không sao chép mã của bản MIT trước đó): extension MV3, giao diện Anh/Việt, biểu tượng riêng, LICENSE MIT.
- Chỉ xin quyền `storage`, chỉ chạy trên muse.ai; chế độ chỉ tin cậy (trusted) và cho phép tất cả (all); tin cậy theo site/hành động/chat; "luôn cho phép" chỉ chọn khi phạm vi là một site; thẻ mua hàng không bao giờ tự phê duyệt; không chắc chắn thì để nguyên chờ người dùng (fail-closed).
