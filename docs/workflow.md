# Quy trình làm việc — muse-auto-approve

Theo mẫu LMS engineering-workflow, rút gọn. Cập nhật: 20/12/2026 (giờ VN).

1. Chọn issue giai đoạn trên board #18 (https://github.com/users/thang1834/projects/18).
2. Chạy test theo docs/04-testing.md trước khi commit; test thủ công trên muse.ai trước mỗi bản phát hành.
3. Giữ quyền trình duyệt tối thiểu và không gửi dữ liệu ra ngoài (PRIVACY.md).
4. Commit nhỏ, thông điệp rõ (loại: mô tả). Thay đổi đi qua branch `claude/*` và PR; chỉ gộp khi CI xanh trên đúng head của PR, không xoá branch/file, không deploy/release nếu chưa có lệnh riêng.
5. Xong giai đoạn: đóng issue, cập nhật board, issue-catalog.md và CHANGELOG.md kèm ngày giờ VN.
6. Bookkeeping: workflow `.github/workflows/bookkeeping.yml` (chạy trên branch `claude/bookkeeping-*`) đối chiếu tiêu đề/trạng thái thật của issue #1/#2 vào issue-catalog.md, tạo PR, comment cập nhật lên issue, chờ CI xanh rồi mới gộp. Board #18 sync qua trình duyệt vì token workflow không có quyền Projects (repo này không có secret TU_DONG_HOA_PAT, workflow dùng GITHUB_TOKEN).
