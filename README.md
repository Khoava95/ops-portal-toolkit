# ⚡ Ops Portal Toolkit

Tampermonkey userscript tổng hợp **5 thao tác tự động** trên hệ thống quản lý ticket/phiếu nội bộ, thay thế hoàn toàn AutoHotkey bằng JavaScript thuần.

## 🎯 Vấn đề giải quyết

Khi xử lý hàng trăm phiếu/ticket mỗi ngày trên portal nội bộ (SPA React), thao tác thủ công lặp đi lặp lại gây:
- Mất 3-5 giây mỗi phiếu × 200 phiếu = **10-15 phút/ngày**
- Lỗi do click nhầm khi mệt
- Không pause/stop được khi cần

## ✨ Tính năng

| Phím tắt | Chức năng | Mô tả |
|---|---|---|
| `Alt+1` | Duyệt phiếu | Click Duyệt → Xác nhận tự động |
| `Alt+2` | Duyệt phiếu EF | Duyệt + điền lý do tự động |
| `Alt+3` | Tạo phiếu KPD | Paste clipboard → Lưu |
| `Alt+4` | Lấy link phiếu | Paste link + Tab N ô |
| `Alt+5` | Huỷ KXL (loop 50) | Xử lý hàng loạt, có pause/stop |
| `Alt+P` | Pause/Resume | Tạm dừng loop |
| `Alt+S` | Stop | Dừng khẩn cấp |
| `Alt+H` | Help | Hiện bảng phím tắt |

## 🛠️ Kỹ thuật nổi bật

- **MutationObserver** thay `sleep()` cứng — chờ element thật xuất hiện, không lỗi khi mạng lag
- **Native setter + dispatch event** — React/Vue nhận state change đúng cách
- **Loop có state machine** — pause/resume/cancel an toàn
- **Toast UI** — feedback trực quan góc phải dưới

## 📦 Cài đặt

1. Cài extension [Tampermonkey](https://www.tampermonkey.net/)
2. Copy nội dung file `ops-portal-toolkit.user.js`
3. Mở Tampermonkey → Create new script → Paste → Save
4. Sửa `@match` thành URL portal của bạn
5. Sửa `SELECTORS` theo DOM thực tế (F12 → Copy selector)

## ⚙️ Cấu hình

Mở file, sửa object `SELECTORS` ở đầu:

```javascript
const SELECTORS = {
  duyetPhieu: {
    btnDuyet: 'button.btn-approve',    // ← thay selector thật
    btnXacNhan: 'button.btn-confirm',  // ← thay selector thật
  },
  // ...
};
```

## 📄 License

MIT
