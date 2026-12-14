# Phòng Thu Giọng Nghệ An — Tạo File Âm Thanh Thuyết Minh Slide

Ứng dụng web hỗ trợ tạo bộ file âm thanh thuyết minh đồng nhất giọng học sinh lớp 6 người Nghệ An (Nam hoặc Nữ) cho từng trang slide thuyết trình, hỗ trợ thêm/xóa/đổi tên slide, nghe liên tục và tải `.WAV` / `.ZIP` trực tiếp về máy.

## Nguyên tắc hoạt động & quyền riêng tư

- **Không đăng nhập, không cơ sở dữ liệu, không thu thập dữ liệu người dùng**: Mọi nội dung slide, kịch bản và âm thanh chỉ nằm cục bộ trên trình duyệt của người dùng.
- **API Key do người dùng tự nhập**: Nhấn nút **Lấy API key** ngay trên giao diện để:
  1. Nhập Gemini API key sẵn có (chỉ lưu cục bộ trên trình duyệt để gọi trực tiếp Google Gemini TTS API).
  2. Hoặc mở Google AI Studio (`https://aistudio.google.com/apikey`) để tạo API key miễn phí.
 
## Tính năng chính

- **Hai nhân vật giọng Nghệ An khóa cố định:**
  - **Nữ học sinh lớp 6 (11–12 tuổi):** giọng thiếu niên nữ trong trẻo, sáng rõ, giữ nguyên ngữ điệu xứ Nghệ (thanh mẫu `Kore`).
  - **Nam học sinh lớp 6 (11–12 tuổi):** giọng thiếu niên nam trong trẻo, mộc mạc, giữ nguyên ngữ điệu xứ Nghệ (thanh mẫu `Puck`).
  - Khóa đồng nhất cao độ, âm sắc, tốc độ đọc tự nhiên và đọc nguyên văn từng chữ xuyên suốt tất cả các slide.
- **Quản lý dự án & danh sách slide linh hoạt:**
  - Đặt tên dự án (tự động dùng làm tên file `.ZIP` và `.WAV` khi xuất).
  - Thêm slide mới, đổi tên slide, chỉnh sửa lời thuyết minh, xóa slide, khởi tạo dự án mới trống hoặc khôi phục bộ slide mẫu.
  - Bộ lọc danh sách theo trạng thái (`Tất cả`, `Đã tạo`, `Chưa tạo`) và mục lục điều hướng nhanh.
- **Tạo âm thanh từng slide hoặc hàng loạt:**
  - Tạo riêng từng slide hoặc tạo hàng loạt những slide chưa tạo / đã đổi lời / đã đổi nhân vật giọng đọc, hỗ trợ dừng giữa chừng.
- **Nghe thử trực tiếp & kiểm tra đồng nhất:**
  - Hiển thị sóng âm thực tế trích xuất từ dữ liệu PCM `.WAV`, kéo/chọn vị trí phát, điều chỉnh tốc độ nghe thử (`0.9x`, `1.0x`, `1.1x`).
  - Trình phát liên tục qua toàn bộ các slide để kiểm tra sự liền mạch của giọng đọc.
- **Xuất file chuẩn cho PowerPoint / Canva:**
  - Tải lẻ từng file `.WAV` (24kHz · 16-bit Mono) theo đúng số thứ tự và tiêu đề slide.
  - Đóng gói tất cả file rời thành 1 file `.ZIP` kèm tệp kịch bản `Kich_Ban_Thuyet_Minh.txt`.
  - Ghép toàn bộ các slide thành 1 file `.WAV` duy nhất có khoảng nghỉ 1,2 giây giữa các trang.
- **Lưu tự động trên trình duyệt:**
  - Tên dự án, danh sách slide, lời thuyết minh và nhân vật đã chọn lưu trong `localStorage`; các file âm thanh `.WAV` đã tạo lưu trong `IndexedDB` của trình duyệt (không cần đăng nhập).

## Công nghệ sử dụng

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, JSZip
- **Backend:** Express (`server.ts`), `@google/genai` (mô hình `gemini-3.8-flash-tts`)


## Cấu trúc thư mục chính

```text
├── server.ts                  # Máy chủ Express: API tạo giọng nói (/api/tts/generate) & phục vụ ứng dụng
├── index.html                 # Trang HTML gốc và cấu hình font chữ
├── src/
│   ├── main.tsx               # Điểm khởi chạy React kèm ErrorBoundary bảo vệ giao diện
│   ├── App.tsx                # Giao diện phòng thu chính và luồng phát / tạo hàng loạt
│   ├── index.css              # Cấu hình Tailwind CSS và kiểu chữ
│   ├── data/slides.ts         # Định nghĩa hồ sơ giọng đọc, bộ slide mẫu và hàm tiện ích
│   ├── utils/
│   │   ├── audioStorage.ts    # Lưu trữ cục bộ localStorage & IndexedDB
│   │   └── wavUtils.ts        # Xử lý WAV PCM, vẽ sóng âm, ghép file WAV và nén ZIP
│   └── components/
│       ├── SlideAudioCard.tsx
│       ├── VoicePersonaSection.tsx
│       └── ExportAndPlaybackSection.tsx
├── .env.example               # Mẫu biến môi trường
└── package.json               # Danh sách thư viện và câu lệnh chạy
```

## Yêu cầu môi trường

- **Node.js** phiên bản 20 trở lên (khuyên dùng Node.js 22)
- Khóa **Gemini API** (`GEMINI_API_KEY`)

## Hướng dẫn cài đặt & chạy cục bộ

1. **Cài đặt thư viện:**
   ```bash
   npm install
   ```

2. **Cấu hình biến môi trường:**
   Tạo tệp `.env` từ tệp mẫu `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Mở `.env` và điền khóa API của bạn:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   ```

3. **Chạy ở chế độ phát triển (cổng 3000):**
   ```bash
   npm run dev
   ```
   Mở trình duyệt tại: `http://localhost:3000`

4. **Kiểm tra kiểu TypeScript:**
   ```bash
   npm run lint
   ```

5. **Đóng gói và chạy bản production:**
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## API máy chủ

| Phương thức | Đường dẫn | Mô tả |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Kiểm tra trạng thái hoạt động của máy chủ |
| `POST` | `/api/tts/generate` | Tạo file âm thanh `.WAV` cho 1 slide (`{ slideId, text, personaGender }`) |

## Bảo mật & Lưu ý khi đưa lên GitHub

- Khóa `GEMINI_API_KEY` chỉ được sử dụng phía máy chủ (`server.ts`), không bao giờ đưa xuống mã nguồn trình duyệt.
- Tệp `.gitignore` đã loại trừ sẵn `.env`, `node_modules/` và `dist/` để tránh làm lộ khóa bí mật khi đẩy mã nguồn lên GitHub.
- Khi triển khai lên máy chủ (Cloud Run, Render, Railway, VPS...), hãy cấu hình `GEMINI_API_KEY` trong mục biến môi trường (Environment Variables / Secrets) của nền tảng đó.

