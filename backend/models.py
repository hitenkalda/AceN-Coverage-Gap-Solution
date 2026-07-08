"""Pydantic models — typed API surface (TRD §3 entities + response shapes).

Typed models are a deliberate "engineered, not vibe-coded" signal (TRD §7).
"""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field


# --------------------------------------------------------------------------- #
# Core entities (TRD §3)
# --------------------------------------------------------------------------- #

class Branch(BaseModel):
    branch_id: str
    name: str
    city: str
    state: str
    lat: float
    lng: float
    service_radius_km: float


class Officer(BaseModel):
    officer_id: str
    branch_id: str
    name: str
    daily_capacity: int
    status: Literal["active", "on_leave"]


class Lead(BaseModel):
    lead_id: str
    branch_id: str
    lat: float
    lng: float
    priority_score: float
    status: Literal["pending", "visited", "stale"]
    pincode: str
    locality: str


# --------------------------------------------------------------------------- #
# Allocation output (TRD §5 example response)
# --------------------------------------------------------------------------- #

class AssignedLead(BaseModel):
    allocation_id: Optional[str] = None
    lead_id: str
    lat: float
    lng: float
    priority: float
    rank: int
    pincode: str
    adjusted: bool = False


class OfficerAllocation(BaseModel):
    officer_id: str
    name: str
    zone_id: int
    color_idx: int
    capacity: int
    assigned_leads: list[AssignedLead] = Field(default_factory=list)


class AllocationMetrics(BaseModel):
    coverage_pct: float
    overlap_incidents: int
    gap_zones_remaining: int
    avg_visits_per_officer: float
    utilization_std: float


class GenerateResponse(BaseModel):
    branch_id: str
    date: str
    status: Literal["proposed", "approved"]
    officers: list[OfficerAllocation]
    unassigned_lead_ids: list[str]
    metrics: AllocationMetrics


# --------------------------------------------------------------------------- #
# Branch summary (landing screen)
# --------------------------------------------------------------------------- #

class BranchSummary(Branch):
    officer_count: int
    active_officer_count: int
    lead_count: int
    coverage_pct: float
    coverage_tier: Literal["low", "medium", "high"]


# --------------------------------------------------------------------------- #
# Before/After (coverage map + metrics)
# --------------------------------------------------------------------------- #

class SideMetrics(BaseModel):
    coverage_pct: float
    overlap_incidents: int
    gap_zones: int
    avg_visits_per_officer: float
    utilization_std: float


class BeforeState(BaseModel):
    metrics: SideMetrics
    heat: list[list[float]]  # [[lat, lng, weight], ...] for leaflet.heat


class AfterZone(BaseModel):
    officer_id: str
    name: str
    zone_id: int
    color_idx: int
    points: list[list[float]]  # [[lat, lng], ...] assigned lead coords (hull on FE)


class AfterState(BaseModel):
    metrics: SideMetrics
    zones: list[AfterZone]


class BeforeAfterResponse(BaseModel):
    branch_id: str
    date: str
    before: BeforeState
    after: AfterState


# --------------------------------------------------------------------------- #
# Gaps
# --------------------------------------------------------------------------- #

class GapItem(BaseModel):
    pincode: str
    locality: str
    lead_count: int
    last_visited: Optional[str]  # ISO date or None ("Never")
    days_since_visit: Optional[int]
    max_priority: float
    nearest_officer: Optional[str]


# --------------------------------------------------------------------------- #
# Regional rollup
# --------------------------------------------------------------------------- #

class RegionBranchStat(BaseModel):
    branch_id: str
    city: str
    coverage_before_pct: float
    coverage_after_pct: float
    overlap_before: int
    overlap_after: int
    utilization_std_before: float
    utilization_std_after: float


class RegionSummary(BaseModel):
    branches: list[RegionBranchStat]
    total_officers: int
    total_leads: int
    avg_coverage_before_pct: float
    avg_coverage_after_pct: float
    coverage_uplift_pct: float
    new_hires: int = 0


# --------------------------------------------------------------------------- #
# Officer "My Day" + visits
# --------------------------------------------------------------------------- #

class Task(BaseModel):
    allocation_id: str
    lead_id: str
    rank: int
    lat: float
    lng: float
    priority: float
    pincode: str
    locality: str
    adjusted: bool
    visit_status: Optional[str]  # None until logged
    maps_url: str


class MyDayResponse(BaseModel):
    officer_id: str
    officer_name: str
    branch_id: str
    date: str
    total: int
    completed: int
    tasks: list[Task]


# --------------------------------------------------------------------------- #
# Request bodies
# --------------------------------------------------------------------------- #

class ReassignBody(BaseModel):
    lead_id: str
    new_officer_id: str


class VisitBody(BaseModel):
    allocation_id: str
    status: Literal["visited_converted", "visited_not_interested", "attempted_no_answer"]
    notes: Optional[str] = None
