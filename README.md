# AssetPulse — Fixed Asset, Depreciation & Internal Transfer Management System

> **Môn học:** WDP301 — Web Development Project  
> **Phiên bản đặc tả:** SRS v1.1 (Tightened & Complete Specification)  
> **Tech Stack:** MERN Stack (MongoDB, Express.js, React + TypeScript, Node.js)

---

## 1. Giới thiệu Dự án
**AssetPulse** là nền tảng web quản lý toàn diện vòng đời tài sản cố định trong doanh nghiệp/tổ chức — từ khâu tiếp nhận hồ sơ, cấp phát, điều chuyển nội bộ, thu hồi, bảo trì, tính khấu hao theo kỳ kế toán, kiểm kê đối soát chênh lệch cho đến thanh lý[cite: 2, 3].

Hệ thống được thiết kế xoay quanh **4 nguyên tắc chốt chặn "Không khe hở"**:
1. **Tách bạch 2 lớp trạng thái & định danh khóa (`assets`):** Phân tách rõ trạng thái vận hành vật lý (`operational_status`: `AVAILABLE`, `IN_USE`, `UNDER_MAINTENANCE`, `DISPOSED`) với cờ khóa luồng giao dịch (`lock_state`: `UNLOCKED`, `LOCKED_ALLOCATION`, `LOCKED_TRANSFER`, `LOCKED_ADJUSTMENT`, `LOCKED_DISPOSAL`, `LOCKED_STOCKTAKE`) kèm cặp truy vết trực tiếp `locked_by` (`type`, `id`, `code`).
2. **Kiểm soát xung đột nguyên tử (Atomic State Machine):** Tài sản chỉ được phép khởi tạo luồng nghiệp vụ mới khi thỏa mãn đồng thời điều kiện trạng thái vận hành và `lock_state == UNLOCKED`, thực thi bên trong MongoDB ACID Transaction.
3. **Nhật ký kiểm toán bất biến (`audit_logs`):** Mọi biến động về người giữ, phòng ban, nguyên giá, thông số khấu hao và vòng đời trạng thái đều đi qua chứng từ hợp lệ và lưu vết không thể chỉnh sửa/xóa.
4. **Phân quyền kép (`RBAC + Department Scope`):** Kiểm tra đồng thời vai trò (`EMPLOYEE`, `DEPT_MANAGER`, `ASSET_MANAGER`, `SYSTEM_ADMIN`) và phạm vi đơn vị quản lý trên mọi API endpoint.

---

## 2. Kiến trúc & Công nghệ Sử dụng
* **Frontend (`/client`):** React 18, Vite, TypeScript, Tailwind CSS, TanStack Query (React Query), React Router DOM, Axios, Lucide Icons.
* **Backend (`/server`):** Node.js, Express.js, Mongoose ODM (MongoDB Replica Set hỗ trợ Multi-document Transactions), JWT (Access & Refresh Token), Bcryptjs.
* **Cơ sở dữ liệu:** MongoDB (15 Collections thiết kế theo mô hình Hybrid Reference & Embedded Snapshot).

---

## 3. Cấu trúc Thư mục Dự án

```text
assetpulse/
├── docs/                          # Hồ sơ tài liệu WDP301 (SRS v1.1, SDS Database DBML, Tasks Log)
├── server/                        # Backend REST API & State Machine
│   ├── src/
│   │   ├── config/                # Cấu hình kết nối MongoDB & biến môi trường
│   │   ├── constants/             # Định nghĩa Enum trạng thái, cờ khóa & phân quyền
│   │   ├── middlewares/           # Xác thực JWT, kiểm tra RBAC + Scope & xử lý lỗi
│   │   ├── models/                # 15 Mongoose Schemas (Asset, AuditLog, Transfer...)
│   │   ├── services/              # Logic nghiệp vụ & Atomic Lock Transaction Engine
│   │   ├── controllers/           # Tiếp nhận & phản hồi HTTP Request
│   │   ├── routes/                # Định tuyến API theo 11 luồng nghiệp vụ
│   │   └── utils/                 # Tiện ích sinh mã chứng từ & tính khấu hao
│   └── package.json
├── client/                        # Frontend Web Application (React + TypeScript)
│   ├── src/
│   │   ├── api/                   # Cấu hình Axios & dịch vụ gọi API
│   │   ├── types/                 # TypeScript Interfaces đồng bộ với Backend
│   │   ├── constants/             # Cấu hình màu sắc Badge trạng thái & phân quyền UI
│   │   ├── components/            # Component dùng chung (StatusBadge, LockBanner, Layout...)
│   │   └── pages/                 # Các màn hình nghiệp vụ theo 4 vai trò người dùng
│   └── package.json
├── .gitignore
└── README.md
