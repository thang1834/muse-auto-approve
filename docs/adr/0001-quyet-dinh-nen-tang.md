# ADR 0001 — Chạy cục bộ, chỉ bấm khi khớp quy tắc người dùng bật

- Ngày: 18/12/2026 (giờ VN)
- Trạng thái: Đã chấp nhận

## Bối cảnh

Tự động phê duyệt có rủi ro bấm nhầm thẻ người dùng không muốn duyệt.

## Quyết định

Extension MV3 chạy hoàn toàn cục bộ, quyền giới hạn muse.ai, chỉ bấm Allow khi thẻ khớp quy tắc người dùng đã bật; không khớp thì để nguyên. Có công tắc tắt toàn cục.

## Hệ quả

Không thu thập dữ liệu, người dùng kiểm soát được; khi Muse đổi giao diện cần bảo trì ở GĐ3.
