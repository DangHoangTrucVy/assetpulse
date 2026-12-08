# TÀI LIỆU THIẾT KẾ HỆ THỐNG (SDS — PHẦN 2)
**State Machine & REST API Contract — AssetPulse**  
**Môn học:** WDP301 | **Kiến trúc:** MongoDB + Express.js + React TypeScript | **Phiên bản:** 1.1

---

## 1. QUY ƯỚC CHUNG VỀ API & BẢO MẬT (API CONVENTIONS)

### 1.1. Base URL & Versioning
* **Base URL:** `/api/v1`
* **Content-Type:** `application/json` (trừ upload chứng từ dùng `multipart/form-data`).
* **Authentication Header:** `Authorization: Bearer <access_token>` (JWT hết hạn sau 30 phút; Refresh Token lưu qua HttpOnly Cookie hoặc endpoint `/auth/refresh` hết hạn sau 7 ngày).

### 1.2. Chuẩn Định Dạng Phản Hồi (Response Envelope)
Mọi API thành công đều trả về cấu trúc đồng nhất:
```json
{
  "success": true,
  "message": "Thao tác thành công",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 145,
    "totalPages": 8
  }
}
```

### 1.3. Chuẩn Mã Lỗi HTTP & Xử Lý Chốt Chặn (Error Handling)
| HTTP Status | Mã lỗi nội bộ (`error_code`) | Khi nào trả về |
| :--- | :--- | :--- |
| `400 Bad Request` | `VALIDATION_ERROR` | Thiếu trường bắt buộc, `salvage_value >= original_cost`, `depreciation_start_date < purchase_date`, không nhập `reject_reason`... |
| `401 Unauthorized` | `TOKEN_EXPIRED` / `INVALID_TOKEN` | Chưa đăng nhập hoặc JWT hết hạn/không hợp lệ. |
| `403 Forbidden` | `RBAC_DENIED` / `SCOPE_VIOLATION` | Sai vai trò (`role`) hoặc truy cập dữ liệu ngoài phòng ban (`department_id`) được phép. |
| `404 Not Found` | `RESOURCE_NOT_FOUND` | Không tìm thấy tài sản, phiếu nghiệp vụ hoặc kỳ khấu hao. |
| `409 Conflict` | `ASSET_LOCKED` / `INVALID_STATE_TRANSITION` / `DUPLICATE_ENTRY` | Tài sản đang bị khóa (`lock_state != UNLOCKED`), sai điều kiện `operational_status`, kỳ khấu hao đã `POSTED`, hoặc trùng `asset_code`/`serial_number`. |

**Payload mẫu khi vi phạm chốt chặn khóa luồng (`409 Conflict — ASSET_LOCKED`):**
```json
{
  "success": false,
  "error_code": "ASSET_LOCKED",
  "message": "Tài sản AST-2026-0001 hiện đang bị khóa bởi phiếu điều chuyển TRF-2026-0012.",
  "details": {
    "asset_id": "6756a1b2c3d4e5f6a7b8c9d0",
    "operational_status": "IN_USE",
    "lock_state": "LOCKED_TRANSFER",
    "locked_by": {
      "type": "TRANSFER",
      "id": "6756a2b3c3d4e5f6a7b8c9d1",
      "code": "TRF-2026-0012"
    }
  }
}
```

---

## 2. PHÂN HỆ XÁC THỰC & TÀI KHOẢN (`AUTH`)

| Method | Endpoint | Quyền truy cập | Mô tả nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public | Đăng nhập bằng `email` + `password`, trả về `access_token` và thông tin `user` (`id`, `role`, `department_id`). |
| `POST` | `/auth/refresh` | Public (Cookie/Token) | Cấp lại `access_token` mới. |
| `POST` | `/auth/logout` | Authenticated | Thu hồi phiên đăng nhập. |
| `GET` | `/auth/me` | Authenticated | Lấy hồ sơ người dùng hiện tại, quyền hạn và thông tin phòng ban trực thuộc. |

---

## 3. ĐẶC TẢ API CHI TIẾT CHO 11 LUỒNG NGHIỆP VỤ

### 3.1. `FLOW-AST` — Quản Lý Hồ Sơ Tài Sản Cố Định

| Method | Endpoint | Roles được phép | Điều kiện & Ràng buộc |
| :--- | :--- | :--- | :--- |
| `GET` | `/assets` | All Roles (theo Scope) | `EMPLOYEE`: chỉ tài sản `assignee_id == me`. `DEPT_MANAGER`: thuộc `department_id` của mình. `ASSET_MANAGER` / `SYSTEM_ADMIN`: toàn hệ thống. Hỗ trợ lọc `status`, `lock_state`, `category_id`, `department_id`, `search`. |
| `GET` | `/assets/:id` | All Roles (theo Scope) | Trả chi tiết hồ sơ tài sản, thông số khấu hao, trạng thái khóa `locked_by` và lịch sử gần nhất. |
| `POST` | `/assets` | `ASSET_MANAGER`, `SYSTEM_ADMIN` | Validate `asset_code` unique, `serial_number` unique (sparse), `original_cost > salvage_value >= 0`, `depreciation_start_date >= purchase_date`. Khởi tạo `AVAILABLE + UNLOCKED`, ghi `AUDIT_LOG (ASSET_CREATED)`. |
| `PATCH` | `/assets/:id` | `ASSET_MANAGER`, `SYSTEM_ADMIN` | Cập nhật thông tin hành chính (`name`, `location_code`, `notes`). **Chặn sửa** `original_cost`, `salvage_value`, `useful_life_months`, `depreciation_start_date` nếu đã có kỳ khấu hao `POSTED` hoặc đã phát sinh biến động (trả `409` yêu cầu dùng `FLOW-ADJ`). |

**Request mẫu `POST /assets`:**
```json
{
  "asset_code": "AST-2026-0001",
  "name": "MacBook Pro 14 M3 Pro",
  "category_id": "67569001c3d4e5f6a7b8c901",
  "serial_number": "C02XYZ9988",
  "department_id": "67569002c3d4e5f6a7b8c902",
  "location_code": "LOC-IT-KHO",
  "original_cost": 45000000,
  "salvage_value": 0,
  "purchase_date": "2026-01-10",
  "depreciation_start_date": "2026-02-01",
  "useful_life_months": 36,
  "depreciation_method": "STRAIGHT_LINE",
  "notes": "Máy cấp cho đội phát triển"
}
```

---

### 3.2. `FLOW-ALC` — Cấp Phát Tài Sản

| Method | Endpoint | Roles được phép | Chuyển đổi trạng thái (State Transition) |
| :--- | :--- | :--- | :--- |
| `GET` | `/allocations` | All Roles (theo Scope) | Xem danh sách phiếu cấp phát theo quyền. |
| `POST` | `/allocations` | `EMPLOYEE`, `ASSET_MANAGER` | **Nhánh A (`EMPLOYEE`):** Gửi `category_id`, `target_department_id`, `reason` $\rightarrow$ `asset_id = null`, phiếu `PENDING_APPROVAL`, **chưa khóa tài sản**.<br>**Nhánh B (`ASSET_MANAGER`):** Gửi kèm `asset_id` (`AVAILABLE + UNLOCKED`) $\rightarrow$ khóa `LOCKED_ALLOCATION`, phiếu `PENDING_APPROVAL`. |
| `PATCH` | `/allocations/:id/approve` | `DEPT_MANAGER`, `ASSET_MANAGER` | Nếu `asset_id == null`, `ASSET_MANAGER` bắt buộc truyền `asset_id` (`AVAILABLE + UNLOCKED`) trong body $\rightarrow$ khóa `LOCKED_ALLOCATION`, phiếu chuyển `WAITING_HANDOVER`. |
| `PATCH` | `/allocations/:id/reject` | `DEPT_MANAGER`, `ASSET_MANAGER` | Bắt buộc `reject_reason`. Phiếu $\rightarrow$ `REJECTED`; nếu đã khóa tài sản thì trả `UNLOCKED`. |
| `PATCH` | `/allocations/:id/handover` | `ASSET_MANAGER` | Xuất giao thực tế: phiếu `WAITING_HANDOVER` $\rightarrow$ `PENDING_RECEIPT`. |
| `PATCH` | `/allocations/:id/confirm-receipt` | `EMPLOYEE` (chính `assignee_id`) | Bắt buộc `handover_condition`. Cập nhật `assignee_id`, `department_id`, `operational_status = IN_USE`, `lock_state = UNLOCKED`, phiếu $\rightarrow$ `COMPLETED`, ghi `AUDIT_LOG (ASSET_ALLOCATED)`. |
| `PATCH` | `/allocations/:id/cancel` | Người tạo phiếu / `ASSET_MANAGER` | Chỉ hủy khi chưa `COMPLETED`. Phiếu $\rightarrow$ `CANCELLED`, trả `lock_state = UNLOCKED` (nếu đã gán `asset_id`). |

---

### 3.3. `FLOW-TRF` — Điều Chuyển Nội Bộ Tài Sản

| Method | Endpoint | Roles được phép | Chuyển đổi trạng thái (State Transition) |
| :--- | :--- | :--- | :--- |
| `GET` | `/transfers` | `DEPT_MANAGER`, `ASSET_MANAGER`, `SYSTEM_ADMIN` | Lọc theo phòng nguồn/đích và trạng thái phiếu. |
| `POST` | `/transfers` | `DEPT_MANAGER`, `ASSET_MANAGER` | Điều kiện: `operational_status IN ['IN_USE', 'AVAILABLE']` & `lock_state == UNLOCKED`, có thay đổi phòng hoặc người giữ. Đặt `LOCKED_TRANSFER`, phiếu `PENDING_APPROVAL`. |
| `PATCH` | `/transfers/:id/approve-source` | `DEPT_MANAGER` (phòng nguồn), `ASSET_MANAGER` | Bước 1: Duyệt cho chuyển đi. |
| `PATCH` | `/transfers/:id/approve-target` | `DEPT_MANAGER` (phòng đích), `ASSET_MANAGER` | Bước 2: Duyệt tiếp nhận $\rightarrow$ phiếu chuyển `IN_TRANSIT` (giữ `LOCKED_TRANSFER`). |
| `PATCH` | `/transfers/:id/reject` | `DEPT_MANAGER` (nguồn/đích), `ASSET_MANAGER` | Bắt buộc `reject_reason`. Phiếu $\rightarrow$ `REJECTED`, trả `lock_state = UNLOCKED`. |
| `PATCH` | `/transfers/:id/confirm-receipt` | `to_assignee_id` (nếu có) HOẶC `to_dept_manager` / `ASSET_MANAGER` (nếu về kho) | Cập nhật `department_id = to_department_id`, `assignee_id = to_assignee_id`, `operational_status = (to_assignee_id ? 'IN_USE' : 'AVAILABLE')`, `lock_state = UNLOCKED`, phiếu $\rightarrow$ `COMPLETED`, ghi `AUDIT_LOG (ASSET_TRANSFERRED)`. |
| `PATCH` | `/transfers/:id/dispute` | Bên nhận tại đích | Bắt buộc `dispute_note`. Phiếu $\rightarrow$ `DISPUTED`, **giữ nguyên `LOCKED_TRANSFER`** chờ đối soát. |
| `PATCH` | `/transfers/:id/resolve-dispute` | `ASSET_MANAGER` | Chốt kết quả đối soát sau tranh chấp $\rightarrow$ cập nhật trạng thái tài sản, trả `lock_state = UNLOCKED`, phiếu `COMPLETED`, ghi `AUDIT_LOG`. |

---

### 3.4. `FLOW-MNT` — Thu Hồi & Bảo Trì / Sửa Chữa

#### Cụm 4A: Thu hồi tài sản (`/returns`)
| Method | Endpoint | Roles được phép | Chuyển đổi trạng thái |
| :--- | :--- | :--- | :--- |
| `POST` | `/returns` | `EMPLOYEE` (tài sản mình giữ), `ASSET_MANAGER` | Điều kiện: `IN_USE` & `UNLOCKED`. Đặt `LOCKED_TRANSFER`, phiếu `IN_PROGRESS`. |
| `PATCH` | `/returns/:id/inspect` | `ASSET_MANAGER` | Nghiệm thu theo `inspection_outcome`:<br>• `GOOD_TO_STOCK`: `assignee_id = null`, `AVAILABLE`, `UNLOCKED`, phiếu `COMPLETED`.<br>• `NEED_REPAIR`: `assignee_id = null`, `UNDER_MAINTENANCE`, `UNLOCKED`, phiếu thu hồi `COMPLETED` + tự mở phiếu bảo trì `IN_PROGRESS`.<br>• `BEYOND_REPAIR`: `assignee_id = null`, phiếu thu hồi `COMPLETED` + tự tạo phiếu thanh lý `PENDING_APPROVAL` và giữ `LOCKED_DISPOSAL`. |

#### Cụm 4B: Báo hỏng & Bảo trì (`/maintenances`)
| Method | Endpoint | Roles được phép | Chuyển đổi trạng thái |
| :--- | :--- | :--- | :--- |
| `POST` | `/maintenances/report` | `EMPLOYEE`, `DEPT_MANAGER` | Báo hỏng: tài sản `IN_USE` / `AVAILABLE` & `UNLOCKED`. Giữ `operational_status`, đặt `LOCKED_TRANSFER`, phiếu `REPORTED`. |
| `POST` | `/maintenances` | `ASSET_MANAGER` | Tạo bảo trì trực tiếp: tài sản `IN_USE` / `AVAILABLE` & `UNLOCKED`. Chuyển `UNDER_MAINTENANCE`, giữ `LOCKED_TRANSFER = UNLOCKED`, phiếu `IN_PROGRESS`, ghi `AUDIT_LOG (MAINTENANCE_STARTED)`. |
| `PATCH` | `/maintenances/:id/accept` | `ASSET_MANAGER` | Tiếp nhận phiếu `REPORTED` $\rightarrow$ phiếu `IN_PROGRESS`, tài sản $\rightarrow$ `UNDER_MAINTENANCE`, giải phóng `lock_state = UNLOCKED`. |
| `PATCH` | `/maintenances/:id/complete` | `ASSET_MANAGER` | Nhập `actual_cost`, `repair_result`, `post_status` (`IN_USE` hoặc `AVAILABLE`). Nếu `IN_USE`, check `assignee_id` cũ còn `is_active == true` và cùng phòng ban; nếu `AVAILABLE`, ép `assignee_id = null`. Cập nhật tài sản, phiếu `COMPLETED`, ghi `AUDIT_LOG (MAINTENANCE_COMPLETED)`. |

---

### 3.5. `FLOW-DSP` & `FLOW-LST` — Thanh Lý & Báo Mất Tài Sản

| Method | Endpoint | Roles được phép | Chuyển đổi trạng thái |
| :--- | :--- | :--- | :--- |
| `POST` | `/disposals` | `DEPT_MANAGER`, `ASSET_MANAGER` | Tài sản `!= DISPOSED` & `UNLOCKED`. Đặt `LOCKED_DISPOSAL`, phiếu `PENDING_APPROVAL`. |
| `PATCH` | `/disposals/:id/approve` | `SYSTEM_ADMIN` | Tài sản $\rightarrow$ `DISPOSED` (khóa vĩnh viễn), `assignee_id = null`, `lock_state = UNLOCKED`, phiếu `COMPLETED`, ghi `AUDIT_LOG (ASSET_DISPOSED)`. |
| `PATCH` | `/disposals/:id/reject` | `SYSTEM_ADMIN` | Bắt buộc `reject_reason`. Phiếu $\rightarrow$ `REJECTED`, trả `lock_state = UNLOCKED`. |
| `POST` | `/lost-reports` | `EMPLOYEE`, `DEPT_MANAGER`, `ASSET_MANAGER` | Tài sản `!= DISPOSED` & `UNLOCKED`. Đặt `LOCKED_DISPOSAL`, phiếu `INVESTIGATING`. |
| `PATCH` | `/lost-reports/:id/resolve` | `ASSET_MANAGER`, `SYSTEM_ADMIN` | Theo `resolution_status`:<br>• `FOUND_RESOLVED`: cập nhật lại trạng thái (`IN_USE` / `AVAILABLE` / `UNDER_MAINTENANCE`), `lock_state = UNLOCKED`, ghi `AUDIT_LOG (ASSET_FOUND)`.<br>• `CONFIRMED_LOST`: chuyển tài sản $\rightarrow$ `DISPOSED` (lý do `LOST_VERIFIED`), `assignee_id = null`, `lock_state = UNLOCKED`, lưu `compensation_note`, ghi `AUDIT_LOG (ASSET_LOST_CONFIRMED)`. |

---

### 3.6. `FLOW-DEP` & `FLOW-ADJ` — Khấu Hao Theo Kỳ & Điều Chỉnh Giá Trị

| Method | Endpoint | Roles được phép | Chuyển đổi trạng thái & Logic tính toán |
| :--- | :--- | :--- | :--- |
| `POST` | `/depreciations/periods/:periodKey/generate` | `ASSET_MANAGER` | Tạo hoặc tính lại (`RECALCULATE`) bảng nháp `DRAFT` cho kỳ `YYYY-MM` (chặn nếu kỳ đã `POSTED`). Lọc tài sản `depreciation_start_date <= periodKey`, `status != DISPOSED`, `current_nbv > salvage_value`. |
| `GET` | `/depreciations/periods/:periodKey` | `ASSET_MANAGER`, `SYSTEM_ADMIN` | Xem chi tiết bảng kê khấu hao theo từng tài sản trong kỳ. |
| `POST` | `/depreciations/periods/:periodKey/post` | `ASSET_MANAGER` | **Chốt sổ kỳ (`POSTED`):** Cập nhật hàng loạt `accumulated_depreciation` và `current_nbv` vào collection `assets` trong 1 Transaction, khóa kỳ vĩnh viễn và ghi `AUDIT_LOG (DEPRECIATION_POSTED)`. |
| `POST` | `/adjustments` | `ASSET_MANAGER` | Lập phiếu điều chỉnh nguyên giá / thông số khấu hao (`CAPITAL_UPGRADE` / `PARAM_REVISION`). Đặt `LOCKED_ADJUSTMENT`, phiếu `PENDING_APPROVAL`. |
| `PATCH` | `/adjustments/:id/approve` | `SYSTEM_ADMIN` | Cập nhật `original_cost`, `salvage_value`, `useful_life_months`, tính lại `current_nbv` và `monthly_depreciation` cho các kỳ chưa `POSTED`. Trả `lock_state = UNLOCKED`, phiếu `COMPLETED`, ghi `AUDIT_LOG (ASSET_ADJUSTED)`. |
| `PATCH` | `/adjustments/:id/reject` | `SYSTEM_ADMIN` | Bắt buộc `reject_reason`. Giữ nguyên thông số cũ, trả `lock_state = UNLOCKED`. |

---

### 3.7. `FLOW-STK` — Kiểm Kê Tài Sản & Đối Soát Chênh Lệch

| Method | Endpoint | Roles được phép | Chuyển đổi trạng thái |
| :--- | :--- | :--- | :--- |
| `POST` | `/stocktakes` | `ASSET_MANAGER` | Tạo đợt kiểm kê và bấm `START`: chụp snapshot tài sản thuộc phạm vi (`!= DISPOSED`). Tài sản `UNLOCKED` $\rightarrow$ `LOCKED_STOCKTAKE`. Tài sản đang khóa bởi luồng khác $\rightarrow$ gắn cờ `is_locked_by_other_flow = true` (không ghi đè khóa). |
| `PATCH` | `/stocktakes/:id/items/:assetId` | `DEPT_MANAGER`, `ASSET_MANAGER` | Cập nhật kết quả thực tế (`MATCHED`, `MISPLACED`, `DAMAGED`, `MISSING`). Bắt buộc `note` nếu khác `MATCHED`. |
| `POST` | `/stocktakes/:id/complete` | `ASSET_MANAGER` | Chặn nếu còn dòng `PENDING`.<br>• Dòng `MATCHED` $\rightarrow$ trả `UNLOCKED`.<br>• Dòng lệch (`MISPLACED` / `DAMAGED` / `MISSING`) $\rightarrow$ tự động sinh phiếu xử lý tương ứng và chuyển tiếp thẳng `lock_state` (`LOCKED_TRANSFER` / `LOCKED_DISPOSAL`), ghi `AUDIT_LOG (STOCKTAKE_COMPLETED)`. |

---

### 3.8. `FLOW-RPT` & `FLOW-ADM` — Báo Cáo, Audit Log & Quản Trị Hệ Thống

| Method | Endpoint | Roles được phép | Mô tả nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `GET` | `/reports/summary` | `DEPT_MANAGER`, `ASSET_MANAGER`, `SYSTEM_ADMIN` | Dữ liệu Dashboard KPI & biểu đồ (tài sản theo trạng thái, giá trị theo phòng ban/loại, khấu hao lũy kế) — ép scope `department_id` với `DEPT_MANAGER`. |
| `GET` | `/reports/export` | `DEPT_MANAGER`, `ASSET_MANAGER`, `SYSTEM_ADMIN` | Xuất file `CSV` / `XLSX` / `PDF` theo `type` (`ASSETS`, `DEPRECIATION`, `STOCKTAKE`, `AUDIT_LOG`) và bộ lọc. |
| `GET` | `/audit-logs` | `DEPT_MANAGER`, `ASSET_MANAGER`, `SYSTEM_ADMIN` | Tra cứu nhật ký biến động bất biến theo `asset_id`, `actor_id`, `action`, khoảng thời gian `from_date` – `to_date`. |
| `CRUD` | `/admin/departments` | `SYSTEM_ADMIN` | Tạo/sửa/vô hiệu hóa phòng ban & vị trí (`locations`). Chặn vô hiệu hóa nếu còn tài sản hoạt động hoặc nhân sự thuộc phòng. |
| `CRUD` | `/admin/categories` | `SYSTEM_ADMIN` | Quản lý danh mục loại tài sản & thông số khấu hao mặc định. |
| `CRUD` | `/admin/users` | `SYSTEM_ADMIN` | Quản lý tài khoản, gán `role` & `department_id`. Chặn tự khóa `SYSTEM_ADMIN` duy nhất; cảnh báo thu hồi tài sản khi khóa user đang giữ tài sản `IN_USE`. |

---

## 4. MA TRẬN MIDDLEWARE KIỂM TRA QUYỀN (RBAC + SCOPE GUARDS)

Mỗi request đi qua 3 lớp bảo vệ tuần tự trước khi chạm vào Controller:
1. **`authenticateJWT`:** Giải mã Bearer Token, gắn `req.user = { id, role, department_id }` (kiểm tra `user.is_active == true`).
2. **`authorizeRoles(...allowedRoles)`:** Kiểm tra `allowedRoles.includes(req.user.role)`. Nếu sai trả ngay `403 RBAC_DENIED`.
3. **`enforceDepartmentScope`:**
   * `SYSTEM_ADMIN` và `ASSET_MANAGER`: Toàn quyền truy xuất (`scope = ALL`).
   * `DEPT_MANAGER`: Tự động chèn bộ lọc `department_id: req.user.department_id` vào mọi truy vấn danh sách/báo cáo; khi duyệt phiếu, kiểm tra `ticket.target_department_id == req.user.department_id` (hoặc `from_department_id` với bước 1 điều chuyển).
   * `EMPLOYEE`: Chỉ truy xuất được tài sản có `assignee_id == req.user.id` và các phiếu do chính mình tạo (`requested_by == req.user.id`) hoặc được chỉ định nhận (`assignee_id == req.user.id`).