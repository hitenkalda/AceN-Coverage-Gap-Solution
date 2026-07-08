"use client";
import { useState } from "react";
import {
  DndContext, DragEndEvent, DragOverlay, DragStartEvent,
  PointerSensor, useDraggable, useDroppable, useSensor, useSensors,
} from "@dnd-kit/core";
import type { OfficerAllocation, AssignedLead } from "@/lib/api";
import { zoneColor, priorityColor, priorityLabel } from "@/lib/colors";

interface Props {
  officers: OfficerAllocation[];
  onReassign: (lead: AssignedLead, fromOfficerId: string, toOfficerId: string) => void;
  visitCounts?: Record<string, { completed: number; total: number }>;
}

export default function AllocationTable({ officers, onReassign, visitCounts }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [dragging, setDragging] = useState<AssignedLead | null>(null);

  const leadIndex = new Map<string, { lead: AssignedLead; from: string }>();
  officers.forEach((o) =>
    o.assigned_leads.forEach((l) => leadIndex.set(l.allocation_id ?? l.lead_id, { lead: l, from: o.officer_id })),
  );

  function onDragStart(e: DragStartEvent) {
    const rec = leadIndex.get(String(e.active.id));
    setDragging(rec?.lead ?? null);
  }
  function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    if (!e.over) return;
    const rec = leadIndex.get(String(e.active.id));
    const to = String(e.over.id);
    if (rec && rec.from !== to) onReassign(rec.lead, rec.from, to);
  }

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className="flex flex-col gap-2">
        {officers.map((o) => (
          <OfficerCard
            key={o.officer_id}
            officer={o}
            expanded={!!expanded[o.officer_id]}
            onToggle={() => setExpanded((s) => ({ ...s, [o.officer_id]: !s[o.officer_id] }))}
            visitInfo={visitCounts?.[o.officer_id]}
          />
        ))}
      </div>
      <DragOverlay>
        {dragging ? (
          <div className="rounded border border-signal bg-surface px-2 py-1 font-mono text-xs shadow-card rotate-2">
            {dragging.lead_id}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function OfficerCard({
  officer, expanded, onToggle, visitInfo,
}: {
  officer: OfficerAllocation;
  expanded: boolean;
  onToggle: () => void;
  visitInfo?: { completed: number; total: number };
}) {
  const { setNodeRef, isOver } = useDroppable({ id: officer.officer_id });
  const filled = officer.assigned_leads.length;
  const pct = Math.min(100, (filled / officer.capacity) * 100);
  const color = zoneColor(officer.color_idx);
  const over = filled > officer.capacity;

  return (
    <div
      ref={setNodeRef}
      className="rounded border bg-surface shadow-card transition-fast"
      style={{ borderColor: isOver ? "#2563EB" : "#E2E8F0" }}
    >
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
      >
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
        <span className="flex-1 truncate text-sm font-medium text-ink-900">{officer.name}</span>
        <div className="flex items-center gap-2">
          {/* Visit progress indicator (from polling) */}
          {visitInfo && visitInfo.total > 0 && (
            <span
              className="rounded px-1.5 py-0.5 font-mono text-[10px] font-medium"
              style={{
                background: visitInfo.completed === visitInfo.total ? "#0F9D6C1A" : "#2563EB1A",
                color: visitInfo.completed === visitInfo.total ? "#0F9D6C" : "#2563EB",
              }}
            >
              ✓ {visitInfo.completed}/{visitInfo.total}
            </span>
          )}
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: over ? "#DC2626" : color }} />
          </div>
          <span className="font-mono text-xs text-slate-700">
            {filled}/{officer.capacity}
          </span>
        </div>
        <span className={`text-slate-700 transition-fast ${expanded ? "rotate-90" : ""}`}>›</span>
      </button>

      {expanded && (
        <div className="border-t border-slate-200 px-2 py-1.5">
          {officer.assigned_leads.length === 0 ? (
            <div className="px-1 py-2 text-xs text-slate-700">No leads assigned.</div>
          ) : (
            officer.assigned_leads.map((l) => <LeadRow key={l.allocation_id ?? l.lead_id} lead={l} />)
          )}
        </div>
      )}
    </div>
  );
}

function LeadRow({ lead }: { lead: AssignedLead }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: lead.allocation_id ?? lead.lead_id,
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className="flex cursor-grab items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-canvas active:cursor-grabbing"
      style={{ opacity: isDragging ? 0.4 : 1 }}
    >
      <span className="w-5 font-mono text-slate-700">{lead.rank}</span>
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ background: priorityColor(lead.priority) }}
        title={`${priorityLabel(lead.priority)} priority`}
      />
      <span className="flex-1 truncate font-mono text-slate-700">{lead.lead_id}</span>
      <span className="font-mono text-[11px] text-slate-700">{lead.pincode}</span>
      {lead.adjusted && (
        <span
          className="rounded px-1 py-0.5 text-[10px] font-medium"
          style={{ background: "#D977061A", color: "#D97706" }}
        >
          Adjusted
        </span>
      )}
    </div>
  );
}
