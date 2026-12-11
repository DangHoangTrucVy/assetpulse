export type UserRole = 'EMPLOYEE' | 'DEPT_MANAGER' | 'ASSET_MANAGER' | 'SYSTEM_ADMIN';

export type OperationalStatus = 'AVAILABLE' | 'IN_USE' | 'UNDER_MAINTENANCE' | 'DISPOSED';

export type LockState =
  | 'UNLOCKED'
  | 'LOCKED_ALLOCATION'
  | 'LOCKED_TRANSFER'
  | 'LOCKED_ADJUSTMENT'
  | 'LOCKED_DISPOSAL'
  | 'LOCKED_STOCKTAKE';

export type LockReferenceType =
  | 'ALLOCATION'
  | 'TRANSFER'
  | 'RETURN'
  | 'MAINTENANCE'
  | 'ADJUSTMENT'
  | 'DISPOSAL'
  | 'LOST_REPORT'
  | 'STOCKTAKE';

export type TicketStatus =
  | 'REPORTED'
  | 'PENDING_APPROVAL'
  | 'WAITING_HANDOVER'
  | 'PENDING_RECEIPT'
  | 'IN_TRANSIT'
  | 'IN_PROGRESS'
  | 'DISPUTED'
  | 'INVESTIGATING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'FOUND_RESOLVED'
  | 'CONFIRMED_LOST';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  warning?: string | null;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface LocationItem {
  code: string;
  name: string;
}

export interface Department {
  _id: string;
  code: string;
  name: string;
  manager_id?: UserSummary | string | null;
  locations: LocationItem[];
  is_active: boolean;
  created_at?: string;
}

export interface AssetCategory {
  _id: string;
  code: string;
  name: string;
  default_useful_life_months: number;
  description?: string;
  is_active?: boolean;
}

export interface UserSummary {
  _id: string;
  id?: string;
  employee_code: string;
  username?: string;
  email?: string;
  full_name: string;
  role?: UserRole;
  department_id?: Department | string | null;
  registration_source?: 'ADMIN_CREATED' | 'SELF_REGISTERED';
  is_active?: boolean;
}

export interface AuthUser {
  id: string;
  employee_code: string;
  username?: string;
  email: string;
  full_name: string;
  role: UserRole;
  department: { _id: string; code: string; name: string; locations?: LocationItem[] } | null;
}

export interface AssetFinancials {
  original_cost: number;
  salvage_value: number;
  purchase_date: string;
  depreciation_start_date: string;
  useful_life_months: number;
  depreciation_method: 'STRAIGHT_LINE';
  monthly_depreciation: number;
  accumulated_depreciation: number;
  current_nbv: number;
}

export interface LockedByInfo {
  type: LockReferenceType | null;
  id: string | null;
  code: string | null;
}

export interface Asset {
  _id: string;
  asset_code: string;
  name: string;
  category_id: AssetCategory | string;
  serial_number?: string;
  department_id: Department | string;
  location_code?: string | null;
  assignee_id?: UserSummary | string | null;
  image_url?: string;
  financials: AssetFinancials;
  operational_status: OperationalStatus;
  lock_state: LockState;
  locked_by?: LockedByInfo;
  notes?: string;
  created_at?: string;
  updated_at?: string;
  audit_logs?: AuditLog[];
}

export interface AuditLog {
  _id: string;
  asset_id: { _id: string; asset_code: string; name: string } | string;
  actor_id: { _id: string; employee_code: string; full_name: string; role: UserRole } | string;
  action: string;
  reference_type?: LockReferenceType | null;
  reference_id?: string | null;
  old_value?: Record<string, unknown> | null;
  new_value?: Record<string, unknown> | null;
  reason?: string;
  created_at: string;
}

export interface AllocationRequest {
  _id: string;
  request_code: string;
  category_id: AssetCategory | string;
  asset_id?: Asset | string | null;
  requested_by: UserSummary | string;
  assignee_id: UserSummary | string;
  target_department_id: Department | string;
  expected_handover_date?: string | null;
  reason: string;
  status: TicketStatus;
  approved_by?: UserSummary | string | null;
  approved_at?: string | null;
  reject_reason?: string;
  handover_condition?: string;
  received_at?: string | null;
  created_at: string;
}

export interface TransferRequest {
  _id: string;
  transfer_code: string;
  asset_id: Asset | string;
  created_by: UserSummary | string;
  from_department_id: Department | string;
  from_assignee_id?: UserSummary | string | null;
  to_department_id: Department | string;
  to_assignee_id?: UserSummary | string | null;
  effective_date: string;
  reason: string;
  status: TicketStatus;
  approvals?: {
    from_manager?: { by?: string | null; at?: string | null };
    to_manager?: { by?: string | null; at?: string | null };
  };
  reject_reason?: string;
  dispute_note?: string;
  received_by?: string | null;
  received_at?: string | null;
  created_at: string;
}

export interface ReturnRequest {
  _id: string;
  return_code: string;
  asset_id: Asset | string;
  returned_by: UserSummary | string;
  processed_by?: UserSummary | string | null;
  reason: string;
  inspection_outcome?: 'GOOD_TO_STOCK' | 'NEED_REPAIR' | 'BEYOND_REPAIR' | null;
  inspection_note?: string;
  status: TicketStatus;
  completed_at?: string | null;
  created_at: string;
}

export interface MaintenanceRecord {
  _id: string;
  maintenance_code: string;
  asset_id: Asset | string;
  created_by: UserSummary | string;
  type: 'PREVENTIVE' | 'CORRECTIVE';
  issue_description: string;
  vendor_or_technician?: string;
  estimated_cost: number;
  actual_cost: number;
  repair_result?: string;
  post_status?: OperationalStatus | null;
  status: TicketStatus;
  accepted_by?: UserSummary | string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at: string;
}

export interface DepreciationPeriod {
  _id: string;
  period_key: string;
  status: 'DRAFT' | 'POSTED';
  total_assets: number;
  total_depreciation_amount: number;
  generated_by?: UserSummary | string | null;
  posted_by?: UserSummary | string | null;
  posted_at?: string | null;
  created_at?: string;
}

export interface DepreciationEntry {
  _id: string;
  period_key: string;
  asset_id: Asset | string;
  original_cost_snapshot: number;
  salvage_value_snapshot: number;
  nbv_before: number;
  depreciation_amount: number;
  accumulated_after: number;
  nbv_after: number;
  status: 'DRAFT' | 'POSTED';
}

export interface AdjustmentRequest {
  _id: string;
  adjustment_code: string;
  asset_id: Asset | string;
  created_by: UserSummary | string;
  adjustment_type: 'CAPITAL_UPGRADE' | 'PARAM_REVISION';
  old_financials: {
    original_cost: number;
    salvage_value: number;
    useful_life_months: number;
    monthly_depreciation?: number;
    current_nbv?: number;
  };
  new_financials: {
    original_cost: number;
    salvage_value: number;
    useful_life_months: number;
  };
  reason: string;
  status: TicketStatus;
  approved_by?: UserSummary | string | null;
  approved_at?: string | null;
  reject_reason?: string;
  created_at: string;
}

export interface DisposalRequest {
  _id: string;
  disposal_code: string;
  asset_id: Asset | string;
  created_by: UserSummary | string;
  disposal_reason: 'END_OF_LIFE' | 'BEYOND_REPAIR' | 'LOST_VERIFIED' | 'OBSOLETE';
  disposal_proceeds: number;
  nbv_at_disposal: number;
  disposal_date: string;
  notes?: string;
  status: TicketStatus;
  approved_by?: UserSummary | string | null;
  approved_at?: string | null;
  reject_reason?: string;
  created_at: string;
}

export interface LostReport {
  _id: string;
  lost_code: string;
  asset_id: Asset | string;
  reported_by: UserSummary | string;
  incident_date: string;
  incident_location: string;
  description: string;
  status: TicketStatus;
  resolved_by?: UserSummary | string | null;
  resolved_at?: string | null;
  compensation_note?: string;
  created_at: string;
}

export type StocktakeResult = 'PENDING' | 'MATCHED' | 'MISPLACED' | 'DAMAGED' | 'MISSING';

export interface StocktakeItem {
  asset_id: Asset | string;
  expected_department_id: Department | string;
  expected_assignee_id?: UserSummary | string | null;
  expected_status: OperationalStatus;
  is_locked_by_other_flow: boolean;
  other_flow_code?: string | null;
  result: StocktakeResult;
  note?: string;
  checked_by?: string | null;
  checked_at?: string | null;
}

export interface StocktakeSession {
  _id: string;
  stocktake_code: string;
  title: string;
  scope_type: 'ALL' | 'DEPARTMENT' | 'LOCATION';
  department_id?: Department | string | null;
  location_code?: string | null;
  start_date: string;
  end_date: string;
  status: 'IN_PROGRESS' | 'COMPLETED';
  created_by: UserSummary | string;
  completed_by?: UserSummary | string | null;
  completed_at?: string | null;
  items?: StocktakeItem[];
  created_at: string;
}

export interface DashboardSummary {
  totals: {
    total_assets: number;
    total_original_cost: number;
    total_accumulated_dep: number;
    total_nbv: number;
  };
  status_breakdown: Array<{
    _id: OperationalStatus;
    count: number;
    total_original_cost: number;
    total_accumulated_dep: number;
    total_nbv: number;
  }>;
  department_valuation: Array<{
    department_id: string;
    department_code: string;
    department_name: string;
    asset_count: number;
    total_original_cost: number;
    total_nbv: number;
  }>;
  pending_tickets: {
    allocations: number;
    transfers: number;
    disposals: number;
    adjustments: number;
  };
}
