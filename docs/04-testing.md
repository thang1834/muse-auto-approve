# 04 — Kiểm thử muse-auto-approve

Theo mẫu LMS docs/04-testing, rút gọn. Cập nhật: 18/12/2026 (giờ VN).

## Phạm vi test

- Nhận diện thẻ phê duyệt: khớp quy tắc thì bấm Allow, không khớp thì để nguyên.
- Công tắc tắt toàn cục: tắt là không bấm bất kỳ thẻ nào.
- Quyền riêng tư: không có request mạng ra ngoài muse.ai.
- Cài đặt: lưu/đọc quy tắc đúng sau khi tải lại trang.

## Cách chạy

Chạy test trong `tests/` trước mỗi commit; test thủ công trên muse.ai trước mỗi bản phát hành (GĐ2).

## Tiêu chí đạt

Không bấm nhầm thẻ ngoài quy tắc, tắt nhanh được, không gửi dữ liệu ra ngoài.
