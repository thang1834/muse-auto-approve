# 03 — Thiết kế muse-auto-approve

Theo mẫu LMS docs/03-design, rút gọn. Cập nhật: 20/12/2026 (giờ VN).

## Popup và cài đặt

- Công tắc bật/tắt toàn cục rõ ràng, trạng thái hiện tại dễ thấy.
- Danh sách quy tắc auto-approve: thêm/sửa/xóa, mặc định tắt quy tắc rủi ro.
- Giao diện Anh/Việt, theo ngôn ngữ trình duyệt và đổi được trong Cài đặt (bản clean-room, không phải fork).

## Trên trang Muse

Chỉ bấm Allow khi thẻ khớp quy tắc đã bật; không che nội dung thẻ, không thay đổi giao diện Muse ngoài cần thiết.

## Nguyên tắc UX

Người dùng luôn tắt nhanh được; mọi quyết định tự động đều truy vết được về quy tắc đã bật.
