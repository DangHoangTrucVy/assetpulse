import swaggerJsdoc from 'swagger-jsdoc';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AssetPulse API v1.1',
      version: '1.1.0',
      description:
        'API Hệ thống Quản lý Tài sản Cố định, Khấu hao & Điều chuyển Nội bộ (11 Business Workflows + Atomic Lock Engine)',
    },
    servers: [
      {
        url: 'http://localhost:5000/api/v1',
        description: 'Local Development Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error_code: { type: 'string', example: 'ASSET_LOCKED' },
            message: { type: 'string', example: 'Tài sản đang bị khóa bởi chứng từ khác' },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Xác thực & Thông tin tài khoản' },
      { name: 'Assets (FLOW-AST)', description: 'Quản lý hồ sơ tài sản cố định' },
      { name: 'Allocations (FLOW-ALC)', description: 'Cấp phát tài sản' },
      { name: 'Transfers (FLOW-TRF)', description: 'Điều chuyển nội bộ 2 bước duyệt' },
      { name: 'Maintenances (FLOW-MNT)', description: 'Thu hồi & Bảo trì sửa chữa' },
      { name: 'Depreciations (FLOW-DEP)', description: 'Tính & chốt khấu hao theo kỳ' },
      { name: 'Lifecycle (ADJ / DSP / LST)', description: 'Điều chỉnh giá, Thanh lý & Báo mất' },
      { name: 'Stocktakes (FLOW-STK)', description: 'Kiểm kê & Đối soát chênh lệch' },
      { name: 'Reports & Audit (FLOW-RPT)', description: 'Báo cáo KPI & Nhật ký bất biến' },
      { name: 'Admin (FLOW-ADM)', description: 'Quản trị Phòng ban, Danh mục & User' },
    ],
    paths: {
      '/health': {
        get: {
          tags: ['Auth'],
          summary: 'Kiểm tra trạng thái Server',
          security: [],
          responses: { 200: { description: 'OK' } },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Đăng nhập lấy JWT Access Token',
          security: [],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', example: 'manager.asset@assetpulse.vn' },
                    password: { type: 'string', example: '123456' },
                  },
                },
              },
            },
          },
          responses: { 200: { description: 'Đăng nhập thành công' } },
        },
      },
      '/auth/me': {
        get: {
          tags: ['Auth'],
          summary: 'Lấy thông tin user hiện tại từ Token',
          responses: { 200: { description: 'OK' } },
        },
      },
      '/assets': {
        get: {
          tags: ['Assets (FLOW-AST)'],
          summary: 'Danh sách tài sản (tự động lọc theo Scope & Role)',
          parameters: [
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['AVAILABLE', 'IN_USE', 'UNDER_MAINTENANCE', 'DISPOSED'] } },
            { name: 'lock_state', in: 'query', schema: { type: 'string' } },
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          ],
          responses: { 200: { description: 'Danh sách tài sản' } },
        },
        post: {
          tags: ['Assets (FLOW-AST)'],
          summary: 'Tạo hồ sơ tài sản cố định mới',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['asset_code', 'name', 'category_id', 'department_id', 'original_cost', 'purchase_date', 'depreciation_start_date', 'useful_life_months'],
                  properties: {
                    asset_code: { type: 'string', example: 'AST-2026-0099' },
                    name: { type: 'string', example: 'MacBook Pro 16 M3 Max' },
                    category_id: { type: 'string' },
                    serial_number: { type: 'string', example: 'SN-MBP-99' },
                    department_id: { type: 'string' },
                    location_code: { type: 'string', example: 'LOC-IT-01' },
                    original_cost: { type: 'number', example: 60000000 },
                    salvage_value: { type: 'number', example: 0 },
                    purchase_date: { type: 'string', format: 'date', example: '2026-05-01' },
                    depreciation_start_date: { type: 'string', format: 'date', example: '2026-05-01' },
                    useful_life_months: { type: 'integer', example: 36 },
                  },
                },
              },
            },
          },
          responses: { 201: { description: 'Tạo tài sản thành công' } },
        },
      },
      '/assets/{id}': {
        get: {
          tags: ['Assets (FLOW-AST)'],
          summary: 'Chi tiết tài sản kèm 20 bản ghi Audit Log gần nhất',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Chi tiết tài sản' } },
        },
      },
      '/allocations': {
        get: { tags: ['Allocations (FLOW-ALC)'], summary: 'Danh sách phiếu cấp phát', responses: { 200: { description: 'OK' } } },
        post: {
          tags: ['Allocations (FLOW-ALC)'],
          summary: 'Tạo yêu cầu / phiếu cấp phát tài sản',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['category_id', 'reason'],
                  properties: {
                    category_id: { type: 'string' },
                    asset_id: { type: 'string', nullable: true },
                    assignee_id: { type: 'string' },
                    target_department_id: { type: 'string' },
                    reason: { type: 'string', example: 'Cấp laptop cho nhân sự mới' },
                  },
                },
              },
            },
          },
          responses: { 201: { description: 'Tạo phiếu thành công' } },
        },
      },
      '/allocations/{id}/approve': {
        patch: {
          tags: ['Allocations (FLOW-ALC)'],
          summary: 'Phê duyệt phiếu cấp phát (và gán asset_id nếu chưa có)',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { asset_id: { type: 'string' } } } } } },
          responses: { 200: { description: 'Đã duyệt' } },
        },
      },
      '/allocations/{id}/handover': {
        patch: {
          tags: ['Allocations (FLOW-ALC)'],
          summary: 'Asset Manager xuất bàn giao tài sản',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Đã xuất bàn giao' } },
        },
      },
      '/allocations/{id}/confirm-receipt': {
        patch: {
          tags: ['Allocations (FLOW-ALC)'],
          summary: 'Employee xác nhận nhận tài sản (mở khóa & chuyển IN_USE)',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', required: ['handover_condition'], properties: { handover_condition: { type: 'string', example: 'Nguyên seal, đầy đủ sạc' } } } } },
          },
          responses: { 200: { description: 'Hoàn tất nhận' } },
        },
      },
      '/transfers': {
        get: { tags: ['Transfers (FLOW-TRF)'], summary: 'Danh sách phiếu điều chuyển', responses: { 200: { description: 'OK' } } },
        post: {
          tags: ['Transfers (FLOW-TRF)'],
          summary: 'Lập phiếu điều chuyển nội bộ',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['asset_id', 'to_department_id', 'effective_date', 'reason'],
                  properties: {
                    asset_id: { type: 'string' },
                    to_department_id: { type: 'string' },
                    to_assignee_id: { type: 'string', nullable: true },
                    effective_date: { type: 'string', format: 'date', example: '2026-06-01' },
                    reason: { type: 'string', example: 'Luân chuyển thiết bị sang phòng HR' },
                  },
                },
              },
            },
          },
          responses: { 201: { description: 'OK' } },
        },
      },
      '/transfers/{id}/approve-source': {
        patch: { tags: ['Transfers (FLOW-TRF)'], summary: 'Duyệt bước 1 (Phòng nguồn)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      },
      '/transfers/{id}/approve-target': {
        patch: { tags: ['Transfers (FLOW-TRF)'], summary: 'Duyệt bước 2 (Phòng đích -> IN_TRANSIT)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      },
      '/transfers/{id}/confirm-receipt': {
        patch: { tags: ['Transfers (FLOW-TRF)'], summary: 'Xác nhận nhận điều chuyển tại đích', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      },
      '/maintenances/returns': {
        post: {
          tags: ['Maintenances (FLOW-MNT)'],
          summary: 'Tạo phiếu thu hồi/trả tài sản',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['asset_id', 'reason'], properties: { asset_id: { type: 'string' }, reason: { type: 'string' } } } } } },
          responses: { 201: { description: 'OK' } },
        },
      },
      '/maintenances/returns/{id}/inspect': {
        patch: {
          tags: ['Maintenances (FLOW-MNT)'],
          summary: 'Nghiệm thu thu hồi (GOOD_TO_STOCK | NEED_REPAIR | BEYOND_REPAIR)',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['inspection_outcome'], properties: { inspection_outcome: { type: 'string', enum: ['GOOD_TO_STOCK', 'NEED_REPAIR', 'BEYOND_REPAIR'] }, inspection_note: { type: 'string' } } } } } },
          responses: { 200: { description: 'OK' } },
        },
      },
      '/maintenances/report': {
        post: {
          tags: ['Maintenances (FLOW-MNT)'],
          summary: 'Báo hỏng thiết bị',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['asset_id', 'issue_description'], properties: { asset_id: { type: 'string' }, issue_description: { type: 'string' } } } } } },
          responses: { 201: { description: 'OK' } },
        },
      },
      '/depreciations/periods': {
        get: { tags: ['Depreciations (FLOW-DEP)'], summary: 'Danh sách các kỳ khấu hao', responses: { 200: { description: 'OK' } } },
      },
      '/depreciations/periods/{periodKey}/generate': {
        post: {
          tags: ['Depreciations (FLOW-DEP)'],
          summary: 'Chạy bảng tính khấu hao nháp (DRAFT) cho kỳ YYYY-MM',
          parameters: [{ name: 'periodKey', in: 'path', required: true, schema: { type: 'string', example: '2026-05' } }],
          responses: { 200: { description: 'OK' } },
        },
      },
      '/depreciations/periods/{periodKey}/post': {
        post: {
          tags: ['Depreciations (FLOW-DEP)'],
          summary: 'Chốt sổ kỳ khấu hao (POSTED)',
          parameters: [{ name: 'periodKey', in: 'path', required: true, schema: { type: 'string', example: '2026-05' } }],
          responses: { 200: { description: 'OK' } },
        },
      },
      '/adjustments': {
        get: { tags: ['Lifecycle (ADJ / DSP / LST)'], summary: 'Danh sách phiếu điều chỉnh nguyên giá', responses: { 200: { description: 'OK' } } },
        post: { tags: ['Lifecycle (ADJ / DSP / LST)'], summary: 'Lập phiếu điều chỉnh giá trị / thông số khấu hao', responses: { 201: { description: 'OK' } } },
      },
      '/disposals': {
        get: { tags: ['Lifecycle (ADJ / DSP / LST)'], summary: 'Danh sách phiếu thanh lý', responses: { 200: { description: 'OK' } } },
        post: { tags: ['Lifecycle (ADJ / DSP / LST)'], summary: 'Lập phiếu thanh lý tài sản', responses: { 201: { description: 'OK' } } },
      },
      '/lost-reports': {
        get: { tags: ['Lifecycle (ADJ / DSP / LST)'], summary: 'Danh sách biên bản báo mất', responses: { 200: { description: 'OK' } } },
        post: { tags: ['Lifecycle (ADJ / DSP / LST)'], summary: 'Lập biên bản báo mất tài sản', responses: { 201: { description: 'OK' } } },
      },
      '/stocktakes': {
        get: { tags: ['Stocktakes (FLOW-STK)'], summary: 'Danh sách các đợt kiểm kê', responses: { 200: { description: 'OK' } } },
        post: { tags: ['Stocktakes (FLOW-STK)'], summary: 'Mở đợt kiểm kê & chụp snapshot khóa tài sản', responses: { 201: { description: 'OK' } } },
      },
      '/reports/summary': {
        get: { tags: ['Reports & Audit (FLOW-RPT)'], summary: 'Báo cáo tổng hợp Dashboard KPI & cơ cấu tài sản', responses: { 200: { description: 'OK' } } },
      },
      '/audit-logs': {
        get: { tags: ['Reports & Audit (FLOW-RPT)'], summary: 'Tra cứu nhật ký biến động bất biến (Audit Log)', responses: { 200: { description: 'OK' } } },
      },
      '/admin/departments': {
        get: { tags: ['Admin (FLOW-ADM)'], summary: 'Danh sách phòng ban & vị trí', responses: { 200: { description: 'OK' } } },
      },
      '/admin/categories': {
        get: { tags: ['Admin (FLOW-ADM)'], summary: 'Danh sách loại tài sản', responses: { 200: { description: 'OK' } } },
      },
      '/admin/users': {
        get: { tags: ['Admin (FLOW-ADM)'], summary: 'Danh sách người dùng hệ thống', responses: { 200: { description: 'OK' } } },
      },
    },
  },
  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);