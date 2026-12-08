# TÀI LIỆU ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS)

**Hệ thống Quản lý Tài sản Cố định, Khấu hao & Điều chuyển Nội bộ — AssetPulse**
**Môn học:** WDP301 | **Phiên bản:** 1.1 (Tightened & Complete Specification)

---

## 1. ĐẶT TÊN DỰ ÁN (PROJECT NAMING)

- **Tên chính thức (dùng trên bìa SRS, SDS, báo cáo WDP301):**
  **AssetPulse — Fixed Asset, Depreciation & Internal Transfer Management System**
  _(Tiếng Việt: AssetPulse — Hệ thống Quản lý Tài sản Cố định, Khấu hao & Điều chuyển Nội bộ)_
- **Tên gọn / Thương hiệu sản phẩm (dùng trên UI, sidebar, demo):**
  **AssetPulse**
- **Tên định vị ngắn trên CV (1 dòng):**
  **AssetPulse: Fixed Asset, Depreciation & Transfer Management Platform**

---

## 2. TỔNG QUAN & NGUYÊN TẮC THIẾT KẾ CỐT LÕI

### 2.1. Mục tiêu hệ thống

Xây dựng nền tảng web quản lý toàn diện vòng đời tài sản cố định trong doanh nghiệp/tổ chức từ lúc tiếp nhận hồ sơ, cấp phát, điều chuyển nội bộ, thu hồi, bảo trì, tính khấu hao theo kỳ kế toán, kiểm kê đối soát chênh lệch cho đến thanh lý — đảm bảo minh bạch người chịu trách nhiệm, không trùng lặp thao tác và truy vết đầy đủ lịch sử biến động.

### 2.2. Bốn nguyên tắc chốt chặn "Không khe hở"

1. **Tách bạch hai lớp trạng thái & định danh khóa của Tài sản (`assets`):**
   - **`operational_status` (Trạng thái vật lý/vận hành):**
     - `AVAILABLE`: Sẵn sàng cấp phát (đang ở kho/chưa gắn người giữ cá nhân, bắt buộc `assignee_id == null`).
     - `IN_USE`: Đang sử dụng thực tế (gắn cá nhân `assignee_id != null` hoặc gắn vị trí phòng ban sử dụng cố định).
     - `UNDER_MAINTENANCE`: Đang bảo trì/sửa chữa.
     - `DISPOSED`: Đã thanh lý (trạng thái kết thúc vòng đời — **không thể đảo ngược**).
   - **`lock_state` (Cờ khóa luồng nghiệp vụ đang mở):**
     - `UNLOCKED`: Tự do, không có phiếu/đợt nghiệp vụ mở nào đang khóa (`locked_by_type == null`, `locked_by_id == null`).
     - `LOCKED_ALLOCATION`: Đang có phiếu cấp phát chưa kết thúc (`PENDING_APPROVAL` / `WAITING_HANDOVER` / `PENDING_RECEIPT`).
     - `LOCKED_TRANSFER`: Đang có phiếu điều chuyển, thu hồi hoặc báo hỏng chờ tiếp nhận (`PENDING_APPROVAL` / `IN_TRANSIT` / `DISPUTED` / `IN_PROGRESS`).
     - `LOCKED_ADJUSTMENT`: Đang có phiếu điều chỉnh nguyên giá / thông số khấu hao chờ duyệt (`PENDING_APPROVAL`).
     - `LOCKED_DISPOSAL`: Đang có phiếu thanh lý chờ duyệt (`PENDING_APPROVAL`) hoặc hồ sơ báo mất đang điều tra (`INVESTIGATING`).
     - `LOCKED_STOCKTAKE`: Đang nằm trong đợt kiểm kê đang mở (`IN_PROGRESS`).
   - **Truy vết khóa trực tiếp (`locked_by_type`, `locked_by_id`):** Mỗi khi `lock_state != UNLOCKED`, hệ thống lưu kèm loại phiếu và ID phiếu đang khóa để giao diện điều hướng thẳng tới chứng từ gây khóa và ngăn mở khóa nhầm từ luồng khác.
2. **Quy tắc khởi tạo nghiệp vụ:** Một tài sản chỉ được phép bắt đầu một luồng nghiệp vụ mới khi thỏa mãn đồng thời: đúng `operational_status` theo điều kiện của luồng đó và `lock_state == UNLOCKED`.
3. **Bất biến lịch sử (`AUDIT_LOG`):** Mọi thay đổi về người giữ, phòng ban, nguyên giá, thông số khấu hao, trạng thái vận hành đều phải đi qua phiếu giao dịch hợp lệ và sinh bản ghi `AUDIT_LOG` (lưu `actor_id`, `timestamp`, `action`, `reference_type`, `reference_id`, `old_value`, `new_value`, `reason`).
4. **Phân quyền kép (RBAC + Scope):** Kiểm tra đồng thời vai trò (`role`) và phạm vi dữ liệu (`department_id` hoặc quyền sở hữu phiếu) ở cả tầng API và giao diện.

---

## 3. TÁC NHÂN HỆ THỐNG & PHÂN QUYỀN (ACTORS & RBAC)

Hệ thống gồm 4 Actor chính:

### 3.1. Nhân viên / Người giữ tài sản (`EMPLOYEE` / `CUSTODIAN`)

- **Xem tài sản cá nhân:** Xem danh sách tài sản đang được cấp cho bản thân, trạng thái hiện tại, ngày bàn giao và lịch sử liên quan.
- **Gửi yêu cầu cấp phát:** Đề xuất xin cấp tài sản **theo loại thiết bị (`category_id`)** kèm lý do (không tự khóa mã tài sản cụ thể khi chưa được duyệt).
- **Xác nhận bàn giao:** Bấm xác nhận khi nhận tài sản thực tế, ghi nhận tình trạng ngoại quan lúc nhận.
- **Trả tài sản / Báo hỏng / Báo mất:** Lập phiếu trả tài sản (khi nghỉ việc, đổi vai trò), gửi phiếu báo hỏng cần bảo trì hoặc lập biên bản báo mất tài sản đang giữ.

### 3.2. Trưởng phòng / Quản lý đơn vị (`DEPT_MANAGER`)

- **Quản lý tài sản thuộc phòng ban:** Xem toàn bộ tài sản đang đặt tại phòng hoặc do nhân sự thuộc phòng mình quản lý kèm giá trị & tình trạng.
- **Phê duyệt cấp phát / điều chuyển cấp phòng:** Duyệt hoặc từ chối (bắt buộc nhập lý do khi từ chối) yêu cầu cấp phát cho nhân sự phòng mình, duyệt cho chuyển đi hoặc xác nhận tiếp nhận tài sản điều chuyển về kho phòng mình.
- **Đề xuất điều chuyển / bảo trì / thanh lý:** Khởi tạo phiếu điều chuyển nội bộ, gửi yêu cầu bảo trì hoặc đề xuất thanh lý tài sản thuộc phòng.
- **Theo dõi kiểm kê & báo cáo đơn vị:** Xem tiến độ, kết quả đối soát chênh lệch và báo cáo tài sản trong phạm vi phòng ban mình.

### 3.3. Chuyên viên quản lý tài sản / Kế toán tài sản (`ASSET_MANAGER` / `ACCOUNTANT`)

- **Quản trị hồ sơ tài sản cố định:** Tạo mới, cập nhật hồ sơ tài sản (mã định danh, loại, nguyên giá, thời gian & phương pháp khấu hao, vị trí); khóa sửa trực tiếp các trường tài chính khi đã phát sinh biến động/khấu hao.
- **Điều phối cấp phát, điều chuyển & thu hồi:** Duyệt tổng thể, gán mã tài sản cụ thể cho yêu cầu cấp phát, xuất biên bản bàn giao, xử lý phiếu tranh chấp (`DISPUTED`), thu hồi tài sản và phân loại kết quả sau thu hồi (nhập kho dùng tiếp / đưa đi bảo trì / đề xuất thanh lý).
- **Quản lý bảo trì, điều chỉnh giá trị & thanh lý:** Tiếp nhận phiếu báo hỏng, thực hiện sửa chữa, cập nhật chi phí & trạng thái sau sửa; lập phiếu điều chỉnh nguyên giá/thông số khấu hao; lập hồ sơ thanh lý hoặc xử lý hồ sơ mất tài sản.
- **Chạy & chốt khấu hao theo kỳ:** Tạo bảng tính khấu hao theo tháng (`YYYY-MM`), rà soát/làm mới bản nháp (`DRAFT`) và chốt sổ kỳ (`POSTED`).
- **Tổ chức kiểm kê & xuất báo cáo:** Tạo đợt kiểm kê, chụp snapshot, chốt kiểm kê, xử lý tự động các phiếu chênh lệch và xem/xuất báo cáo, nhật ký biến động (`Audit Log`).

### 3.4. Quản trị viên hệ thống (`SYSTEM_ADMIN`)

- **Quản trị người dùng & phân quyền:** Tạo/khóa/mở khóa tài khoản, gán vai trò (RBAC) và gán nhân sự vào phòng ban/chi nhánh.
- **Quản trị danh mục nền tảng:** Quản lý cơ cấu phòng ban/vị trí, danh mục loại tài sản, quy tắc khấu hao và cấu hình hệ thống.
- **Phê duyệt cấp cao:** Duyệt các phiếu thanh lý, điều chỉnh giá trị/khấu hao hoặc xác nhận xử lý mất tài sản theo chính sách.
- **Giám sát toàn hệ thống:** Xem toàn bộ nhật ký hệ thống / `Audit Log` để kiểm soát rủi ro.

### 3.5. Ma trận phân quyền tóm tắt

| Phân hệ / Nghiệp vụ              | `EMPLOYEE`                     | `DEPT_MANAGER`        | `ASSET_MANAGER`          | `SYSTEM_ADMIN` |
| :------------------------------- | :----------------------------- | :-------------------- | :----------------------- | :------------- |
| Xem danh sách & chi tiết tài sản | Của bản thân                   | Thuộc phòng ban       | Toàn hệ thống            | Toàn hệ thống  |
| Tạo / Sửa hồ sơ tài sản cố định  | —                              | —                     | Tạo / Sửa                | Xem / Cấu hình |
| Yêu cầu cấp phát & Xác nhận nhận | Yêu cầu (theo loại) & Xác nhận | Duyệt cấp phòng       | Gán mã, Duyệt & Bàn giao | Xem            |
| Điều chuyển nội bộ               | —                              | Đề xuất & Duyệt phòng | Duyệt & Điều phối        | Xem            |
| Thu hồi & Báo hỏng / Bảo trì     | Trả / Báo hỏng                 | Đề xuất / Xem         | Tiếp nhận & Xử lý        | Xem            |
| Thanh lý & Báo mất tài sản       | Báo mất                        | Đề xuất / Xác nhận    | Lập phiếu / Rà soát      | Phê duyệt cuối |
| Tính & chốt khấu hao theo kỳ     | —                              | —                     | Chạy, Sửa nháp & Chốt kỳ | Xem            |
| Điều chỉnh nguyên giá / Khấu hao | —                              | —                     | Lập phiếu                | Phê duyệt      |
| Kiểm kê & Đối soát chênh lệch    | —                              | Tham gia / Xem phòng  | Tạo, Kiểm kê & Chốt      | Xem            |
| Báo cáo tổng hợp & Audit Log     | —                              | Phạm vi phòng ban     | Toàn hệ thống            | Toàn hệ thống  |
| Quản trị User, Role & Danh mục   | —                              | —                     | —                        | Toàn quyền     |

---

## 4. ĐẶC TẢ CHI TIẾT 11 LUỒNG NGHIỆP VỤ (BUSINESS WORKFLOWS)

### Luồng 1: Tạo & Quản Lý Hồ Sơ Tài Sản (`FLOW-AST`)

- **Pre-conditions:** Người dùng đăng nhập với vai trò `ASSET_MANAGER` hoặc `SYSTEM_ADMIN`.
- **Luồng chuẩn:**
  1. Mở form Tạo tài sản mới, nhập: `asset_code` (duy nhất), `name`, `category_id`, `serial_number` (tùy chọn), `department_id`, `location`, `original_cost`, `salvage_value`, `purchase_date`, `depreciation_start_date`, `useful_life_months`, `depreciation_method` (`STRAIGHT_LINE`).
  2. Hệ thống kiểm tra hợp lệ:
     - `asset_code` không rỗng và duy nhất trên toàn hệ thống.
     - `serial_number` (nếu nhập) không trùng với tài sản khác.
     - `original_cost > 0`, `salvage_value >= 0` và `salvage_value < original_cost`.
     - `useful_life_months >= 1` (số nguyên).
     - `depreciation_start_date >= purchase_date`.
  3. Tính sẵn `monthly_depreciation = (original_cost - salvage_value) / useful_life_months`, khởi tạo `accumulated_depreciation = 0`, `current_nbv = original_cost`, `assignee_id = null`.
  4. Lưu tài sản với `operational_status = AVAILABLE`, `lock_state = UNLOCKED` và ghi `AUDIT_LOG` (`ASSET_CREATED`).
- **Chốt chặn & Edge Cases:**
  - Trùng `asset_code` hoặc `serial_number` -> chặn lưu, báo lỗi ngay tại trường nhập.
  - Khi tài sản đã có ít nhất 1 kỳ khấu hao `POSTED` hoặc đã phát sinh điều chuyển/thanh lý -> khóa sửa trực tiếp `original_cost`, `salvage_value`, `useful_life_months`, `depreciation_start_date` trên form cập nhật thông thường (bắt buộc đi qua `FLOW-ADJ`).

---

### Luồng 2: Cấp Phát Tài Sản Cho Nhân Sự / Phòng Ban (`FLOW-ALC`)

- **Pre-conditions:**
  - Nhánh A (`EMPLOYEE` tự yêu cầu): Nhân sự đang hoạt động (`is_active == true`).
  - Nhánh B (`ASSET_MANAGER` lập phiếu cấp trực tiếp): Tài sản được chọn có `operational_status == AVAILABLE` và `lock_state == UNLOCKED`.
- **Luồng chuẩn:**
  1. **Khởi tạo phiếu cấp phát:**
     - _Nhánh A (`EMPLOYEE` yêu cầu):_ Chọn loại tài sản cần xin (`category_id`), phòng ban nhận (`target_department_id`), ngày dự kiến nhận, lý do. Hệ thống tạo phiếu ở trạng thái `PENDING_APPROVAL` với `asset_id = null` (**chưa khóa tài sản cụ thể nào**).
     - _Nhánh B (`ASSET_MANAGER` lập trực tiếp):_ Chọn đích danh `asset_id` (`AVAILABLE` + `UNLOCKED`), người nhận (`assignee_id`), phòng ban nhận (`target_department_id`). Hệ thống khóa ngay `lock_state = LOCKED_ALLOCATION` và tạo phiếu `PENDING_APPROVAL` (hoặc chuyển thẳng `WAITING_HANDOVER` nếu người tạo có quyền duyệt).
  2. **Phê duyệt (`DEPT_MANAGER` và/hoặc `ASSET_MANAGER`):**
     - **Approve:** Nếu phiếu đang ở Nhánh A (`asset_id == null`), `ASSET_MANAGER` bắt buộc chọn một `asset_id` cụ thể thuộc đúng `category_id` đang `AVAILABLE` và `UNLOCKED`. Hệ thống cập nhật `lock_state = LOCKED_ALLOCATION`, chuyển phiếu sang `WAITING_HANDOVER` (tài sản giữ `operational_status = AVAILABLE`).
     - **Reject:** Bắt buộc nhập `reject_reason`; phiếu chuyển sang `REJECTED`; nếu tài sản đã bị khóa thì trả về `lock_state = UNLOCKED`.
  3. **Bàn giao & xác nhận nhận:**
     - `ASSET_MANAGER` xuất giao thực tế -> phiếu chuyển sang `PENDING_RECEIPT`.
     - `EMPLOYEE` (`assignee_id`) bấm **Xác nhận đã nhận** (kèm xác nhận tình trạng ngoại quan lúc nhận).
     - Hệ thống cập nhật `assignee_id`, `department_id = target_department_id`, chuyển `operational_status = IN_USE`, `lock_state = UNLOCKED`, phiếu sang `COMPLETED`, ghi `AUDIT_LOG` (`ASSET_ALLOCATED`).
- **Chốt chặn & Edge Cases:**
  - Hai phiếu cùng chọn 1 tài sản `AVAILABLE` lúc gán mã: phiếu xác nhận sau bị chặn ngay tại tầng transaction vì tài sản đã chuyển sang `LOCKED_ALLOCATION`.
  - Phiếu bị hủy (`CANCELLED`) hoặc từ chối (`REJECTED`) ở bất kỳ bước nào trước `COMPLETED` -> giải phóng `lock_state = UNLOCKED` (nếu đã gán `asset_id`).
  - Chưa xác nhận bàn giao -> tài sản chưa chuyển sang `IN_USE`.

---

### Luồng 3: Điều Chuyển Nội Bộ Tài Sản (`FLOW-TRF`)

- **Pre-conditions:** Tài sản có `operational_status` thuộc `{IN_USE, AVAILABLE}` và `lock_state == UNLOCKED`.
- **Luồng chuẩn:**
  1. `DEPT_MANAGER` hoặc `ASSET_MANAGER` lập phiếu điều chuyển: chọn tài sản, phòng ban đích (`to_department_id`), người giữ mới (`to_assignee_id` — có thể để trống `null` nếu chuyển về kho/điểm tập kết phòng đích), lý do điều chuyển, ngày hiệu lực.
  2. Kiểm tra điều kiện:
     - `to_department_id != current_department_id` HOẶC `to_assignee_id != current_assignee_id`.
     - Tài sản không `DISPOSED`, không `UNDER_MAINTENANCE` và `lock_state == UNLOCKED`.
  3. Đặt `lock_state = LOCKED_TRANSFER`, phiếu ở trạng thái `PENDING_APPROVAL`.
  4. **Phê duyệt 2 bước:**
     - **Bước 1:** Quản lý phòng ban nguồn (`from_dept_manager`) xác nhận cho chuyển đi.
     - **Bước 2:** Quản lý phòng ban đích (`to_dept_manager`) hoặc `ASSET_MANAGER` xác nhận tiếp nhận.
     - Khi đủ duyệt -> phiếu sang `IN_TRANSIT` (tài sản giữ nguyên `department_id` và `assignee_id` cũ cho tới khi nhận thực tế, `lock_state = LOCKED_TRANSFER`).
  5. **Xác nhận nhận tại đích:**
     - **Người có quyền bấm xác nhận nhận:** Chính `to_assignee_id` (nếu `to_assignee_id != null`), hoặc `to_dept_manager` / `ASSET_MANAGER` (nếu `to_assignee_id == null` — chuyển về kho phòng đích).
     - **Khớp tình trạng:** Cập nhật `department_id = to_department_id`, `assignee_id = to_assignee_id`, đặt `operational_status = IN_USE` (nếu `to_assignee_id != null`) hoặc `AVAILABLE` (nếu `to_assignee_id == null`), đặt `lock_state = UNLOCKED`, phiếu `COMPLETED`, ghi `AUDIT_LOG` (`ASSET_TRANSFERRED`).
     - **Sai lệch / hư hỏng / thiếu phụ kiện:** Chuyển phiếu sang `DISPUTED`, bắt buộc nhập biên bản bất thường, giữ `lock_state = LOCKED_TRANSFER` để `ASSET_MANAGER` đối soát và chốt phương án xử lý trước khi khép phiếu.
- **Chốt chặn & Edge Cases:**
  - Đang `LOCKED_TRANSFER` -> cấm tạo phiếu điều chuyển thứ 2, cấm cấp phát, cấm thanh lý.
  - Khi `REJECTED` hoặc `CANCELLED` -> trả `lock_state = UNLOCKED`, giữ nguyên chủ sở hữu/phòng ban cũ.

---

### Luồng 4: Thu Hồi & Bảo Trì / Sửa Chữa (`FLOW-MNT`)

- **Pre-conditions:** Tài sản chưa `DISPOSED` và `lock_state == UNLOCKED`.

#### Luồng 4A — Thu hồi tài sản (Asset Return)

1. `EMPLOYEE` lập phiếu trả thiết bị hoặc `ASSET_MANAGER` tạo phiếu thu hồi tài sản đang `IN_USE`.
2. Hệ thống đặt `lock_state = LOCKED_TRANSFER`, phiếu thu hồi `IN_PROGRESS`.
3. `ASSET_MANAGER` nghiệm thu tình trạng thực tế và chọn 1 trong 3 nhánh:
   - **Tình trạng tốt:** Xóa `assignee_id = null`, `operational_status = AVAILABLE`, `lock_state = UNLOCKED`, phiếu `COMPLETED`, ghi `AUDIT_LOG` (`ASSET_RETURNED`).
   - **Cần sửa chữa:** Xóa `assignee_id = null`, `lock_state = UNLOCKED`, đóng phiếu thu hồi `COMPLETED`, đồng thời tự động mở phiếu bảo trì (`IN_PROGRESS`) và chuyển `operational_status = UNDER_MAINTENANCE`.
   - **Hỏng nặng không sửa được:** Xóa `assignee_id = null`, đóng phiếu thu hồi `COMPLETED`, đồng thời chuyển tiếp sang lập phiếu thanh lý (`FLOW-DSP`) và đặt `lock_state = LOCKED_DISPOSAL`.

#### Luồng 4B — Báo hỏng & Bảo trì / Sửa chữa (Maintenance)

1. **Khởi tạo:**
   - _Nhánh 1 (`EMPLOYEE` hoặc `DEPT_MANAGER` báo hỏng):_ Chọn tài sản đang `IN_USE` hoặc `AVAILABLE` (`lock_state == UNLOCKED`), nhập mô tả sự cố. Hệ thống tạo phiếu bảo trì ở trạng thái `REPORTED` (`PENDING_APPROVAL`), giữ nguyên `operational_status` và đặt `lock_state = LOCKED_TRANSFER` để khóa điều chuyển/cấp phát nhầm.
   - _Nhánh 2 (`ASSET_MANAGER` tạo bảo trì trực tiếp):_ Chọn tài sản (`IN_USE` hoặc `AVAILABLE`, `lock_state == UNLOCKED`), nhập loại (`PREVENTIVE` định kỳ / `CORRECTIVE` sửa hỏng), mô tả, đơn vị/kỹ thuật viên, chi phí dự kiến -> chuyển thẳng bước 2.
2. **Tiếp nhận & Thực hiện sửa chữa:** `ASSET_MANAGER` duyệt tiếp nhận phiếu `REPORTED` (hoặc tạo trực tiếp), cập nhật phiếu sang `IN_PROGRESS`, đổi `operational_status = UNDER_MAINTENANCE`, giải phóng `lock_state = UNLOCKED` (vì trạng thái `UNDER_MAINTENANCE` tự động khóa các luồng cấp phát/điều chuyển khác), ghi `AUDIT_LOG` (`MAINTENANCE_STARTED`).
3. **Hoàn tất sửa chữa:**
   - Nhập `actual_cost`, kết quả sửa và chọn trạng thái sau sửa (`post_status` thuộc `{IN_USE, AVAILABLE}`):
     - Nếu chọn `IN_USE`: Hệ thống kiểm tra `assignee_id` cũ vẫn còn `is_active == true` và thuộc `department_id` hiện tại của tài sản; nếu không thỏa mãn thì **chặn** chọn `IN_USE` và bắt buộc đưa về `AVAILABLE`.
     - Nếu chọn `AVAILABLE`: Hệ thống bắt buộc gán `assignee_id = null`.
   - Cập nhật `operational_status = post_status`, phiếu `COMPLETED`, ghi `AUDIT_LOG` (`MAINTENANCE_COMPLETED`).

- **Chốt chặn & Edge Cases:**
  - Đang `UNDER_MAINTENANCE` -> chặn cấp phát và điều chuyển mới.
  - Đã `DISPOSED` -> chặn mọi phiếu thu hồi/báo hỏng/bảo trì.

---

### Luồng 5: Thanh Lý Tài Sản (`FLOW-DSP`)

- **Pre-conditions:** Tài sản có `operational_status != DISPOSED` và `lock_state == UNLOCKED`.
- **Luồng chuẩn:**
  1. `DEPT_MANAGER` đề xuất thanh lý hoặc `ASSET_MANAGER` lập phiếu thanh lý: chọn tài sản, lý do (`END_OF_LIFE`, `BEYOND_REPAIR`, `LOST_VERIFIED`, `OBSOLETE`), giá trị thu hồi (`disposal_value >= 0`), ngày thanh lý, ghi chú/chứng từ.
  2. Đặt `lock_state = LOCKED_DISPOSAL`, phiếu `PENDING_APPROVAL`.
  3. Người có quyền duyệt (`SYSTEM_ADMIN` / cấp duyệt được cấu hình):
     - **Approve:** Cập nhật `operational_status = DISPOSED`, `lock_state = UNLOCKED`, xóa `assignee_id = null`, chốt giá trị còn lại (`current_nbv`) tại thời điểm thanh lý, phiếu `COMPLETED`, ghi `AUDIT_LOG` (`ASSET_DISPOSED`).
     - **Reject:** Phiếu `REJECTED` (bắt buộc nhập lý do), trả `lock_state = UNLOCKED`, giữ nguyên `operational_status` cũ.
- **Chốt chặn & Edge Cases:**
  - Tài sản `DISPOSED` là trạng thái kết thúc vòng đời: khóa vĩnh viễn mọi nghiệp vụ cấp phát, điều chuyển, bảo trì, kiểm kê, tính khấu hao các kỳ sau hoặc thanh lý lặp lại.

---

### Luồng 6: Tính & Chốt Khấu Hao Theo Kỳ (`FLOW-DEP`)

- **Pre-conditions:** `ASSET_MANAGER` / Kế toán chọn kỳ tháng `YYYY-MM` (ví dụ `2026-11`).
- **Luồng chuẩn:**
  1. Kiểm tra kỳ `YYYY-MM` chưa từng được `POSTED` (và khuyến nghị kỳ liền trước đã `POSTED`). Nếu đã tồn tại bảng nháp `DRAFT` cho kỳ này, cho phép xem lại hoặc bấm **Tính lại / Làm mới nháp (`RECALCULATE DRAFT`)**.
  2. Lọc tài sản đủ điều kiện trong kỳ `YYYY-MM`:
     - Tháng của `depreciation_start_date <= YYYY-MM`.
     - `operational_status != DISPOSED` tại thời điểm chạy kỳ (quy tắc chốt cứng: tài sản đã `DISPOSED` trước khi chốt kỳ sẽ không trích khấu hao trong kỳ đó).
     - `current_nbv > salvage_value` và chưa có bản ghi khấu hao `POSTED` cho cặp `(asset_id, period_key)`.
  3. Tính khấu hao đường thẳng (`STRAIGHT_LINE`) cho từng tài sản:
     - `remaining_depreciable = max(0, current_nbv - salvage_value)`
     - `depreciation_amount = min(monthly_depreciation, remaining_depreciable)`
     - `accumulated_after = accumulated_depreciation + depreciation_amount`
     - `nbv_after = original_cost - accumulated_after`
  4. Tạo bảng kê ở trạng thái `DRAFT` để rà soát (cho phép hủy/tính lại nháp nếu phát hiện có phiếu thanh lý hoặc điều chỉnh giá trị trong tháng chưa duyệt xong).
  5. Bấm **Chốt sổ (`POST`)**: khóa bảng kê thành `POSTED`, cập nhật `accumulated_depreciation` và `current_nbv` trên từng tài sản, ghi `AUDIT_LOG` (`DEPRECIATION_POSTED`).
- **Chốt chặn & Edge Cases:**
  - Ràng buộc duy nhất `(asset_id, period_key)` chống tính trùng 2 lần.
  - Chặn `nbv_after < salvage_value` hoặc âm.
  - Kỳ đã `POSTED` không cho sửa/xóa trực tiếp.

---

### Luồng 7: Kiểm Kê Tài Sản & Đối Soát Chênh Lệch (`FLOW-STK`)

- **Pre-conditions:** `ASSET_MANAGER` khởi tạo đợt kiểm kê; không có đợt kiểm kê nào khác đang `IN_PROGRESS` trùng phạm vi bị khóa chồng chéo.
- **Luồng chuẩn:**
  1. Tạo đợt kiểm kê (`title`, `scope_type`: `ALL` / `DEPARTMENT` / `LOCATION`, `department_id` hoặc `location`, `start_date`, `end_date`).
  2. **Bấm Bắt đầu (`START`):**
     - Hệ thống lọc toàn bộ tài sản thuộc phạm vi (chưa `DISPOSED`).
     - Các tài sản đang có `lock_state == UNLOCKED`: chụp ảnh sổ sách (`expected_department_id`, `expected_assignee_id`, `expected_status`) và đặt `lock_state = LOCKED_STOCKTAKE`.
     - Các tài sản trong phạm vi nhưng đang có `lock_state != UNLOCKED` (đang điều chuyển/báo mất/chờ thanh lý): hệ thống **không ghi đè khóa**, mà tách vào tab **Tài sản đang có giao dịch dở dang** để kiểm kê viên theo dõi riêng.
     - Chuyển đợt kiểm kê sang `IN_PROGRESS`.
  3. **Cập nhật kết quả thực tế từng dòng (`stocktake_item`):**
     - `MATCHED`: Đúng phòng ban, đúng người giữ, đúng tình trạng.
     - `MISPLACED`: Có mặt nhưng sai phòng ban hoặc sai người giữ.
     - `DAMAGED`: Có mặt nhưng phát hiện hư hỏng/cần bảo trì.
     - `MISSING`: Không tìm thấy tại phạm vi kiểm kê.
     - Bắt buộc nhập `note` khi kết quả khác `MATCHED`.
  4. **Bấm Chốt đợt kiểm kê (`COMPLETE`):**
     - Kiểm tra không còn dòng `PENDING` (hoặc xác nhận lý do bỏ sót).
     - Với các dòng `MATCHED`: gỡ `lock_state = UNLOCKED`.
     - Với các dòng lệch (`MISPLACED`, `DAMAGED`, `MISSING`): hệ thống **tự động sinh phiếu xử lý tương ứng ở trạng thái chờ xử lý** (`FLOW-TRF` / `FLOW-MNT` / `FLOW-LST`) và **chuyển tiếp thẳng `lock_state`** sang khóa của phiếu mới (`LOCKED_TRANSFER` / `LOCKED_DISPOSAL`), không để hở về `UNLOCKED` giữa chừng.
     - Chuyển đợt kiểm kê sang `COMPLETED`, xuất **Báo cáo chênh lệch**, ghi `AUDIT_LOG` (`STOCKTAKE_COMPLETED`).
- **Chốt chặn & Edge Cases:**
  - Đang `IN_PROGRESS`, các tài sản `LOCKED_STOCKTAKE` bị chặn cấp phát/điều chuyển/thanh lý.
  - Chặn đóng đợt kiểm kê nếu còn dòng chưa kiểm kê mà chưa xử lý.

---

### Luồng 8: Điều Chỉnh Nguyên Giá / Nâng Cấp / Thông Số Khấu Hao (`FLOW-ADJ`)

- **Pre-conditions:** Tài sản có `operational_status != DISPOSED` và `lock_state == UNLOCKED`.
- **Luồng chuẩn:**
  1. `ASSET_MANAGER` lập phiếu điều chỉnh (`ADJUSTMENT_REQUEST`): chọn loại (`CAPITAL_UPGRADE` nâng cấp tăng nguyên giá, hoặc `PARAM_REVISION` điều chỉnh thông số khấu hao), nhập giá trị mới (`new_original_cost`, `new_salvage_value`, `new_useful_life_months`), lý do và chứng từ kèm theo.
  2. Đặt `lock_state = LOCKED_ADJUSTMENT`, phiếu `PENDING_APPROVAL`.
  3. `SYSTEM_ADMIN` / cấp duyệt cấu hình thực hiện:
     - **Approve:** Cập nhật `original_cost`, `salvage_value`, `useful_life_months`, tính lại `current_nbv = new_original_cost - accumulated_depreciation` và cập nhật mức khấu hao tháng cho các kỳ chưa `POSTED` theo phần giá trị và thời gian sử dụng còn lại:
       - `remaining_months = max(1, new_useful_life_months - posted_periods_count)`
       - `new_monthly_depreciation = (current_nbv - new_salvage_value) / remaining_months`
       - Mở khóa `lock_state = UNLOCKED`, phiếu `COMPLETED`, ghi `AUDIT_LOG` (`ASSET_ADJUSTED`).
     - **Reject:** Bắt buộc nhập lý do, giữ nguyên thông số cũ và trả `lock_state = UNLOCKED`.
- **Chốt chặn & Edge Cases:** Không sửa đè lên các kỳ khấu hao đã `POSTED`; mọi thay đổi tài chính đều lưu giá trị trước/sau trong `AUDIT_LOG`.

---

### Luồng 9: Báo Mất Tài Sản & Xử Lý Đối Soát / Thanh Lý (`FLOW-LST`)

- **Pre-conditions:** Tài sản có `operational_status != DISPOSED` và `lock_state == UNLOCKED`.
- **Luồng chuẩn:**
  1. `EMPLOYEE`, `DEPT_MANAGER` hoặc `ASSET_MANAGER` lập biên bản báo mất (`LOST_REPORT`): chọn tài sản, thời điểm/địa điểm nghi mất, mô tả sự việc, chứng từ/ghi chú.
  2. Hệ thống đặt `lock_state = LOCKED_DISPOSAL`, chuyển phiếu sang `INVESTIGATING`.
  3. `ASSET_MANAGER` và `SYSTEM_ADMIN` rà soát:
     - **Tìm thấy tài sản:** Gỡ khóa `lock_state = UNLOCKED`, cập nhật lại vị trí/người giữ/trạng thái (`IN_USE` / `AVAILABLE` / đưa đi bảo trì nếu hỏng), đóng phiếu `FOUND_RESOLVED`, ghi `AUDIT_LOG` (`ASSET_FOUND`).
     - **Xác nhận mất thật sự:** Chuyển tài sản sang `operational_status = DISPOSED` (lý do `LOST_VERIFIED`), `lock_state = UNLOCKED`, xóa `assignee_id = null`, ghi nhận giá trị còn lại (`current_nbv`) tại thời điểm mất và phương án xử lý trách nhiệm/bồi thường, đóng phiếu `CONFIRMED_LOST`, ghi `AUDIT_LOG` (`ASSET_LOST_CONFIRMED`).
- **Chốt chặn & Edge Cases:** Không cho tài sản đang điều tra mất được cấp phát hoặc điều chuyển tiếp khi chưa chốt kết quả.

---

### Luồng 10: Báo Cáo Tổng Hợp, Xuất Dữ Liệu & Truy Vết Audit Log (`FLOW-RPT`)

- **Pre-conditions:** Người dùng đăng nhập với vai trò `DEPT_MANAGER`, `ASSET_MANAGER` hoặc `SYSTEM_ADMIN`.
- **Luồng chuẩn:**
  1. Chọn loại báo cáo:
     - Tổng hợp tài sản theo phòng ban / loại tài sản / trạng thái.
     - Bảng khấu hao theo kỳ `YYYY-MM` (nguyên giá, khấu hao kỳ, lũy kế, giá trị còn lại).
     - Báo cáo chênh lệch kiểm kê theo đợt.
     - Nhật ký biến động (`Audit Log`) theo tài sản, người thao tác hoặc khoảng thời gian.
  2. Áp dụng bộ lọc (thời gian, phòng ban, loại tài sản, trạng thái) -> hệ thống trả dữ liệu bảng + biểu đồ tổng hợp đúng theo phạm vi quyền.
  3. Bấm Xuất báo cáo (`CSV` / `Excel` / `PDF`) -> sinh file đúng tập dữ liệu đang lọc.
- **Chốt chặn & Edge Cases:** `DEPT_MANAGER` chỉ xem/xuất được dữ liệu thuộc phòng ban mình; `EMPLOYEE` bị chặn truy cập phân hệ báo cáo tổng hợp toàn công ty.

---

### Luồng 11: Quản Trị Danh Mục Nền Tảng, Người Dùng & Phân Quyền (`FLOW-ADM`)

- **Pre-conditions:** Người dùng có vai trò `SYSTEM_ADMIN`.
- **Luồng chuẩn:**
  - **Quản lý Phòng ban & Vị trí:** Tạo/sửa/vô hiệu hóa phòng ban, gán trưởng phòng (`DEPT_MANAGER`), quản lý khu vực/vị trí lưu trữ.
  - **Quản lý Danh mục Loại tài sản:** Tạo/sửa loại tài sản (Laptop, Monitor, Server, Nội thất...), thiết lập mặc định `useful_life_months` và `depreciation_method`.
  - **Quản lý Người dùng & Phân quyền (RBAC):** Tạo tài khoản, gán vai trò (`EMPLOYEE`, `DEPT_MANAGER`, `ASSET_MANAGER`, `SYSTEM_ADMIN`), gắn `department_id`, khóa/mở khóa tài khoản.
  - **Cấu hình tham số hệ thống:** Quy tắc phê duyệt, tham số kỳ khấu hao mặc định.
- **Chốt chặn & Edge Cases:**
  - Không cho vô hiệu hóa phòng ban khi vẫn còn tài sản hoạt động hoặc nhân sự đang thuộc phòng đó mà chưa chuyển sang phòng khác.
  - Không cho tự khóa hoặc hạ quyền tài khoản `SYSTEM_ADMIN` duy nhất đang hoạt động.
  - Khi khóa tài khoản (`is_active = false`) của nhân sự đang giữ tài sản (`IN_USE`), hệ thống cảnh báo bắt buộc lập phiếu thu hồi (`FLOW-MNT 4A`) hoặc điều chuyển bàn giao cho người khác.

---

## 5. YÊU CẦU PHI CHỨC NĂNG (NON-FUNCTIONAL REQUIREMENTS)

- **NFR-01 (Tính toàn vẹn & State Machine):** Mọi chuyển đổi trạng thái phải kiểm tra điều kiện tiên quyết và khóa nghiệp vụ (`lock_state`, `locked_by_type`, `locked_by_id`) bên trong Database Transaction (`SELECT ... FOR UPDATE`) để chống xung đột thao tác đồng thời.
- **NFR-02 (Bảo mật & Phân quyền):** Xác thực bằng JWT (Access/Refresh Token), mã hóa mật khẩu mạnh (bcrypt/Argon2), kiểm tra RBAC và phạm vi phòng ban trên mọi API endpoint.
- **NFR-03 (Khả năng truy vết - Auditability):** Toàn bộ các thao tác làm thay đổi chủ sở hữu, phòng ban, giá trị tài chính, khấu hao và trạng thái vòng đời phải ghi `AUDIT_LOG` không cho phép sửa/xóa.
- **NFR-04 (Hiệu năng & Trải nghiệm Front-end):** Danh sách tài sản, phiếu nghiệp vụ và audit log hỗ trợ phân trang, tìm kiếm, lọc đa điều kiện, hiển thị timeline lịch sử rõ ràng, gắn badge/link tới chứng từ đang khóa tài sản và phản hồi thao tác dưới 500ms trong điều kiện tải chuẩn.

---

## 6. BẢNG CHUYỂN ĐỔI TRẠNG THÁI TỔNG HỢP (COMPLETE STATE TRANSITION MATRIX)

| Nghiệp vụ / Sự kiện                                            | `operational_status` trước                                | `operational_status` sau                                        | `lock_state` sau thao tác                         |
| :------------------------------------------------------------- | :-------------------------------------------------------- | :-------------------------------------------------------------- | :------------------------------------------------ |
| Tạo tài sản mới (`FLOW-AST`)                                   | —                                                         | `AVAILABLE`                                                     | `UNLOCKED`                                        |
| Nhân viên gửi yêu cầu cấp phát theo loại (`FLOW-ALC`)          | — (chưa gán mã)                                           | —                                                               | — (chưa khóa tài sản)                             |
| Duyệt cấp phát & gán mã / Lập phiếu cấp trực tiếp (`FLOW-ALC`) | `AVAILABLE`                                               | `AVAILABLE`                                                     | `LOCKED_ALLOCATION`                               |
| Từ chối / Hủy cấp phát (`FLOW-ALC`)                            | `AVAILABLE`                                               | `AVAILABLE`                                                     | `UNLOCKED`                                        |
| Xác nhận nhận bàn giao cấp phát (`FLOW-ALC`)                   | `AVAILABLE`                                               | `IN_USE`                                                        | `UNLOCKED`                                        |
| Tạo phiếu điều chuyển (`FLOW-TRF`)                             | `IN_USE` / `AVAILABLE`                                    | Giữ nguyên                                                      | `LOCKED_TRANSFER`                                 |
| Từ chối / Hủy điều chuyển (`FLOW-TRF`)                         | `IN_USE` / `AVAILABLE`                                    | Giữ nguyên                                                      | `UNLOCKED`                                        |
| Xác nhận nhận điều chuyển — Khớp (`FLOW-TRF`)                  | `IN_USE` / `AVAILABLE`                                    | `IN_USE` (có người giữ) / `AVAILABLE` (về kho)                  | `UNLOCKED`                                        |
| Xác nhận nhận điều chuyển — Tranh chấp (`DISPUTED`)            | `IN_USE` / `AVAILABLE`                                    | Giữ nguyên                                                      | `LOCKED_TRANSFER` (chờ đối soát)                  |
| Tạo phiếu thu hồi (`FLOW-MNT 4A`)                              | `IN_USE`                                                  | `IN_USE`                                                        | `LOCKED_TRANSFER`                                 |
| Hoàn tất thu hồi — Tình trạng tốt (`FLOW-MNT 4A`)              | `IN_USE`                                                  | `AVAILABLE` (`assignee_id = null`)                              | `UNLOCKED`                                        |
| Hoàn tất thu hồi — Cần sửa chữa (`FLOW-MNT 4A`)                | `IN_USE`                                                  | `UNDER_MAINTENANCE` (`assignee_id = null`)                      | `UNLOCKED`                                        |
| Hoàn tất thu hồi — Hỏng nặng lập thanh lý (`FLOW-MNT 4A`)      | `IN_USE`                                                  | `IN_USE` (`assignee_id = null`)                                 | `LOCKED_DISPOSAL`                                 |
| Nhân viên / Quản lý gửi phiếu báo hỏng (`FLOW-MNT 4B`)         | `IN_USE` / `AVAILABLE`                                    | Giữ nguyên                                                      | `LOCKED_TRANSFER`                                 |
| Tiếp nhận / Bắt đầu bảo trì (`FLOW-MNT 4B`)                    | `IN_USE` / `AVAILABLE`                                    | `UNDER_MAINTENANCE`                                             | `UNLOCKED` (chặn luồng khác)                      |
| Hoàn tất bảo trì (`FLOW-MNT 4B`)                               | `UNDER_MAINTENANCE`                                       | `IN_USE` (người cũ hợp lệ) / `AVAILABLE` (`assignee_id = null`) | `UNLOCKED`                                        |
| Tạo phiếu thanh lý (`FLOW-DSP`)                                | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE`              | Giữ nguyên                                                      | `LOCKED_DISPOSAL`                                 |
| Từ chối thanh lý (`FLOW-DSP`)                                  | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE`              | Giữ nguyên                                                      | `UNLOCKED`                                        |
| Duyệt thanh lý (`FLOW-DSP`)                                    | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE`              | `DISPOSED` (`assignee_id = null`)                               | `UNLOCKED` (khóa vĩnh viễn)                       |
| Bắt đầu kiểm kê phạm vi (`FLOW-STK`)                           | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE` (`UNLOCKED`) | Giữ nguyên                                                      | `LOCKED_STOCKTAKE`                                |
| Hoàn tất kiểm kê — Khớp (`FLOW-STK`)                           | Giữ nguyên                                                | Giữ nguyên                                                      | `UNLOCKED`                                        |
| Hoàn tất kiểm kê — Lệch (`MISPLACED`/`DAMAGED`/`MISSING`)      | Giữ nguyên                                                | Giữ nguyên                                                      | Chuyển tiếp `LOCKED_TRANSFER` / `LOCKED_DISPOSAL` |
| Tạo phiếu điều chỉnh giá trị (`FLOW-ADJ`)                      | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE`              | Giữ nguyên                                                      | `LOCKED_ADJUSTMENT`                               |
| Duyệt / Từ chối điều chỉnh giá trị (`FLOW-ADJ`)                | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE`              | Giữ nguyên                                                      | `UNLOCKED`                                        |
| Lập biên bản báo mất (`FLOW-LST`)                              | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE`              | Giữ nguyên                                                      | `LOCKED_DISPOSAL`                                 |
| Xử lý báo mất — Tìm thấy tài sản (`FLOW-LST`)                  | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE`              | `IN_USE` / `AVAILABLE` / `UNDER_MAINTENANCE`                    | `UNLOCKED`                                        |
| Xử lý báo mất — Xác nhận mất thật (`FLOW-LST`)                 | `AVAILABLE` / `IN_USE` / `UNDER_MAINTENANCE`              | `DISPOSED` (`assignee_id = null`)                               | `UNLOCKED` (khóa vĩnh viễn)                       |
