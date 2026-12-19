# 01 — Sản phẩm muse-auto-approve

Theo mẫu LMS docs/01-product, rút gọn. Cập nhật: 20/12/2026 (giờ VN).

## Mục tiêu

Extension tự bấm Allow trên thẻ phê duyệt của muse.ai theo quy tắc người dùng đặt, giao diện Anh/Việt, viết lại clean-room (không fork, không sao chép mã của bản MIT trước đó).

## Người dùng

Người dùng Muse muốn giảm thao tác phê duyệt lặp lại nhưng vẫn kiểm soát được.

## Phạm vi

- GĐ0: khung extension MV3 (đã xong).
- GĐ1: quy tắc auto-approve và giao diện cài đặt (đã xong).
- GĐ2: Kiểm thử trên các trạng thái thẻ, tránh nhấn nhầm và ghi nhật ký (issue #1, đang mở — 23 test tự động xanh, còn kiểm chứng thủ công trên muse.ai thật).
- GĐ3: Đóng gói, tài liệu cài đặt và cập nhật khi giao diện muse.ai thay đổi (issue #2, đang mở — đóng gói/phát hành v1.0.1 đã có, còn cài thử Cốc Cốc và theo dõi giao diện).

## Ngoài phạm vi

Không thu thập dữ liệu người dùng, không tự phê duyệt ngoài quy tắc đã bật.

## Tiêu chí thành công

Bấm đúng thẻ được phép, có công tắc tắt nhanh, không gửi dữ liệu ra ngoài.
