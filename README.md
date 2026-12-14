# Phòng Thu Giọng Nghệ An — Tạo File Âm Thanh Thuyết Minh Slide

Ứng dụng web hỗ trợ tạo bộ file âm thanh thuyết minh đồng nhất giọng học sinh lớp 6 người Nghệ An (Nam hoặc Nữ) cho từng trang slide thuyết trình, hỗ trợ thêm/xóa/đổi tên slide, nghe liên tục và tải `.WAV` / `.ZIP` trực tiếp về máy.

## Nguyên tắc hoạt động & quyền riêng tư

- **Không đăng nhập, không cơ sở dữ liệu, không thu thập dữ liệu người dùng**: Mọi nội dung slide, kịch bản và âm thanh chỉ nằm cục bộ trên trình duyệt của người dùng.
- **API Key do người dùng tự nhập**: Nhấn nút **Lấy API key** ngay trên giao diện để:
  1. Nhập Gemini API key sẵn có (chỉ lưu cục bộ trên trình duyệt để gọi trực tiếp Google Gemini TTS API).
  2. Hoặc mở Google AI Studio (`https://aistudio.google.com/apikey`) để tạo API key miễn phí.

## Đưa lên GitHub & xuất bản link web (GitHub Pages)

1. Tạo repository mới trên GitHub (ví dụ `phong-thu-giong-nghe-an`), sau đó đẩy mã nguồn lên nhánh `main`:
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/<TEN_REPO>.git
   git push -u origin main
   ```

2. Bật **GitHub Pages** trong repository:
   - Vào **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**.
   - Workflow `.github/workflows/deploy-pages.yml` sẽ tự động build và phát hành link web tại:
     `https://<TEN_GITHUB_CUA_BAN>.github.io/<TEN_REPO>/`
   - Người dùng chỉ cần mở link, nhập API key và sử dụng ngay mà không cần cấu hình Firebase hay OAuth.

## Hướng dẫn chạy cục bộ

1. Cài đặt thư viện:
   ```bash
   npm install --legacy-peer-deps
   ```

2. Khởi chạy ở chế độ phát triển (cổng 3000):
   ```bash
   npm run dev
   ```
   Truy cập: `http://localhost:3000`

3. Đóng gói bản production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Lưu ý bảo mật

- Tệp `.gitignore` đã loại trừ `.env*`, `node_modules/` và `dist/` để không làm lộ khóa API khi đẩy mã nguồn lên GitHub.
