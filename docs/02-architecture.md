# 02 — Kiến trúc muse-auto-approve

Theo mẫu LMS docs/02-architecture, rút gọn. Cập nhật: 18/12/2026 (giờ VN).

## Thành phần

- `manifest.json`: khai báo extension MV3, quyền tối thiểu.
- `src/`: content script nhận diện thẻ phê duyệt và áp quy tắc.
- `ui/`: trang cài đặt quy tắc và công tắc bật/tắt.
- `tests/`, `scripts/`: kiểm thử và đóng gói.

## Luồng chính

Thẻ phê duyệt xuất hiện trên muse.ai → đối chiếu quy tắc người dùng bật → bấm Allow hoặc để nguyên cho người dùng.

## Nguyên tắc

- Chạy hoàn toàn cục bộ; không gửi dữ liệu ra ngoài (xem PRIVACY.md).
- Mặc định thận trọng: không khớp quy tắc thì không bấm.
- Quyền trình duyệt giới hạn ở muse.ai.
