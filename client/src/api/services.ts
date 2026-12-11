import { apiClient } from './axios';
import type {
  AdjustmentRequest,
  AllocationRequest,
  ApiResponse,
  Asset,
  AssetCategory,
  AuditLog,
  AuthUser,
  DashboardSummary,
  Department,
  DepreciationEntry,
  DepreciationPeriod,
  DisposalRequest,
  LostReport,
  MaintenanceRecord,
  ReturnRequest,
  StocktakeResult,
  StocktakeSession,
  TransferRequest,
  UserSummary,
} from '../types';

// ================= AUTH =================
export const authApi = {
  login: async (identifier: string, password: string) => {
    const res = await apiClient.post<
      ApiResponse<{ access_token: string; refresh_token: string; user: AuthUser }>
    >('/auth/login', { identifier, email: identifier, password });
    return res.data;
  },
  loginWithGoogle: async (credential: string) => {
    const res = await apiClient.post<
      ApiResponse<{ access_token: string; refresh_token: string; user: AuthUser }>
    >('/auth/google', { credential });
    return res.data;
  },
  registerEmployee: async (payload: {
    full_name: string;
    email: string;
    username: string;
    password: string;
    department_id?: string;
  }) => {
    const res = await apiClient.post<
      ApiResponse<{ id: string; employee_code: string; username: string; email: string; full_name: string; role: string }>
    >('/auth/register', payload);
    return res.data;
  },
  listPublicDepartments: async () => {
    const res = await apiClient.get<ApiResponse<Array<{ _id: string; code: string; name: string }>>>(
      '/auth/departments'
    );
    return res.data;
  },
  getMe: async () => {
    const res = await apiClient.get<ApiResponse<UserSummary>>('/auth/me');
    return res.data;
  },
};

// ================= ASSETS =================
export const assetApi = {
  uploadImage: async (data_url: string) => {
    const res = await apiClient.post<ApiResponse<{ image_url: string }>>('/assets/upload-image', { data_url });
    return res.data;
  },
  list: async (params?: {
    status?: string;
    lock_state?: string;
    category_id?: string;
    department_id?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<ApiResponse<Asset[]>>('/assets', { params });
    return res.data;
  },
  getById: async (id: string) => {
    const res = await apiClient.get<ApiResponse<Asset>>(`/assets/${id}`);
    return res.data;
  },
  create: async (payload: {
    asset_code: string;
    name: string;
    category_id: string;
    serial_number?: string;
    department_id: string;
    location_code?: string;
    original_cost: number;
    salvage_value?: number;
    purchase_date: string;
    depreciation_start_date: string;
    useful_life_months: number;
    image_url?: string;
    notes?: string;
  }) => {
    const res = await apiClient.post<ApiResponse<Asset>>('/assets', payload);
    return res.data;
  },
  update: async (
    id: string,
    payload: {
      name?: string;
      location_code?: string | null;
      image_url?: string;
      notes?: string;
    }
  ) => {
    const res = await apiClient.patch<ApiResponse<Asset>>(`/assets/${id}`, payload);
    return res.data;
  },
};

// ================= ALLOCATIONS =================
export const allocationApi = {
  list: async (params?: { status?: string; page?: number; limit?: number }) => {
    const res = await apiClient.get<ApiResponse<AllocationRequest[]>>('/allocations', { params });
    return res.data;
  },
  create: async (payload: {
    category_id: string;
    asset_id?: string | null;
    assignee_id?: string;
    target_department_id?: string;
    expected_handover_date?: string;
    reason: string;
  }) => {
    const res = await apiClient.post<ApiResponse<AllocationRequest>>('/allocations', payload);
    return res.data;
  },
  approve: async (id: string, asset_id?: string) => {
    const res = await apiClient.patch<ApiResponse<AllocationRequest>>(`/allocations/${id}/approve`, {
      asset_id: asset_id || undefined,
    });
    return res.data;
  },
  reject: async (id: string, reject_reason: string) => {
    const res = await apiClient.patch<ApiResponse<AllocationRequest>>(`/allocations/${id}/reject`, { reject_reason });
    return res.data;
  },
  handover: async (id: string) => {
    const res = await apiClient.patch<ApiResponse<AllocationRequest>>(`/allocations/${id}/handover`);
    return res.data;
  },
  confirmReceipt: async (id: string, handover_condition: string) => {
    const res = await apiClient.patch<ApiResponse<AllocationRequest>>(`/allocations/${id}/confirm-receipt`, {
      handover_condition,
    });
    return res.data;
  },
};

// ================= TRANSFERS =================
export const transferApi = {
  list: async (params?: { status?: string; page?: number; limit?: number }) => {
    const res = await apiClient.get<ApiResponse<TransferRequest[]>>('/transfers', { params });
    return res.data;
  },
  create: async (payload: {
    asset_id: string;
    to_department_id: string;
    to_assignee_id?: string | null;
    effective_date: string;
    reason: string;
  }) => {
    const res = await apiClient.post<ApiResponse<TransferRequest>>('/transfers', payload);
    return res.data;
  },
  approveSource: async (id: string) => {
    const res = await apiClient.patch<ApiResponse<TransferRequest>>(`/transfers/${id}/approve-source`);
    return res.data;
  },
  approveTarget: async (id: string) => {
    const res = await apiClient.patch<ApiResponse<TransferRequest>>(`/transfers/${id}/approve-target`);
    return res.data;
  },
  reject: async (id: string, reject_reason: string) => {
    const res = await apiClient.patch<ApiResponse<TransferRequest>>(`/transfers/${id}/reject`, { reject_reason });
    return res.data;
  },
  confirmReceipt: async (id: string) => {
    const res = await apiClient.patch<ApiResponse<TransferRequest>>(`/transfers/${id}/confirm-receipt`);
    return res.data;
  },
  dispute: async (id: string, dispute_note: string) => {
    const res = await apiClient.patch<ApiResponse<TransferRequest>>(`/transfers/${id}/dispute`, { dispute_note });
    return res.data;
  },
};

// ================= RETURNS & MAINTENANCES =================
export const maintenanceApi = {
  listReturns: async (params?: { status?: string }) => {
    const res = await apiClient.get<ApiResponse<ReturnRequest[]>>('/maintenances/returns', { params });
    return res.data;
  },
  createReturn: async (payload: { asset_id: string; reason: string }) => {
    const res = await apiClient.post<ApiResponse<ReturnRequest>>('/maintenances/returns', payload);
    return res.data;
  },
  inspectReturn: async (
    id: string,
    payload: { inspection_outcome: 'GOOD_TO_STOCK' | 'NEED_REPAIR' | 'BEYOND_REPAIR'; inspection_note?: string }
  ) => {
    const res = await apiClient.patch<ApiResponse<{ return_ticket: ReturnRequest; auto_maintenance: MaintenanceRecord | null }>>(
      `/maintenances/returns/${id}/inspect`,
      payload
    );
    return res.data;
  },
  listMaintenances: async (params?: { status?: string }) => {
    const res = await apiClient.get<ApiResponse<MaintenanceRecord[]>>('/maintenances', { params });
    return res.data;
  },
  reportIncident: async (payload: { asset_id: string; issue_description: string }) => {
    const res = await apiClient.post<ApiResponse<MaintenanceRecord>>('/maintenances/report', payload);
    return res.data;
  },
  accept: async (id: string, payload: { vendor_or_technician?: string; estimated_cost?: number }) => {
    const res = await apiClient.patch<ApiResponse<MaintenanceRecord>>(`/maintenances/${id}/accept`, payload);
    return res.data;
  },
  complete: async (
    id: string,
    payload: { actual_cost?: number; repair_result?: string; post_status: 'IN_USE' | 'AVAILABLE' }
  ) => {
    const res = await apiClient.patch<ApiResponse<MaintenanceRecord>>(`/maintenances/${id}/complete`, payload);
    return res.data;
  },
};

// ================= DEPRECIATION =================
export const depreciationApi = {
  listPeriods: async () => {
    const res = await apiClient.get<ApiResponse<DepreciationPeriod[]>>('/depreciations/periods');
    return res.data;
  },
  getPeriodDetail: async (periodKey: string) => {
    const res = await apiClient.get<ApiResponse<{ period: DepreciationPeriod; entries: DepreciationEntry[] }>>(
      `/depreciations/periods/${periodKey}`
    );
    return res.data;
  },
  generateDraft: async (periodKey: string) => {
    const res = await apiClient.post<ApiResponse<{ period: DepreciationPeriod; count: number }>>(
      `/depreciations/periods/${periodKey}/generate`
    );
    return res.data;
  },
  postPeriod: async (periodKey: string) => {
    const res = await apiClient.post<ApiResponse<DepreciationPeriod>>(`/depreciations/periods/${periodKey}/post`);
    return res.data;
  },
};

// ================= LIFECYCLE (ADJ, DSP, LST) =================
export const lifecycleApi = {
  listAdjustments: async () => {
    const res = await apiClient.get<ApiResponse<AdjustmentRequest[]>>('/adjustments');
    return res.data;
  },
  createAdjustment: async (payload: {
    asset_id: string;
    adjustment_type: 'CAPITAL_UPGRADE' | 'PARAM_REVISION';
    original_cost: number;
    salvage_value: number;
    useful_life_months: number;
    reason: string;
  }) => {
    const res = await apiClient.post<ApiResponse<AdjustmentRequest>>('/adjustments', payload);
    return res.data;
  },
  approveAdjustment: async (id: string) => {
    const res = await apiClient.patch<ApiResponse<AdjustmentRequest>>(`/adjustments/${id}/approve`);
    return res.data;
  },
  rejectAdjustment: async (id: string, reject_reason: string) => {
    const res = await apiClient.patch<ApiResponse<AdjustmentRequest>>(`/adjustments/${id}/reject`, { reject_reason });
    return res.data;
  },

  listDisposals: async () => {
    const res = await apiClient.get<ApiResponse<DisposalRequest[]>>('/disposals');
    return res.data;
  },
  createDisposal: async (payload: {
    asset_id: string;
    disposal_reason: 'END_OF_LIFE' | 'BEYOND_REPAIR' | 'LOST_VERIFIED' | 'OBSOLETE';
    disposal_proceeds?: number;
    disposal_date: string;
    notes?: string;
  }) => {
    const res = await apiClient.post<ApiResponse<DisposalRequest>>('/disposals', payload);
    return res.data;
  },
  approveDisposal: async (id: string) => {
    const res = await apiClient.patch<ApiResponse<DisposalRequest>>(`/disposals/${id}/approve`);
    return res.data;
  },
  rejectDisposal: async (id: string, reject_reason: string) => {
    const res = await apiClient.patch<ApiResponse<DisposalRequest>>(`/disposals/${id}/reject`, { reject_reason });
    return res.data;
  },

  listLostReports: async () => {
    const res = await apiClient.get<ApiResponse<LostReport[]>>('/lost-reports');
    return res.data;
  },
  createLostReport: async (payload: {
    asset_id: string;
    incident_date: string;
    incident_location: string;
    description: string;
  }) => {
    const res = await apiClient.post<ApiResponse<LostReport>>('/lost-reports', payload);
    return res.data;
  },
  resolveLostReport: async (
    id: string,
    payload: {
      resolution_status: 'FOUND_RESOLVED' | 'CONFIRMED_LOST';
      restored_status?: 'IN_USE' | 'AVAILABLE' | 'UNDER_MAINTENANCE';
      compensation_note?: string;
    }
  ) => {
    const res = await apiClient.patch<ApiResponse<LostReport>>(`/lost-reports/${id}/resolve`, payload);
    return res.data;
  },
};

// ================= STOCKTAKES =================
export const stocktakeApi = {
  list: async () => {
    const res = await apiClient.get<ApiResponse<StocktakeSession[]>>('/stocktakes');
    return res.data;
  },
  getById: async (id: string) => {
    const res = await apiClient.get<ApiResponse<StocktakeSession>>(`/stocktakes/${id}`);
    return res.data;
  },
  create: async (payload: {
    title: string;
    scope_type: 'ALL' | 'DEPARTMENT' | 'LOCATION';
    department_id?: string | null;
    location_code?: string | null;
    start_date: string;
    end_date: string;
  }) => {
    const res = await apiClient.post<ApiResponse<StocktakeSession>>('/stocktakes', payload);
    return res.data;
  },
  updateItem: async (id: string, assetId: string, payload: { result: StocktakeResult; note?: string }) => {
    const res = await apiClient.patch<ApiResponse<unknown>>(`/stocktakes/${id}/items/${assetId}`, payload);
    return res.data;
  },
  complete: async (id: string) => {
    const res = await apiClient.post<
      ApiResponse<{
        stocktake: StocktakeSession;
        stats: { total: number; matched: number; misplaced: number; damaged: number; missing: number };
        generated_follow_ups: Array<{ type: string; code: string; asset_id: string }>;
      }>
    >(`/stocktakes/${id}/complete`);
    return res.data;
  },
};

// ================= REPORTS & AUDIT =================
export const reportApi = {
  getSummary: async () => {
    const res = await apiClient.get<ApiResponse<DashboardSummary>>('/reports/summary');
    return res.data;
  },
  getAuditLogs: async (params?: { asset_id?: string; actor_id?: string; action?: string; page?: number; limit?: number }) => {
    const res = await apiClient.get<ApiResponse<AuditLog[]>>('/audit-logs', { params });
    return res.data;
  },
};

// ================= ADMIN & LOOKUPS =================
export const adminApi = {
  listDepartments: async () => {
    const res = await apiClient.get<ApiResponse<Department[]>>('/admin/departments');
    return res.data;
  },
  createDepartment: async (payload: {
    code: string;
    name: string;
    manager_id?: string | null;
    locations?: Array<{ code: string; name: string }>;
  }) => {
    const res = await apiClient.post<ApiResponse<Department>>('/admin/departments', payload);
    return res.data;
  },
  updateDepartment: async (
    id: string,
    payload: { name?: string; manager_id?: string | null; locations?: Array<{ code: string; name: string }>; is_active?: boolean }
  ) => {
    const res = await apiClient.patch<ApiResponse<Department>>(`/admin/departments/${id}`, payload);
    return res.data;
  },

  listCategories: async () => {
    const res = await apiClient.get<ApiResponse<AssetCategory[]>>('/admin/categories');
    return res.data;
  },
  createCategory: async (payload: {
    code: string;
    name: string;
    default_useful_life_months?: number;
    description?: string;
  }) => {
    const res = await apiClient.post<ApiResponse<AssetCategory>>('/admin/categories', payload);
    return res.data;
  },
  updateCategory: async (
    id: string,
    payload: { name?: string; default_useful_life_months?: number; description?: string; is_active?: boolean }
  ) => {
    const res = await apiClient.patch<ApiResponse<AssetCategory>>(`/admin/categories/${id}`, payload);
    return res.data;
  },

  listUsers: async () => {
    const res = await apiClient.get<ApiResponse<UserSummary[]>>('/admin/users');
    return res.data;
  },
  createUser: async (payload: {
    employee_code: string;
    username?: string;
    email: string;
    password?: string;
    full_name: string;
    role: string;
    department_id?: string | null;
  }) => {
    const res = await apiClient.post<ApiResponse<UserSummary>>('/admin/users', payload);
    return res.data;
  },
  updateUser: async (
    id: string,
    payload: {
      full_name?: string;
      username?: string;
      role?: string;
      department_id?: string | null;
      is_active?: boolean;
      password?: string;
    }
  ) => {
    const res = await apiClient.patch<ApiResponse<UserSummary>>(`/admin/users/${id}`, payload);
    return res.data;
  },
};
