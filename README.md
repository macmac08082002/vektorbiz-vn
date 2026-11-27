# VektorBiz VN v2.0

Nền tảng FinTech & Legal-Tech B2B cho Freelancer, Agency và SME tại Việt Nam — live tại [https://biz.ecosy.pro/](https://biz.ecosy.pro/).

## Tính năng chính

1. **Tra cứu Mã số thuế Doanh nghiệp (Live Cục Thuế):** Truy vấn trực tiếp qua `api.vietqr.io`, sao chép định dạng hóa đơn VAT và chèn 1-click vào Báo giá hoặc Hợp đồng B2B (Bên A / Bên B).
2. **Studio Báo giá & Yêu cầu thanh toán VietQR A4:** Tính tự động VAT (0/5/8/10%), đọc số tiền bằng chữ tiếng Việt chuẩn xác, sinh mã VietQR NAPAS 247 động và xuất PDF A4 sạch sẽ.
3. **Studio Hợp đồng Dịch vụ & Biên bản Nghiệm thu B2B (v2.0):**
   - Chuẩn pháp lý Bộ luật Dân sự 91/2015/QH13 & Luật Thương mại 36/2005/QH11, Quốc hiệu tiêu ngữ hành chính VN, đầy đủ Điều 1–7 (Phạm vi bàn giao, Tiến độ & Nghiệm thu, Giá trị & Lịch thanh toán 1 hoặc 2 đợt, Chuyển giao IP sau thanh toán 100%, Bảo mật NDA, Phạt vi phạm & Bất khả kháng, Tranh chấp & Hiệu lực).
   - Chuyển đổi 1-chạm sang **Biên bản Nghiệm thu & Thanh lý Hợp đồng** kế thừa toàn bộ thông tin hai bên, hạng mục bàn giao và số tiền tất toán còn lại.
   - Tích hợp **VietQR NAPAS 247 live** ngay trên văn bản A4 theo từng đợt thanh toán (Đợt 1 Tạm ứng / Đợt 2 Tất toán / 100%).
   - Lưu hồ sơ Bên B mặc định vào `localStorage`, xuất/nhập bản nháp JSON và in/xuất PDF A4 tách biệt hoàn toàn.
4. **Tra cứu Hàng loạt & Xuất CSV chuẩn Excel UTF-8:** Truy vấn đồng thời nhiều MST và xuất file CSV không lỗi phông tiếng Việt.
5. **Tạo mã VietQR Cá nhân / Cửa hàng & Standee để bàn:** Miễn phí cho 50+ ngân hàng NAPAS 247.

## Kiểm thử, Cấp Pro Key & Triển khai

```bash
# Chạy kiểm thử toàn diện
python verify_vektorbiz.py

# Sinh Pro Key hợp lệ theo mã đơn hàng (khớp 100% checksum verifyProKey trong app.js)
python scripts/issue_pro_key.py --order VBZ4821 --json

# Triển khai lên Cloudflare Workers
npx wrangler deploy
```

## Hỗ trợ & Thanh toán Pro

- Email hỗ trợ chính thức: `support@ecosy.pro` / `lehongduc.08082002@gmail.com`
- Trang hỗ trợ: https://ecosy.pro/support
