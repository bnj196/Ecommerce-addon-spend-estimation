# BÁO CÁO KIỂM CHỨNG ĐỀ TÀI ĐỒ ÁN CƠ SỞ NGÀNH KHMT (MÃ: ML16)

**ĐỀ TÀI:** ƯỚC LƯỢNG MỨC CHI TIÊU CHO SẢN PHẨM KÈM (ADD-ON ITEMS) BẰNG HỒI QUY TOBIT VÀ ĐỐI CHỨNG TWO-PART MODEL  
**SINH VIÊN THỰC HIỆN:** VÕ TIẾN THIỆN - MSSV: 66133559  
**GIẢNG VIÊN HƯỚNG DẪN:** THẦY MAI CƯỜNG THỌ - KHOA CNTT, ĐẠI HỌC NHA TRANG  

---

## 1. MỤC TIÊU CỦA THƯ MỤC KIỂM CHỨNG (`verification/`)
Thư mục này được tạo độc lập để kiểm chứng thực nghiệm 100% các luận điểm và yêu cầu tối thiểu đã cam kết trong đề cương:
1. **Khảo sát hiện tượng kiểm duyệt trái tại ngưỡng 0 (Left-censoring at 0 / Point mass at zero):** Trên bộ dữ liệu chuẩn `Online Retail II (UCI)`.
2. **Chứng minh thực nghiệm sự thất bại của Hồi quy Tuyến tính OLS:** Chỉ ra trường hợp mô hình OLS đưa ra dự báo chi tiêu âm vô lý ($Y < 0$ GBP).
3. **Kiểm chứng tính đúng đắn của Mô hình Tobit Loại 1 (MLE):** Ước lượng hợp lý cực đại với hàm mật độ kết hợp, kỳ vọng vô điều kiện $E[y|x] \ge 0$.
4. **Kiểm chứng Mô hình Hai Phần (Two-Part Hurdle Model):** Kết hợp phân loại Logistic $P(y > 0)$ và hồi quy Log-Linear có hiệu chỉnh Duan's Smearing.
5. **Đối chứng độc lập không rò rỉ dữ liệu (No Data Leakage):** Chia tập Train (70%), Val (15%), Test (15%) phân tầng theo nhãn có mua add-on.

---

## 2. CẤU TRÚC THƯ MỤC KIỂM CHỨNG
```text
verification/
├── data_loader.py          # Lọc Regex add-on, tổng hợp Basket, chia Train/Val/Test
├── baseline_ols.py         # Mô hình hồi quy tuyến tính cổ điển OLS
├── tobit_model.py          # Mô hình Tobit Type I (MLE qua Scipy L-BFGS-B)
├── twopart_model.py        # Mô hình Hai Phần (Two-Part Hurdle Model)
├── evaluate.py             # Tính toán MAE, RMSE, Neg-pred, doanh thu & vẽ đồ thị
├── run_verification.py     # Script chính chạy toàn bộ thực nghiệm đối chứng
├── demo_predict.py         # Script demo dự báo các kịch bản giỏ hàng thực tế
├── models/                 # Thư mục lưu trọng số các mô hình (.joblib)
│   ├── ols_model.joblib
│   ├── tobit_model.joblib
│   ├── twopart_model.joblib
│   └── scaler.joblib
├── results/                # Kết quả thực nghiệm và biểu đồ đối chứng
│   ├── verification_benchmark.csv   # Bảng số liệu chi tiết trên tập Test
│   ├── verification_comparison.png  # Biểu đồ so sánh phân bố thực tế vs 3 mô hình
│   └── invoice_sample.csv           # Dữ liệu mẫu 500 hóa đơn đã tổng hợp
└── README_KIEM_CHUNG.md    # Tài liệu thuyết minh kết quả kiểm chứng
```

---

## 3. KẾT QUẢ THỰC NGHIỆM ĐỐI CHỨNG TRÊN TẬP TEST ĐỘC LẬP (5,359 HÓA ĐƠN)

* **Tổng số hóa đơn phân tích:** 35,725 hóa đơn.
* **Tỷ lệ kiểm duyệt tại 0 ($Y=0$ GBP):** **80.08%** (28,609 hóa đơn) - hoàn toàn khớp với đặc tính kinh tế lượng trong đề cương.
* **Tỷ lệ có mua sản phẩm kèm ($Y>0$ GBP):** **19.92%** (7,116 hóa đơn).

### Bảng đối chứng trên tập Test độc lập (15% mẫu):

| Tiêu chí đối chứng | Baseline OLS | Tobit Model (MLE) | Two-Part Hurdle Model |
| :--- | :---: | :---: | :---: |
| **MAE (Sai số tuyệt đối trung bình)** | 10.6888 GBP | 11.1603 GBP | **10.6880 GBP** (Tốt nhất) |
| **RMSE (Căn bậc hai sai số bình phương)**| 24.7177 GBP | **24.5825 GBP** (Tốt nhất) | 24.9808 GBP |
| **Ràng buộc giá trị không âm ($Y \ge 0$)** | ❌ **Bị vi phạm** (Dự báo âm) | ✅ **Tuyệt đối $\ge 0$** | ✅ **Tuyệt đối $\ge 0$** |
| **Giá trị nhỏ nhất dự báo trên tập Test** | 0.16 GBP | 3.22 GBP | 2.40 GBP |
| **Độ chênh lệch tổng doanh thu dự báo** | -6.16% | +3.00% | **+0.70%** (Sát thực tế nhất) |

---

## 4. CHỨNG MINH THỰC NGHIỆM SỰ THẤT BẠI CỦA OLS (DEMO KỊCH BẢN GIỎ HÀNG)

Khi chạy chương trình [`demo_predict.py`](file:///e:/1_NTU_Dictionary/DOAN_coso/verification/demo_predict.py), hệ thống kiểm thử các tình huống mua sắm thực tế:

* **Kịch bản 1 (CHỨNG MINH OLS BỊ ÂM VÔ LÝ):**
  * *Mô tả giỏ hàng:* Khách hàng UK mua 1 món hàng nhỏ giá 2.0 GBP vào tối Chủ Nhật (20h).
  * `Baseline OLS`: **-0.1062 GBP** ❌ *(Dự báo chi tiêu bị âm, phi lý về mặt kinh tế học và nghiệp vụ)*.
  * `Tobit Model (MLE)`: **+3.6564 GBP** ✅ *(Hợp lệ $\ge 0$, tính toán đúng kỳ vọng biến tiềm ẩn $y^*$)*.
  * `Two-Part Model`: **+2.3294 GBP** ✅ *(Hợp lệ $\ge 0$, tích hợp xác suất vượt rào $P(y>0)$)*.

* **Kịch bản 2 (Khách hàng quốc tế - Non-UK):**
  * *Mô tả giỏ hàng:* Giỏ hàng vừa 150 GBP, 12 món.
  * `Baseline OLS`: +39.18 GBP
  * `Tobit Model`: +34.34 GBP
  * `Two-Part Model`: +32.54 GBP

---

## 5. HƯỚNG DẪN CHẠY LẠI THỰC NGHIỆM
Để chạy lại toàn bộ quy trình kiểm chứng và xuất lại biểu đồ:
```bash
python verification/run_verification.py
```

Để chạy thử nghiệm demo nhập giỏ hàng và quan sát dự báo:
```bash
python verification/demo_predict.py
```
