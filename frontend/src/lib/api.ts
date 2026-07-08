// Typed API client for the CoverIQ FastAPI backend (TRD §5).
// Typed interfaces are a deliberate "engineered, not vibe-coded" signal (TRD §7).

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

// --------------------------------------------------------------------------- //
// Types (mirror backend/models.py)
// --------------------------------------------------------------------------- //

export type CoverageTier = "low" | "medium" | "high";

export interface BranchSummary {
  branch_id: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  service_radius_km: number;
  officer_count: number;
  active_officer_count: number;
  lead_count: number;
  coverage_pct: number;
  coverage_tier: CoverageTier;
}

export interface Officer {
  officer_id: string;
  branch_id: string;
  name: string;
  daily_capacity: number;
  status: "active" | "on_leave";
}

export interface AssignedLead {
  allocation_id: string | null;
  lead_id: string;
  lat: number;
  lng: number;
  priority: number;
  rank: number;
  pincode: string;
  adjusted: boolean;
}

export interface OfficerAllocation {
  officer_id: string;
  name: string;
  zone_id: number;
  color_idx: number;
  capacity: number;
  assigned_leads: AssignedLead[];
}

export interface AllocationMetrics {
  coverage_pct: number;
  overlap_incidents: number;
  gap_zones_remaining: number;
  avg_visits_per_officer: number;
  utilization_std: number;
}

export interface GenerateResponse {
  branch_id: string;
  date: string;
  status: "proposed" | "approved";
  officers: OfficerAllocation[];
  unassigned_lead_ids: string[];
  metrics: AllocationMetrics;
}

export interface SideMetrics {
  coverage_pct: number;
  overlap_incidents: number;
  gap_zones: number;
  avg_visits_per_officer: number;
  utilization_std: number;
}

export interface AfterZone {
  officer_id: string;
  name: string;
  zone_id: number;
  color_idx: number;
  points: [number, number][];
}

export interface BeforeAfterResponse {
  branch_id: string;
  date: string;
  before: { metrics: SideMetrics; heat: [number, number, number][] };
  after: { metrics: SideMetrics; zones: AfterZone[] };
}

export interface GapItem {
  pincode: string;
  locality: string;
  lead_count: number;
  last_visited: string | null;
  days_since_visit: number | null;
  max_priority: number;
  nearest_officer: string | null;
}

export interface RegionBranchStat {
  branch_id: string;
  city: string;
  coverage_before_pct: number;
  coverage_after_pct: number;
  overlap_before: number;
  overlap_after: number;
  utilization_std_before: number;
  utilization_std_after: number;
}

export interface RegionSummary {
  branches: RegionBranchStat[];
  total_officers: number;
  total_leads: number;
  avg_coverage_before_pct: number;
  avg_coverage_after_pct: number;
  coverage_uplift_pct: number;
  new_hires: number;
}

export interface Task {
  allocation_id: string;
  lead_id: string;
  rank: number;
  lat: number;
  lng: number;
  priority: number;
  pincode: string;
  locality: string;
  adjusted: boolean;
  visit_status: string | null;
  maps_url: string;
}

export interface MyDayResponse {
  officer_id: string;
  officer_name: string;
  branch_id: string;
  date: string;
  total: number;
  completed: number;
  tasks: Task[];
}

// --------------------------------------------------------------------------- //
// Fetch helpers
// --------------------------------------------------------------------------- //

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  branches: () => fetch(`${API_BASE}/branches`).then(j<BranchSummary[]>),

  officers: (branchId: string) =>
    fetch(`${API_BASE}/branches/${branchId}/officers`).then(j<Officer[]>),

  generate: (branchId: string) =>
    fetch(`${API_BASE}/branches/${branchId}/allocation/generate`, {
      method: "POST",
    }).then(j<GenerateResponse>),

  today: (branchId: string) =>
    fetch(`${API_BASE}/branches/${branchId}/allocation/today`).then(
      j<GenerateResponse>,
    ),

  beforeAfter: (branchId: string) =>
    fetch(`${API_BASE}/branches/${branchId}/coverage/before-after`).then(
      j<BeforeAfterResponse>,
    ),

  gaps: (branchId: string, state: "before" | "after" = "before") =>
    fetch(`${API_BASE}/branches/${branchId}/gaps?state=${state}`).then(
      j<GapItem[]>,
    ),

  reassign: (
    branchId: string,
    allocationId: string,
    leadId: string,
    newOfficerId: string,
  ) =>
    fetch(
      `${API_BASE}/branches/${branchId}/allocation/${allocationId}/reassign`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead_id: leadId, new_officer_id: newOfficerId }),
      },
    ).then(j<{ adjusted: boolean }>),

  approve: (branchId: string, date: string) =>
    fetch(`${API_BASE}/branches/${branchId}/allocation/${date}/approve`, {
      method: "POST",
    }).then(j<{ rows_approved: number; adjustments: number; officers: number }>),

  regions: () => fetch(`${API_BASE}/regions/summary`).then(j<RegionSummary>),

  tasks: (officerId: string) =>
    fetch(`${API_BASE}/officers/${officerId}/tasks`).then(j<MyDayResponse>),

  logVisit: (allocationId: string, status: string, notes?: string) =>
    fetch(`${API_BASE}/visits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ allocation_id: allocationId, status, notes }),
    }).then(j<{ visit_id: string }>),
};
