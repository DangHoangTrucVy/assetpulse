# TÀI LIỆU THIẾT KẾ HỆ THỐNG (SDS — PHẦN 3)

**Sitemap Màn hình, Kiến trúc Frontend & Quy tắc Khóa UI theo Trạng thái — AssetPulse**  
**Môn học:** WDP301 | **Tech Stack:** React 18 + Vite + TypeScript + Tailwind CSS + TanStack Query | **Phiên bản:** 1.1

---

## 1. SITEMAP & CẤU TRÚC ĐIỀU HƯỚNG THEO VAI TRÒ (RBAC NAVIGATION)

### 1.1. Cây Sitemap Tổng Thể (`client/src/pages`)

```text
/login                                 # Đăng nhập + Nút Quick Demo Login (4 Roles)
/                                      # Điều hướng tự động theo Role sau khi đăng nhập
├── /dashboard                         # Tổng quan KPI & Biểu đồ (DEPT_MANAGER, ASSET_MANAGER, SYSTEM_ADMIN)
├── /my-assets                         # Tài sản cá nhân đang giữ & Lịch sử bàn giao (EMPLOYEE)
├── /assets                            # Danh sách toàn bộ tài sản (lọc đa điều kiện theo Scope)
│   ├── /assets/new                    # Form tạo hồ sơ tài sản mới (ASSET_MANAGER, SYSTEM_ADMIN)
│   └── /assets/:id                    # Chi tiết tài sản (4 Tabs: Hồ sơ | Khấu hao | Phiếu liên quan | Audit Timeline)
├── /operations                        # Cụm luồng vận hành vòng đời
│   ├── /operations/allocations        # Cấp phát tài sản (Xin theo loại / Gán mã / Xác nhận bàn giao)
│   ├── /operations/transfers          # Điều chuyển nội bộ (Duyệt 2 bước / Xác nhận nhận / Tranh chấp DISPUTED)
│   ├── /operations/returns            # Thu hồi & Nghiệm thu 3 nhánh (Tốt / Sửa chữa / Hỏng nặng)
│   ├── /operations/maintenances       # Báo hỏng (REPORTED) & Bảo trì / Sửa chữa (IN_PROGRESS)
│   ├── /operations/disposals          # Đề xuất & Phê duyệt thanh lý tài sản
│   └── /operations/lost-reports       # Biên bản báo mất & Đối soát xử lý
├── /accounting                        # Cụm kế toán tài sản
│   ├── /accounting/depreciations      # Bảng tính khấu hao theo kỳ YYYY-MM (DRAFT -> POSTED)
│   └── /accounting/adjustments        # Phiếu điều chỉnh nguyên giá / nâng cấp / thông số khấu hao
├── /stocktakes                        # Kiểm kê tài sản
│   ├── /stocktakes                    # Danh sách đợt kiểm kê
│   └── /stocktakes/:id                # Màn hình đối soát chi tiết (Snapshot vs Thực tế + Tab giao dịch dở dang)
├── /reports                           # Báo cáo tổng hợp, Xuất CSV/Excel/PDF & Tra cứu Audit Log
└── /admin                             # Quản trị hệ thống (SYSTEM_ADMIN)
    ├── /admin/departments             # Quản lý Phòng ban & Vị trí lưu trữ (Locations)
    ├── /admin/categories              # Quản lý Danh mục Loại tài sản & Khung khấu hao mặc định
    └── /admin/users                   # Quản lý Tài khoản, Phân quyền RBAC & Khóa/Mở khóa User
```

### 1.2. Ma Trận Hiển Thị Menu Sidebar Theo Từng Role

| Nhóm Menu / Mục điều hướng                             |      `EMPLOYEE`       |    `DEPT_MANAGER`    |     `ASSET_MANAGER`     |     `SYSTEM_ADMIN`      |
| :----------------------------------------------------- | :-------------------: | :------------------: | :---------------------: | :---------------------: |
| **Tổng quan (`/dashboard`)**                           |          Ẩn           |  Hiện (Scope phòng)  |  Hiện (Toàn hệ thống)   |  Hiện (Toàn hệ thống)   |
| **Tài sản của tôi (`/my-assets`)**                     |   Hiện (Trang chủ)    |         Hiện         |          Hiện           |           Ẩn            |
| **Danh mục Tài sản (`/assets`)**                       |          Ẩn           |  Hiện (Scope phòng)  |  Hiện (Toàn hệ thống)   |     Hiện (Chỉ xem)      |
| **Cấp phát (`/operations/allocations`)**               |    Hiện (Của tôi)     |  Hiện (Duyệt phòng)  |     Hiện (Toàn bộ)      |     Hiện (Chỉ xem)      |
| **Điều chuyển (`/operations/transfers`)**              | Hiện (Nhận bàn giao)  |  Hiện (Tạo & Duyệt)  |     Hiện (Toàn bộ)      |     Hiện (Chỉ xem)      |
| **Thu hồi & Bảo trì (`/returns`, `/maintenances`)**    | Hiện (Trả / Báo hỏng) | Hiện (Đề xuất / Xem) | Hiện (Nghiệm thu / Sửa) |     Hiện (Chỉ xem)      |
| **Thanh lý & Báo mất (`/disposals`, `/lost-reports`)** |    Hiện (Báo mất)     | Hiện (Đề xuất / Xem) |  Hiện (Lập / Rà soát)   |  Hiện (Phê duyệt cuối)  |
| **Khấu hao & Điều chỉnh giá (`/accounting/*`)**        |          Ẩn           |          Ẩn          |    Hiện (Chạy & Lập)    | Hiện (Duyệt điều chỉnh) |
| **Kiểm kê (`/stocktakes`)**                            |          Ẩn           | Hiện (Phạm vi phòng) |    Hiện (Tạo & Chốt)    |     Hiện (Chỉ xem)      |
| **Báo cáo & Audit Log (`/reports`)**                   |          Ẩn           |  Hiện (Scope phòng)  |  Hiện (Toàn hệ thống)   |  Hiện (Toàn hệ thống)   |
| **Quản trị Hệ thống (`/admin/*`)**                     |          Ẩn           |          Ẩn          |           Ẩn            |    Hiện (Toàn quyền)    |

---

## 2. DESIGN SYSTEM & BỘ COMPONENT TÁI SỬ DỤNG CỐT LÕI

Để đảm bảo giao diện nhất quán trên cả 11 luồng và rút ngắn thời gian phát triển, Frontend chuẩn hóa **5 Component lõi** đặt tại `client/src/components/common/`:

### 2.1. `<OperationalStatusBadge status={...} />`

Hiển thị trạng thái vật lý/vận hành của tài sản bằng mã màu chuẩn:

- `AVAILABLE`: Badge **Xanh lá (Emerald)** — _"Sẵn sàng cấp phát"_
- `IN_USE`: Badge **Xanh dương (Blue)** — _"Đang sử dụng"_
- `UNDER_MAINTENANCE`: Badge **Vàng cam (Amber)** — _"Đang bảo trì"_
- `DISPOSED`: Badge **Xám đậm / Đỏ nhạt (Slate/Rose)** — _"Đã thanh lý (Kết thúc)"_

### 2.2. `<LockStateBadge lockState={...} lockedBy={...} />`

Hiển thị cờ khóa luồng nghiệp vụ đang mở kèm liên kết trực tiếp tới phiếu gây khóa:

- `UNLOCKED`: Badge **Xanh nhạt / Viền mảnh** — _"Tự do"_
- `LOCKED_ALLOCATION`: Badge **Tím (Purple)** + Link tới `/operations/allocations?code=...`
- `LOCKED_TRANSFER`: Badge **Cam (Orange)** + Link tới `/operations/transfers?code=...` (hoặc `/returns`, `/maintenances`)
- `LOCKED_ADJUSTMENT`: Badge **Chàm (Indigo)** + Link tới `/accounting/adjustments?code=...`
- `LOCKED_DISPOSAL`: Badge **Đỏ (Red)** + Link tới `/operations/disposals?code=...` (hoặc `/lost-reports`)
- `LOCKED_STOCKTAKE`: Badge **Xanh lơ (Cyan)** + Link tới `/stocktakes/:id`

### 2.3. `<AssetLockBanner asset={...} />`

Banner cảnh báo đặt ở đầu trang **Chi tiết Tài sản (`/assets/:id`)** và đầu các **Modal tạo phiếu**:

- Khi `asset.operational_status === 'DISPOSED'`: Hiển thị Banner đỏ cố định — _"Tài sản này đã thanh lý vĩnh viễn. Mọi thao tác cấp phát, điều chuyển, bảo trì, kiểm kê và trích khấu hao đều bị khóa."_
- Khi `asset.lock_state !== 'UNLOCKED'`: Hiển thị Banner vàng cam — _"Tài sản hiện đang bị khóa bởi chứng từ **[locked_by.code]** (`locked_by.type`). Vui lòng hoàn tất hoặc hủy chứng từ này trước khi tạo giao dịch mới."_ kèm nút **"Xem phiếu đang khóa"**.

### 2.4. `<TicketApprovalModal />`

Modal dùng chung cho tất cả luồng phê duyệt (`Allocation`, `Transfer`, `Disposal`, `Adjustment`):

- Hỗ trợ 2 chế độ: **Phê duyệt (`APPROVE`)** và **Từ chối (`REJECT`)**.
- Khi chọn **Từ chối**, ô nhập `reject_reason` tự động chuyển thành `required` (chặn bấm xác nhận nếu để trống hoặc chỉ nhập khoảng trắng).
- Riêng luồng `Allocation` (khi `asset_id == null`), modal phê duyệt tự động hiển thị thêm dropdown chọn mã tài sản cụ thể lọc sẵn theo đúng `category_id` và trạng thái `AVAILABLE + UNLOCKED`.

### 2.5. `<AuditTimeline logs={...} />`

Component hiển thị lịch sử biến động bất biến theo trục thời gian dọc:

- Hiển thị: Thời gian (`HH:mm DD/MM/YYYY`), Người thực hiện (`actor.full_name` + Badge Role), Hành động (`ASSET_ALLOCATED`, `ASSET_TRANSFERRED`...), Mã phiếu tham chiếu (link click được), Bảng so sánh nhanh `Giá trị cũ` $\rightarrow$ `Giá trị mới` và `Lý do`.

---

## 3. MA TRẬN QUY TẮC KHÓA NÚT BẤM UI THEO TRẠNG THÁI (STATE-DRIVEN UI GUARD)

Trên trang **Chi tiết Tài sản (`/assets/:id`)** và menu thao tác nhanh của từng dòng trong bảng, Frontend áp dụng hàm kiểm tra `canPerformAction(asset, currentUser)` theo bảng quy tắc cứng dưới đây (nút không thỏa điều kiện sẽ bị `disabled` kèm `Tooltip` giải thích lý do, hoặc ẩn nếu sai Role):

| Nút hành động trên UI                                   | Role được thấy nút                          | Điều kiện `operational_status` | Điều kiện `lock_state` | Trạng thái nút khi vi phạm                                                                    |
| :------------------------------------------------------ | :------------------------------------------ | :----------------------------- | :--------------------- | :-------------------------------------------------------------------------------------------- |
| **Sửa thông tin chung**                                 | `ASSET_MANAGER`, `SYSTEM_ADMIN`             | `!= DISPOSED`                  | Bất kỳ                 | `Disabled` nếu đã `DISPOSED`                                                                  |
| **Sửa thông số tài chính** _(Nguyên giá, Thời gian KH)_ | `ASSET_MANAGER`, `SYSTEM_ADMIN`             | `!= DISPOSED`                  | `== UNLOCKED`          | `Disabled` + Tooltip: _"Đã phát sinh khấu hao/biến động, vui lòng dùng phiếu Điều chỉnh giá"_ |
| **Tạo phiếu Cấp phát**                                  | `ASSET_MANAGER`                             | `== AVAILABLE`                 | `== UNLOCKED`          | `Disabled` + Tooltip chỉ rõ trạng thái hiện tại hoặc mã phiếu đang khóa                       |
| **Tạo phiếu Điều chuyển**                               | `DEPT_MANAGER`, `ASSET_MANAGER`             | `IN ['IN_USE', 'AVAILABLE']`   | `== UNLOCKED`          | `Disabled` (đặc biệt chặn khi `UNDER_MAINTENANCE` hoặc đang khóa)                             |
| **Tạo phiếu Thu hồi / Trả**                             | `EMPLOYEE` _(chủ giữ)_, `ASSET_MANAGER`     | `== IN_USE`                    | `== UNLOCKED`          | `Disabled` nếu không phải `IN_USE` hoặc đang khóa                                             |
| **Báo hỏng / Mở Bảo trì**                               | `EMPLOYEE`, `DEPT_MANAGER`, `ASSET_MANAGER` | `IN ['IN_USE', 'AVAILABLE']`   | `== UNLOCKED`          | `Disabled` nếu đang `UNDER_MAINTENANCE` hoặc `DISPOSED`                                       |
| **Lập phiếu Điều chỉnh giá**                            | `ASSET_MANAGER`                             | `!= DISPOSED`                  | `== UNLOCKED`          | `Disabled` nếu `DISPOSED` hoặc đang khóa                                                      |
| **Lập phiếu Thanh lý**                                  | `DEPT_MANAGER`, `ASSET_MANAGER`             | `!= DISPOSED`                  | `== UNLOCKED`          | `Disabled` nếu `DISPOSED` hoặc đang khóa                                                      |
| **Lập biên bản Báo mất**                                | `EMPLOYEE`, `DEPT_MANAGER`, `ASSET_MANAGER` | `!= DISPOSED`                  | `== UNLOCKED`          | `Disabled` nếu `DISPOSED` hoặc đang khóa                                                      |

---

## 4. ĐẶC TẢ CHI TIẾT CÁC MÀN HÌNH TRỌNG TÂM

### 4.1. Màn hình Đăng nhập (`/login`)

- **Thành phần chính:** Form nhập `Email`, `Password`, nút Đăng nhập.
- **Tiện ích Demo WDP301 (`Quick Role Switcher`):** Khu vực _"Đăng nhập nhanh tài khoản mẫu (Demo)"_ gồm 4 nút bấm 1-click để điền sẵn thông tin đăng nhập cho 4 vai trò (`System Admin`, `Asset Manager`, `Dept Manager - IT`, `Employee - Minh`) giúp kiểm thử và trình bày luồng liên phòng ban nhanh chóng.

### 4.2. Màn hình Tổng quan (`/dashboard`)

- **4 Thẻ KPI trên cùng:**
  1. Tổng số tài sản đang quản lý (và số lượng sẵn sàng `AVAILABLE`).
  2. Tổng nguyên giá (`Original Cost`) & Giá trị còn lại hiện tại (`Total NBV`).
  3. Số phiếu đang chờ duyệt / chờ xác nhận nhận bàn giao (`Action Required`).
  4. Số tài sản đang bảo trì hoặc phát sinh chênh lệch kiểm kê.
- **2 Biểu đồ trực quan (Recharts):**
  1. _Biểu đồ tròn (Donut Chart):_ Cơ cấu tài sản theo trạng thái (`AVAILABLE`, `IN_USE`, `UNDER_MAINTENANCE`, `DISPOSED`).
  2. _Biểu đồ cột (Bar Chart):_ Tổng giá trị còn lại (`NBV`) và Khấu hao lũy kế theo từng Phòng ban / Loại tài sản.
- **Bảng việc cần xử lý ngay (`Pending Tasks`):** Liệt kê các phiếu đang chờ chính tài khoản hiện tại duyệt hoặc bấm xác nhận nhận tài sản.

### 4.3. Màn hình Danh sách & Chi tiết Tài sản (`/assets` & `/assets/:id`)

- **Trang Danh sách (`/assets`):**
  - Thanh lọc đa điều kiện: Tìm kiếm theo `asset_code` / `name` / `serial_number`, lọc theo `Phòng ban`, `Loại tài sản`, `Trạng thái vận hành`, `Trạng thái khóa (Chỉ hiện tài sản tự do UNLOCKED / Đang bị khóa)`.
  - Bảng dữ liệu hiển thị: Mã TS, Tên & Serial, Phòng ban & Người giữ, Nguyên giá / Giá trị còn lại (NBV), Badge `operational_status`, Badge `lock_state` (kèm link phiếu khóa) và Menu thao tác nhanh.
- **Trang Chi tiết (`/assets/:id`):**
  - Đầu trang: Tiêu đề tài sản + 2 Badge trạng thái + `<AssetLockBanner />` + Cụm nút hành động tuân thủ Bảng 3.
  - **Tab 1 — Thông tin chung & Khấu hao:** Hiển thị thông số định danh, vị trí, người giữ, thẻ tóm tắt tài chính (`Nguyên giá` — `Khấu hao lũy kế` — `Giá trị còn lại NBV` + thanh tiến độ `% đã khấu hao`).
  - **Tab 2 — Lịch sử Khấu hao theo kỳ:** Bảng các kỳ `YYYY-MM` đã trích khấu hao (`Mức khấu hao kỳ`, `Lũy kế sau kỳ`, `NBV sau kỳ`, trạng thái `POSTED`).
  - **Tab 3 — Chứng từ liên quan:** Danh sách toàn bộ phiếu Cấp phát, Điều chuyển, Bảo trì, Điều chỉnh giá, Kiểm kê gắn với tài sản này.
  - **Tab 4 — Nhật ký biến động (`Audit Timeline`):** Render component `<AuditTimeline />` truy vết từ lúc `ASSET_CREATED` đến hiện tại.

### 4.4. Cụm Màn hình Phiếu Vận hành (`/operations/*`)

- **Bố cục chuẩn cho tất cả màn hình phiếu:**
  - Các Tab lọc nhanh theo trạng thái phiếu: `Tất cả` | `Chờ duyệt (PENDING_APPROVAL)` | `Đang giao / Chờ nhận` | `Tranh chấp / Điều tra (DISPUTED / INVESTIGATING)` | `Hoàn tất (COMPLETED)` | `Từ chối / Hủy`.
  - **Stepper tiến trình trực quan** bên trong Drawer/Modal chi tiết phiếu (ví dụ phiếu Điều chuyển hiện rõ 4 bước: `1. Tạo phiếu` $\rightarrow$ `2. Duyệt phòng nguồn` $\rightarrow$ `3. Duyệt phòng đích` $\rightarrow$ `4. Xác nhận nhận tại đích`).
  - **Xử lý tranh chấp Điều chuyển (`DISPUTED`):** Khi bên nhận bấm _"Báo sai lệch / Hư hỏng"_, mở form bắt buộc nhập `dispute_note`; phiếu chuyển sang màu đỏ `DISPUTED` và chỉ hiện nút **"Đối soát & Chốt xử lý"** cho `ASSET_MANAGER`.

### 4.5. Màn hình Tính & Chốt Khấu hao Theo Kỳ (`/accounting/depreciations`)

- **Thanh điều khiển kỳ:** Chọn tháng/năm (`YYYY-MM`), hiển thị trạng thái kỳ (`Chưa chạy` / `Bản nháp DRAFT` / `Đã chốt sổ POSTED`).
- **Các nút hành động theo trạng thái kỳ:**
  - Khi chưa chạy: Hiện nút **"Chạy tính khấu hao nháp"**.
  - Khi đang `DRAFT`: Hiện 2 nút **"Tính lại bảng nháp (`Recalculate`)"** và **"Chốt sổ kỳ (`Post Period`)"** (kèm Modal xác nhận cảnh báo: _"Sau khi chốt sổ, số liệu kỳ này sẽ khóa vĩnh viễn và cập nhật trực tiếp vào Giá trị còn lại của tài sản"_).
  - Khi đã `POSTED`: Khóa toàn bộ nút tính toán, chỉ hiện nút **"Xuất bảng khấu hao (Excel/PDF)"**.

### 4.6. Màn hình Đối soát Kiểm kê (`/stocktakes/:id`)

- **Thông tin đợt kiểm kê:** Phạm vi (`Toàn công ty` / `Phòng ban` / `Vị trí`), thời gian, thanh tiến độ kiểm kê (`Đã kiểm: X / Tổng số tài sản`).
- **Chia 2 Tab rõ ràng (đúng chốt chặn Luồng 7 SRS v1.1):**
  - **Tab 1 — Danh sách tài sản kiểm kê (`LOCKED_STOCKTAKE`):** Cho phép chọn nhanh kết quả từng dòng (`MATCHED`, `MISPLACED`, `DAMAGED`, `MISSING`); nếu chọn khác `MATCHED` thì tự động bật ô nhập `note` bắt buộc.
  - **Tab 2 — Tài sản đang có giao dịch dở dang (`is_locked_by_other_flow = true`):** Danh sách chỉ đọc hiển thị các tài sản thuộc phạm vi nhưng đang kẹt phiếu điều chuyển/thanh lý lúc mở kiểm kê (kèm link tới phiếu đang mở).
- **Nút "Chốt đợt kiểm kê (`Complete Stocktake`)":** Bị `disabled` nếu Tab 1 vẫn còn dòng `PENDING`. Khi bấm chốt, hiển thị hộp thoại tổng kết số lượng lệch và thông báo các phiếu xử lý tự động vừa được sinh ra.
