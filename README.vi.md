# Muse Auto Approve

<p align="center"><a href="README.md">English</a></p>

Muse Auto Approve là tiện ích Chrome tự bấm **Cho phép** hoặc **Luôn cho phép** trên thẻ phê duyệt của muse.ai, để tác vụ của bạn chạy tiếp thay vì treo chờ bạn bấm — nhất là tác vụ chạy theo lịch. Bạn quyết định nó được duyệt tới đâu: chỉ những site, hành động và chat bạn tin cậy, hoặc mọi thứ.

Khi thẻ có lựa chọn "Luôn cho phép" chỉ áp dụng cho một site, tiện ích ưu tiên chọn lựa chọn đó để site ấy không hỏi lại nữa.

> **Công cụ không chính thức.** Tiện ích này không liên quan tới Meta hay muse.ai.
>
> **Cảnh báo:** tự động duyệt là bỏ qua bước kiểm tra của con người đứng giữa trợ lý và các website, tin nhắn, bài đăng mà nó muốn chạm tới. Chỉ bật khi bạn thoải mái với đánh đổi đó, và giữ luật tin cậy càng hẹp càng tốt.

Phiên bản hiện tại: **1.0.1**. Mã nguồn: https://github.com/thang1834/muse-auto-approve

## Cài đặt

### Script cài đặt

macOS / Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/thang1834/muse-auto-approve/main/install.sh | bash
```

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/thang1834/muse-auto-approve/main/install.ps1 | iex
```

Script tải bản phát hành mới nhất (`muse-auto-approve.zip`) về `~/muse-auto-approve` (`%USERPROFILE%\muse-auto-approve` trên Windows), giải nén tại đó, mở trang extensions của trình duyệt và chép đường dẫn thư mục vào clipboard. Trình duyệt không cho script tự cài tiện ích, nên bạn vẫn tự làm nốt các bước cuối:

1. Bật **Developer mode** (chế độ nhà phát triển) trên trang extensions.
2. Bấm **Load unpacked** và dán đường dẫn thư mục đã chép vào hộp chọn thư mục.
3. Tải lại các tab muse.ai đang mở, rồi ghim biểu tượng tiện ích từ menu mảnh ghép.

Chạy lại cùng lệnh để cập nhật lên bản mới; cài đặt của bạn được giữ nguyên. Sau khi cập nhật, bấm biểu tượng tải lại trên thẻ tiện ích.

### Cài tay

1. Tải file zip phát hành từ https://github.com/thang1834/muse-auto-approve/releases, hoặc clone repo:
   ```bash
   git clone https://github.com/thang1834/muse-auto-approve.git
   ```
   Nếu tải file zip, giải nén trước.
2. Mở `chrome://extensions` (Cốc Cốc: `coccoc://extensions`) và bật **Developer mode**.
3. Bấm **Load unpacked** và chọn thư mục chứa `manifest.json`.
4. Tải lại các tab muse.ai đang mở và ghim biểu tượng tiện ích để nhìn thấy số báo trên đó.

Chỉ cài một bản. Chạy hai bản cùng lúc khiến cả hai cùng phản ứng với một thẻ phê duyệt.

Giao diện có tiếng Anh và tiếng Việt, mặc định theo ngôn ngữ trình duyệt; bạn đổi được trong Cài đặt.

## Chế độ và luật tin cậy

Lần đầu cài, trang chào hỏi bạn chọn chế độ:

- **Chỉ mục tin cậy** (khuyên dùng, và là mặc định): site, hành động hoặc chat mà tiện ích chưa từng thấy sẽ chờ bạn. Biểu tượng trên thanh công cụ hiện số đỏ bằng số yêu cầu đang chờ.
- **Cho phép mọi thứ**: mọi yêu cầu mở website đều được duyệt. Thẻ hành động — đăng bài, gửi tin nhắn và những việc tương tự không rút lại được — vẫn chờ, trừ khi bạn bật **Gồm cả hành động** trong Cài đặt.

Ở chế độ chỉ mục tin cậy, khi số báo xuất hiện, mở popup và chọn phạm vi tin cậy cho yêu cầu đang chờ:

- **Site này, từ mọi chat** — duyệt website này bất kể chat nào yêu cầu.
- **Site này, chỉ từ chat này** — chỉ duyệt website này khi chat này yêu cầu.
- **Hành động này, từ mọi chat / chỉ từ chat này** — với thẻ hành động, niềm tin được lưu theo loại quyền (ví dụ gửi email), nên cùng một loại hành động được nhận ra ngay cả khi chữ trên thẻ khác đi. Thẻ tải file qua trình duyệt gắn với site đích, nên tin cậy một lần tải chỉ áp dụng cho việc tải lên site đó.
- **Mọi thứ từ chat này** — duyệt mọi yêu cầu của chat này, kể cả hành động. Chỉ dành cho tác vụ theo lịch mà bạn chắc chắn.
- **Chỉ lần này** — duyệt đúng thẻ này và không ghi nhớ gì.

Thẻ đang chờ được bấm ngay, và các thẻ sau khớp với luật đã lưu sẽ tự động được duyệt. Trong Cài đặt, bạn xem lại mọi luật, giới hạn một site hoặc hành động theo chat nhất định, tạm dừng một luật mà không xóa, đọc log hoạt động, và xuất/nhập cài đặt thành file.

Phê duyệt đến từ chat khác hoặc tác vụ theo lịch sẽ được mở ra cho bạn (qua banner xem lại hoặc panel phê duyệt) rồi xử lý theo cùng các luật. Phải có một tab muse.ai đang mở thì mọi thứ mới hoạt động; không có tab nào mở thì không gì được duyệt.

## Quy tắc an toàn

Các giới hạn này áp dụng ở mọi chế độ và không tắt được:

- **Thẻ thanh toán và mua hàng không bao giờ tự động duyệt.** Nếu thẻ tiêu tiền, popup chỉ đưa lựa chọn "Chỉ lần này" để bạn tự bấm.
- **"Luôn cho phép" chỉ được chọn khi nó áp dụng cho một site.** Các lựa chọn rộng hơn — mọi hành động của một connector, toàn bộ quyền truy cập web cho một tác vụ — không bao giờ được chọn tự động; tiện ích bấm Cho phép một lần thay vào đó, hoặc không bấm gì nếu không có nút đó.
- **Chỉ bấm vào thẻ phê duyệt.** Các nút ở nơi khác trên trang được để yên, và hộp thoại không liên quan (như xác nhận xóa) bị bỏ qua.
- **Khi không chắc, nó chờ.** Nếu dữ liệu phê duyệt của một thẻ không đọc sạch được, hoặc hai lần đọc cùng một thẻ cho kết quả mâu thuẫn, tiện ích không đoán: thẻ ở lại chờ bạn.
- **Không bấm trùng.** Cùng một phê duyệt không bao giờ bị bấm hai lần, kể cả khi nó hiện cả trong chat lẫn panel bên phải, và thẻ gộp nhiều mục được duyệt từng mục một.

## Quyền riêng tư

Tiện ích không có máy chủ và không tự gửi yêu cầu mạng nào. Quyền duy nhất của nó là `storage`, và content script chỉ chạy trên các trang muse.ai.

- Cài đặt và danh sách tin cậy nằm trong `chrome.storage.sync`, nên Chrome đồng bộ chúng giữa các trình duyệt đã đăng nhập của chính bạn qua tài khoản Google.
- Log hoạt động (200 thẻ phê duyệt gần nhất) nằm trong `chrome.storage.local` trên máy của bạn và xóa được bất cứ lúc nào.
- Xuất cài đặt tạo một file trên máy của bạn; không có gì được tải lên đâu cả.

Xem [PRIVACY.md](PRIVACY.md) để đọc chính sách đầy đủ.

## Phát triển

Tiện ích là JavaScript thuần, không có bước build: `manifest.json` ở gốc, logic trong `src/`, các trang trong `ui/`. Xem [docs/architecture.md](docs/architecture.md) để biết sơ đồ module, luồng dữ liệu, cấu trúc lưu trữ và các bất biến an toàn.

Chạy test:

```bash
node --test tests/*.test.js
```

Đóng gói zip phát hành vào `dist/`:

```bash
bash scripts/pack.sh
```

Lệnh này ghi `dist/muse-auto-approve-<version>.zip` và `dist/muse-auto-approve.zip`, chỉ chứa `manifest.json`, `src/`, `ui/` và `icons/`.

Lịch sử phát hành ở [CHANGELOG.md](CHANGELOG.md); issue giai đoạn đang mở liệt kê ở [docs/issue-catalog.md](docs/issue-catalog.md) (GĐ2 kiểm thử trạng thái thẻ và GĐ3 đóng gói/tài liệu cài đặt/cập nhật khi giao diện đổi).

## Giấy phép

MIT. Xem [LICENSE](LICENSE).
