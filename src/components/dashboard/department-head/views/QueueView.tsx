"use client";

import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PriorityBadge, StatusBadge } from "@/components/dashboard/badges";
import { ActionMenu } from "@/components/ui/action-menu";
import {
  AdvancedTableSearch,
  type SearchCondition,
  type SearchFieldDef,
} from "@/components/ui/advanced-table-search";
import { Pagination } from "@/components/ui/pagination";
import {
  SortableTableHead,
  type SortState,
} from "@/components/ui/sortable-table-head";
import {
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/table";
import { TruncatedText } from "@/components/ui/truncated-text";
import {
  canHeadProposeKnowledge,
  canHeadSubmitResolution,
  hasHeadResolutionAuthority,
  isResolutionSubmittedByHead,
} from "@/lib/department-head/filters";
import { evaluateSearchConditions } from "@/lib/search-evaluator";
import type {
  CaseDrawerTab,
  DepartmentHeadTab,
  DepartmentMetricsSummary,
  GrievanceItem,
  StaffMember,
} from "@/types/department-head";

export interface QueueViewProps {
  grievances: GrievanceItem[];
  filteredGrievances: GrievanceItem[];
  staffList: StaffMember[];
  selectedTab: DepartmentHeadTab;
  setSelectedTab: (tab: DepartmentHeadTab) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  priorityFilter: string;
  setPriorityFilter: (priority: string) => void;
  staffFilter: string;
  setStaffFilter: (staffId: string) => void;
  statusFilter?: string;
  setStatusFilter?: (status: string) => void;
  departmentFilter?: string;
  setDepartmentFilter?: (dept: string) => void;
  slaFilter?: string;
  setSlaFilter?: (sla: string) => void;
  categoryFilter?: string;
  setCategoryFilter?: (cat: string) => void;
  subCategoryFilter?: string;
  setSubCategoryFilter?: (sub: string) => void;
  availableDepartments?: { id: string; name: string }[];
  selectedDeptId?: string;
  onDepartmentChange?: (deptId: string) => void;
  resetFilters: () => void;
  metrics: DepartmentMetricsSummary;
  isLoading?: boolean;
  onInspect: (item: GrievanceItem, tab?: CaseDrawerTab) => void;
  onAssign: (item: GrievanceItem, currentStaffId?: string) => void;
  onIntervene: (item: GrievanceItem) => void;
  onDirectIntervene?: (item: GrievanceItem) => void;
  onAcceptRequest?: (item: GrievanceItem) => void;
  onRejectRequest?: (item: GrievanceItem) => void;
  onReviewResolution: (item: GrievanceItem) => void;
  onProposeKb?: (item: GrievanceItem) => void;
}

export function QueueView({
  grievances,
  filteredGrievances: _filteredGrievances,
  staffList,
  selectedTab,
  setSelectedTab,
  searchQuery: _searchQuery,
  setSearchQuery: _setSearchQuery,
  priorityFilter = "ALL",
  setPriorityFilter: _setPriorityFilter,
  staffFilter = "ALL",
  setStaffFilter: _setStaffFilter,
  statusFilter = "ALL",
  setStatusFilter: _setStatusFilter,
  departmentFilter: _departmentFilter = "ALL",
  setDepartmentFilter: _setDepartmentFilter,
  slaFilter: _slaFilter = "ALL",
  setSlaFilter: _setSlaFilter,
  categoryFilter: _categoryFilter = "ALL",
  setCategoryFilter: _setCategoryFilter,
  subCategoryFilter: _subCategoryFilter = "ALL",
  setSubCategoryFilter: _setSubCategoryFilter,
  availableDepartments: _availableDepartments = [],
  selectedDeptId: _selectedDeptId,
  onDepartmentChange: _onDepartmentChange,
  resetFilters,
  metrics: _metrics,
  isLoading = false,
  onInspect,
  onAssign,
  onIntervene,
  onDirectIntervene: _onDirectIntervene,
  onAcceptRequest,
  onRejectRequest,
  onReviewResolution,
  onProposeKb,
}: QueueViewProps) {
  // Local Advanced Search state
  const [advancedConditions, setAdvancedConditions] = useState<
    SearchCondition[]
  >([]);
  const [advancedMode, setAdvancedMode] = useState<string>("AND");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Sorting state
  const [sortState, setSortState] = useState<SortState>({
    field: null,
    direction: null,
  });

  const handleSort = (field: string, direction: SortState["direction"]) => {
    setSortState({ field, direction });
  };

  // Reset to page 1 on filter changes
  useEffect(() => {
    if (
      statusFilter ||
      priorityFilter ||
      staffFilter ||
      selectedTab ||
      advancedConditions ||
      advancedMode
    ) {
      setCurrentPage(1);
    }
  }, [
    statusFilter,
    priorityFilter,
    staffFilter,
    selectedTab,
    advancedConditions,
    advancedMode,
  ]);

  const localFilteredGrievances = useMemo(() => {
    return grievances.filter((g) => {
      // 0. Preset Quick Filter Tab
      if (selectedTab === "ESCALATED") {
        const isBlocked =
          Boolean(g.isBlocked) ||
          g.status === "BLOCKED" ||
          g.myDepartmentStatus === "BLOCKED" ||
          g.assignedStaffName === "Blocked";
        if (isBlocked) return false;
        if (
          ["CLOSED", "RESOLVED"].includes(g.status) ||
          g.overallStatus === "CLOSED"
        )
          return false;
        const isEscalated =
          g.status === "ESCALATED" ||
          g.slaStatus === "BREACHED" ||
          Boolean(g.hodIntervention);
        if (!isEscalated) return false;
      } else if (selectedTab === "UNASSIGNED") {
        if (["CLOSED", "RESOLVED"].includes(g.status)) return false;
        const isUnassigned =
          !g.assignedStaffId ||
          !g.assignedStaffName ||
          g.assignedStaffName === "Unassigned" ||
          g.status === "SUBMITTED" ||
          g.status === "AWAITING_ROUTING" ||
          g.status === "AWAITING_ASSIGNMENT" ||
          g.status === "ROUTED" ||
          g.status === "PENDING_ASSIGNMENT" ||
          g.myDepartmentStatus === "PENDING_ASSIGNMENT";
        if (!isUnassigned) return false;
      } else if (selectedTab === "IN_PROGRESS") {
        if (["CLOSED", "RESOLVED"].includes(g.status)) return false;
        const isInProgress =
          g.status === "IN_PROGRESS" ||
          g.status === "ASSIGNED" ||
          g.status === "AWAITING_INFORMATION" ||
          g.status === "REWORK" ||
          g.myDepartmentStatus === "IN_PROGRESS" ||
          g.myDepartmentStatus === "ASSIGNED";
        if (!isInProgress) return false;
      } else if (selectedTab === "RESOLUTION_REVIEW") {
        if (
          g.status !== "UNDER_REVIEW" &&
          g.status !== "RESOLUTION_PENDING_APPROVAL" &&
          !canHeadSubmitResolution(g)
        ) {
          return false;
        }
      } else if (selectedTab === "CLOSED") {
        const s = (g.status || "").toUpperCase();
        const overallStatus = (g.overallStatus || "").toUpperCase();
        const myDeptStatus = (g.myDepartmentStatus || "").toUpperCase();
        if (statusFilter === "CLOSED") {
          if (s !== "CLOSED" && overallStatus !== "CLOSED") return false;
        } else if (statusFilter === "RESOLVED") {
          if (s === "CLOSED" || overallStatus === "CLOSED") return false;
          if (
            s !== "RESOLVED" &&
            s !== "COMPLETED" &&
            myDeptStatus !== "COMPLETED"
          )
            return false;
        } else {
          if (
            s !== "CLOSED" &&
            overallStatus !== "CLOSED" &&
            s !== "RESOLVED" &&
            s !== "COMPLETED" &&
            myDeptStatus !== "COMPLETED"
          )
            return false;
        }
      }

      // 1. Status Filter from parent (e.g. from clicking Status chart or tab)
      if (statusFilter && statusFilter !== "ALL") {
        const s = (g.status || "").toUpperCase();
        const myDeptStatus = (g.myDepartmentStatus || "").toUpperCase();
        const overallStatus = (g.overallStatus || "").toUpperCase();

        if (statusFilter === "CLOSED") {
          if (s !== "CLOSED" && overallStatus !== "CLOSED") return false;
        } else if (statusFilter === "RESOLVED") {
          if (
            s !== "RESOLVED" &&
            s !== "COMPLETED" &&
            myDeptStatus !== "COMPLETED"
          )
            return false;
          if (s === "CLOSED" || overallStatus === "CLOSED") return false;
        } else if (statusFilter === "REOPENED") {
          if (s !== "REOPENED" && s !== "REWORK") return false;
        } else if (statusFilter === "ESCALATED") {
          const isBlocked =
            Boolean(g.isBlocked) ||
            s === "BLOCKED" ||
            myDeptStatus === "BLOCKED" ||
            g.assignedStaffName === "Blocked";
          if (isBlocked) return false;
          if (["CLOSED", "RESOLVED"].includes(s) || overallStatus === "CLOSED")
            return false;
          const isEscalated =
            s === "ESCALATED" ||
            g.slaStatus === "BREACHED" ||
            Boolean(g.hodIntervention);
          if (!isEscalated) return false;
        } else if (
          statusFilter === "UNDER_REVIEW" ||
          statusFilter === "RESOLUTION_PENDING_APPROVAL" ||
          statusFilter === "PENDING_APPROVAL"
        ) {
          if (
            s !== "UNDER_REVIEW" &&
            s !== "RESOLUTION_PENDING_APPROVAL" &&
            s !== "PENDING_APPROVAL"
          )
            return false;
          if (overallStatus === "CLOSED") return false;
        } else if (
          statusFilter === "AWAITING_INFORMATION" ||
          statusFilter === "AWAITING_INFO"
        ) {
          if (
            ![
              "AWAITING_INFORMATION",
              "WAITING_ON_USER",
              "PENDING_INFO",
            ].includes(s)
          )
            return false;
        } else if (statusFilter === "BLOCKED") {
          const isBlocked =
            Boolean(g.isBlocked) ||
            s === "BLOCKED" ||
            myDeptStatus === "BLOCKED" ||
            g.assignedStaffName === "Blocked";
          if (!isBlocked) return false;
          if (s === "CLOSED" || overallStatus === "CLOSED" || s === "RESOLVED")
            return false;
        } else if (statusFilter === "UNASSIGNED") {
          const isBlocked =
            Boolean(g.isBlocked) ||
            s === "BLOCKED" ||
            myDeptStatus === "BLOCKED" ||
            g.assignedStaffName === "Blocked";
          if (isBlocked) return false;

          if (
            s === "CLOSED" ||
            overallStatus === "CLOSED" ||
            s === "RESOLVED" ||
            s === "COMPLETED" ||
            myDeptStatus === "COMPLETED" ||
            s === "REOPENED" ||
            s === "REWORK" ||
            s === "ESCALATED" ||
            s === "UNDER_REVIEW" ||
            s === "RESOLUTION_PENDING_APPROVAL" ||
            ((s === "UNDER_REVIEW" || s === "RESOLUTION_PENDING_APPROVAL") &&
              (isResolutionSubmittedByHead(g) ||
                !canHeadSubmitResolution(g))) ||
            [
              "AWAITING_INFORMATION",
              "WAITING_ON_USER",
              "BLOCKED",
              "PENDING_INFO",
            ].includes(s)
          )
            return false;

          const isUnassigned =
            !g.assignedStaffId ||
            !g.assignedStaffName ||
            g.assignedStaffName === "Unassigned" ||
            s === "SUBMITTED" ||
            s === "AWAITING_ROUTING" ||
            s === "AWAITING_ASSIGNMENT" ||
            s === "ROUTED" ||
            s === "PENDING_ASSIGNMENT" ||
            myDeptStatus === "PENDING_ASSIGNMENT";
          if (!isUnassigned) return false;
        } else if (statusFilter === "IN_PROGRESS") {
          const isBlocked =
            Boolean(g.isBlocked) ||
            s === "BLOCKED" ||
            myDeptStatus === "BLOCKED" ||
            g.assignedStaffName === "Blocked";
          if (isBlocked) return false;

          if (
            s === "ASSIGNED" ||
            myDeptStatus === "ASSIGNED" ||
            s === "CLOSED" ||
            overallStatus === "CLOSED" ||
            s === "RESOLVED" ||
            s === "COMPLETED" ||
            myDeptStatus === "COMPLETED" ||
            s === "REOPENED" ||
            s === "REWORK" ||
            s === "ESCALATED" ||
            s === "UNDER_REVIEW" ||
            s === "RESOLUTION_PENDING_APPROVAL" ||
            ((s === "UNDER_REVIEW" || s === "RESOLUTION_PENDING_APPROVAL") &&
              (isResolutionSubmittedByHead(g) ||
                !canHeadSubmitResolution(g))) ||
            [
              "AWAITING_INFORMATION",
              "WAITING_ON_USER",
              "PENDING_INFO",
            ].includes(s)
          )
            return false;

          const isUnassigned =
            !isBlocked &&
            (!g.assignedStaffId ||
              !g.assignedStaffName ||
              g.assignedStaffName === "Unassigned" ||
              s === "SUBMITTED" ||
              s === "AWAITING_ROUTING" ||
              s === "AWAITING_ASSIGNMENT" ||
              s === "ROUTED" ||
              s === "PENDING_ASSIGNMENT" ||
              myDeptStatus === "PENDING_ASSIGNMENT");
          if (isUnassigned) return false;
        } else if (statusFilter === "ASSIGNED") {
          if (s !== "ASSIGNED" && myDeptStatus !== "ASSIGNED") return false;
        } else if (s !== statusFilter) {
          return false;
        }
      }

      // 2. Priority Filter from parent
      if (priorityFilter && priorityFilter !== "ALL") {
        if (g.priority !== priorityFilter) return false;
      }

      // 3. Staff Filter from parent
      if (staffFilter && staffFilter !== "ALL") {
        if (staffFilter === "UNASSIGNED") {
          const isBlocked =
            Boolean(g.isBlocked) ||
            (g.status || "").toUpperCase() === "BLOCKED" ||
            (g.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
            g.assignedStaffName === "Blocked";
          if (isBlocked) return false;
          if (["CLOSED", "RESOLVED"].includes(g.status)) return false;
          if (g.assignedStaffId) return false;
        } else if (g.assignedStaffId !== staffFilter) {
          return false;
        }
      }

      return evaluateSearchConditions(g, advancedConditions, advancedMode);
    });
  }, [
    grievances,
    selectedTab,
    advancedConditions,
    advancedMode,
    statusFilter,
    priorityFilter,
    staffFilter,
  ]);

  const sortedGrievances = useMemo(() => {
    const list = [...localFilteredGrievances];
    if (!sortState.field || !sortState.direction) {
      // Default Sort: Unassigned grievances first (excluding closed/resolved), then sorted by newest first
      return list.sort((a, b) => {
        const isBlockedA =
          Boolean(a.isBlocked) ||
          (a.status || "").toUpperCase() === "BLOCKED" ||
          (a.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
          a.assignedStaffName === "Blocked";
        const isBlockedB =
          Boolean(b.isBlocked) ||
          (b.status || "").toUpperCase() === "BLOCKED" ||
          (b.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
          b.assignedStaffName === "Blocked";

        const isUnassignedA =
          !isBlockedA &&
          !["CLOSED", "RESOLVED"].includes(a.status) &&
          (!a.assignedStaffId ||
            !a.assignedStaffName ||
            a.assignedStaffName === "Unassigned" ||
            a.status === "SUBMITTED" ||
            a.status === "ROUTED");
        const isUnassignedB =
          !isBlockedB &&
          !["CLOSED", "RESOLVED"].includes(b.status) &&
          (!b.assignedStaffId ||
            !b.assignedStaffName ||
            b.assignedStaffName === "Unassigned" ||
            b.status === "SUBMITTED" ||
            b.status === "ROUTED");

        if (isUnassignedA && !isUnassignedB) return -1;
        if (!isUnassignedA && isUnassignedB) return 1;

        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (!Number.isNaN(dateA) && !Number.isNaN(dateB) && dateA !== dateB) {
          return dateB - dateA;
        }

        return Number(b.id) - Number(a.id);
      });
    }

    return list.sort((a, b) => {
      const field = sortState.field as keyof GrievanceItem;

      if (field === "createdAt") {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
          return sortState.direction === "asc" ? timeA - timeB : timeB - timeA;
        }
      }

      const rawA = a[field] ?? "";
      const rawB = b[field] ?? "";

      const strA = typeof rawA === "string" ? rawA : String(rawA);
      const strB = typeof rawB === "string" ? rawB : String(rawB);

      const comp = strA.localeCompare(strB, undefined, {
        numeric: true,
        sensitivity: "base",
      });

      return sortState.direction === "asc" ? comp : -comp;
    });
  }, [localFilteredGrievances, sortState]);

  const paginatedGrievances = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedGrievances.slice(start, start + pageSize);
  }, [sortedGrievances, currentPage, pageSize]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    grievances.forEach((g) => {
      if (g.category) set.add(g.category);
    });
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b))
      .map((c) => ({ label: c, value: c }));
  }, [grievances]);

  const subcategoryOptions = useMemo(() => {
    const set = new Set<string>();
    grievances.forEach((g) => {
      if (g.subcategory) set.add(g.subcategory);
    });
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b))
      .map((c) => ({ label: c, value: c }));
  }, [grievances]);

  const filterFields: SearchFieldDef[] = [
    { id: "ticketCode", label: "Grievance Number", type: "text" },
    {
      id: "category",
      label: "Category",
      type: "select",
      options: categoryOptions,
    },
    {
      id: "subCategory",
      label: "Sub Category",
      type: "select",
      options: subcategoryOptions,
    },
    {
      id: "priority",
      label: "Priority",
      type: "select",
      options: [
        { label: "Critical", value: "CRITICAL" },
        { label: "High", value: "HIGH" },
        { label: "Medium", value: "MEDIUM" },
        { label: "Low", value: "LOW" },
      ],
    },
    {
      id: "status",
      label: "Status",
      type: "select",
      options: [
        { label: "Submitted", value: "SUBMITTED" },
        { label: "Routed", value: "ROUTED" },
        { label: "Assigned", value: "ASSIGNED" },
        { label: "In Progress", value: "IN_PROGRESS" },
        { label: "Blocked (Waiting for Prerequisite)", value: "BLOCKED" },
        { label: "Pending Approval", value: "RESOLUTION_PENDING_APPROVAL" },
        { label: "Under Review", value: "UNDER_REVIEW" },
        { label: "Reopened", value: "REOPENED" },
        { label: "Escalated", value: "ESCALATED" },
        { label: "Resolved", value: "RESOLVED" },
        { label: "Closed", value: "CLOSED" },
      ],
    },
    {
      id: "sla",
      label: "SLA Status",
      type: "select",
      options: [
        { label: "Breached", value: "BREACHED" },
        { label: "SLA Critical", value: "SLA_CRITICAL" },
        { label: "SLA Risk", value: "SLA_RISK" },
        { label: "On Track", value: "ON_TRACK" },
      ],
    },
    ...(staffList.length > 0
      ? [
          {
            id: "staff",
            label: "Assigned Staff",
            type: "select" as const,
            options: [
              { label: "Unassigned Only", value: "UNASSIGNED" },
              ...staffList.map((s) => ({
                label: `${s.name} (${s.activeTickets} active)`,
                value: s.id,
              })),
            ],
          },
        ]
      : []),
    {
      id: "search",
      label: "Search",
      type: "text",
    },
  ];

  const handleSearchChange = (conditions: SearchCondition[], mode: string) => {
    setAdvancedConditions(conditions);
    setAdvancedMode(mode);
    setCurrentPage(1);
  };

  const colGroup = (
    <colgroup>
      {[
        { id: "col-id", width: "w-[130px]" },
        { id: "col-title", width: "w-[320px]" },
        { id: "col-cat", width: "w-[160px]" },
        { id: "col-subcat", width: "w-[160px]" },
        { id: "col-priority", width: "w-[110px]" },
        { id: "col-status", width: "w-[195px]" },
        { id: "col-sla", width: "w-[170px]" },
        { id: "col-hod", width: "w-[240px]" },
        { id: "col-staff", width: "w-[185px]" },
        { id: "col-submitted", width: "w-[165px]" },
        { id: "col-actions", width: "w-[110px]" },
      ].map((c) => (
        <col key={c.id} className={c.width} />
      ))}
    </colgroup>
  );

  return (
    <div className="flex-1 h-full flex flex-col min-h-0 rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
      {/* Queue Filter Controls Bar */}
      <div className="p-3 sm:p-3.5 bg-white border-b border-slate-200/80 shrink-0">
        <div className="flex flex-col md:flex-row md:items-center gap-3 sm:gap-4">
          {/* Title Header */}
          <div className="shrink-0 flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              Live Grievance Oversight Queue
            </h2>
            {(statusFilter !== "ALL" ||
              priorityFilter !== "ALL" ||
              staffFilter !== "ALL" ||
              (selectedTab && selectedTab !== "ALL")) && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                Filtered:{" "}
                {statusFilter !== "ALL"
                  ? statusFilter.replace(/_/g, " ")
                  : selectedTab && selectedTab !== "ALL"
                    ? selectedTab.replace(/_/g, " ")
                    : priorityFilter !== "ALL"
                      ? priorityFilter
                      : "Staff"}
                <button
                  type="button"
                  onClick={() => {
                    resetFilters();
                    if (setSelectedTab) setSelectedTab("ALL");
                  }}
                  className="hover:text-teal-950 font-bold ml-1 cursor-pointer"
                  title="Clear filter"
                >
                  &times;
                </button>
              </span>
            )}
          </div>

          {/* Controls Bar: View & Filter */}
          <div className="flex-1 min-w-0 w-full">
            <AdvancedTableSearch
              fields={filterFields}
              onSearch={handleSearchChange}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Grievances Data Table */}
      <div className="flex-1 min-h-0 overflow-x-auto custom-scrollbar flex flex-col">
        <div className="min-w-[1950px] flex-1 min-h-0 flex flex-col">
          {/* Static Header Table: no scrollbar next to header */}
          <table className="w-full text-left text-sm table-fixed border-collapse shrink-0 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
            {colGroup}
            <thead>
              <tr>
                <SortableTableHead
                  field="ticketCode"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 pl-4 pr-3"
                >
                  Grievance Number
                </SortableTableHead>
                <SortableTableHead
                  field="title"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 px-3"
                >
                  Grievance
                </SortableTableHead>
                <SortableTableHead
                  field="category"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 px-3"
                >
                  Category
                </SortableTableHead>
                <SortableTableHead
                  field="subcategory"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 px-3"
                >
                  Sub Category
                </SortableTableHead>
                <SortableTableHead
                  field="priority"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 px-3"
                >
                  Priority
                </SortableTableHead>
                <SortableTableHead
                  field="status"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 px-3"
                >
                  Status
                </SortableTableHead>
                <SortableTableHead
                  field="slaStatus"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 px-4"
                >
                  SLA Status
                </SortableTableHead>
                <TableHead className="py-3 px-4">Head Intervention</TableHead>
                <SortableTableHead
                  field="assignedStaffName"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 px-4"
                >
                  Assigned Staff
                </SortableTableHead>
                <SortableTableHead
                  field="createdAt"
                  currentSort={sortState}
                  onSort={handleSort}
                  className="py-3 px-4"
                >
                  Submitted
                </SortableTableHead>
                <TableHead className="py-3 pl-3 pr-4 text-right">
                  Actions
                </TableHead>
              </tr>
            </thead>
          </table>

          {/* Scrollable Rows Container (Vertical scroll starts directly below header) */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar">
            <table className="w-full text-left text-sm table-fixed border-collapse">
              {colGroup}
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <TableRow
                      key={`queue-skel-${
                        // biome-ignore lint/suspicious/noArrayIndexKey: skeleton
                        i
                      }`}
                      className="animate-pulse"
                    >
                      <TableCell className="py-3.5 pl-4 pr-3">
                        <div className="h-4 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5 px-3">
                        <div className="space-y-1">
                          <div className="h-3.5 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
                          <div className="h-2.5 w-24 bg-slate-100 dark:bg-slate-800 rounded" />
                        </div>
                      </TableCell>
                      <TableCell className="py-3.5 px-3">
                        <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5 px-3">
                        <div className="h-3.5 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5 px-3">
                        <div className="h-5 w-16 bg-slate-200 dark:bg-slate-700 rounded-full" />
                      </TableCell>
                      <TableCell className="py-3.5 px-3">
                        <div className="h-5 w-20 bg-slate-200 dark:bg-slate-700 rounded-full" />
                      </TableCell>
                      <TableCell className="py-3.5 px-3">
                        <div className="h-5 w-24 bg-slate-200 dark:bg-slate-700 rounded-full" />
                      </TableCell>
                      <TableCell className="py-3.5 px-3">
                        <div className="h-3.5 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5 px-3">
                        <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5 px-4">
                        <div className="h-3.5 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5 pl-3 pr-4 text-right">
                        <div className="h-7 w-8 bg-slate-200 dark:bg-slate-700 rounded-md ml-auto" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : sortedGrievances.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={11}
                      className="py-12 text-center text-slate-400 font-normal"
                    >
                      <CheckCircle2 className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                      <p className="font-semibold text-slate-700 text-sm">
                        No grievances match this filter
                      </p>
                      <p className="text-sm text-slate-400 mt-1">
                        Try changing your search keywords or filter criteria.
                      </p>
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="mt-3 text-sm font-semibold text-emerald-800 hover:text-emerald-950 transition"
                      >
                        Reset filters
                      </button>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedGrievances.map((item) => {
                    const isItemBlocked = Boolean(
                      item.isBlocked ||
                        item.status === "BLOCKED" ||
                        item.myDepartmentStatus === "BLOCKED",
                    );
                    const isItemClosed = Boolean(
                      item.status === "CLOSED" ||
                        item.status === "RESOLVED" ||
                        item.status === "COMPLETED" ||
                        item.overallStatus === "CLOSED" ||
                        item.overallStatus === "RESOLVED" ||
                        item.myDepartmentStatus === "COMPLETED",
                    );
                    const isEscalated = item.status === "ESCALATED";
                    const isBreached =
                      !isItemBlocked &&
                      !isItemClosed &&
                      item.slaStatus === "BREACHED";
                    const highlightSla = !isEscalated && isBreached;
                    const hasAssignedStaff = Boolean(
                      item.assignedStaffName &&
                        item.assignedStaffName !== "Unassigned" &&
                        item.assignedStaffName !== "Blocked",
                    );

                    return (
                      <TableRow
                        key={item.id}
                        className="hover:bg-slate-50/70 transition group"
                      >
                        {/* 1. Ticket Code */}
                        <TableCell className="py-3 pl-4 pr-3 align-top">
                          <button
                            type="button"
                            onClick={() => onInspect(item, "statement")}
                            title={`Inspect ${item.ticketCode}`}
                            className="font-mono text-sm font-semibold text-teal-800 dark:text-teal-300 hover:text-teal-950 dark:hover:text-teal-100 hover:underline inline-block cursor-pointer text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-500 rounded-xs"
                          >
                            {item.ticketCode}
                          </button>
                        </TableCell>

                        {/* 2. Title & Badges */}
                        <TableCell className="py-3 px-3 align-top overflow-hidden">
                          <div className="space-y-1 min-w-0">
                            <TruncatedText
                              text={item.title}
                              maxChars={36}
                              className="font-semibold text-sm text-slate-900 dark:text-slate-100 block max-w-full truncate border-none cursor-pointer"
                            />

                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {item.isReopened && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded px-1.5 py-0.5 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
                                  Reopened ({item.reopenCount}x)
                                </span>
                              )}
                              {item.isCrossDepartment && (
                                <span className="inline-flex items-center text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5 dark:bg-teal-950/40 dark:border-teal-800 dark:text-teal-300">
                                  Multi Department
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        {/* 2b. Category */}
                        <TableCell className="py-3 px-3 align-top overflow-hidden">
                          <TruncatedText
                            text={item.category}
                            maxChars={20}
                            className="text-[13px] text-slate-600 dark:text-slate-300 font-medium border-none block max-w-full truncate cursor-pointer"
                          />
                        </TableCell>
                        <TableCell className="py-3 px-3 align-top overflow-hidden">
                          <TruncatedText
                            text={item.subcategory}
                            maxChars={20}
                            className="text-[13px] text-slate-500 dark:text-slate-400 border-none block max-w-full truncate cursor-pointer"
                          />
                        </TableCell>

                        {/* 3. Priority */}
                        <TableCell className="py-3 px-3 whitespace-nowrap align-top">
                          <PriorityBadge priority={item.priority} />
                        </TableCell>

                        {/* 4. Status */}
                        <TableCell className="py-3 px-3 align-top">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={item.status} />
                            {isItemBlocked && (
                              <span
                                title="Department findings paused waiting for prerequisite department"
                                className="inline-block text-[11px] font-semibold text-amber-700 dark:text-amber-400 leading-tight"
                              >
                                Waiting for Prerequisite
                              </span>
                            )}
                          </div>
                        </TableCell>

                        {/* 5. SLA Status */}
                        <TableCell className="py-3 px-4 whitespace-nowrap align-top overflow-hidden">
                          <div className="flex flex-col items-start gap-1 min-w-0">
                            {isItemBlocked ? (
                              <span className="text-sm font-medium text-amber-700 dark:text-amber-400">
                                Paused (Blocked)
                              </span>
                            ) : isItemClosed ? (
                              <div className="flex flex-col items-start gap-0.5">
                                <span
                                  className={`text-sm font-semibold whitespace-nowrap ${
                                    item.slaStatus === "BREACHED"
                                      ? "text-rose-600 dark:text-rose-400 font-bold"
                                      : item.slaStatus === "AT_RISK"
                                        ? "text-amber-700 dark:text-amber-400"
                                        : "text-emerald-700 dark:text-emerald-400"
                                  }`}
                                >
                                  {item.slaStatus === "BREACHED"
                                    ? "SLA Breached"
                                    : item.slaStatus === "AT_RISK"
                                      ? "SLA At Risk"
                                      : "Within SLA"}
                                </span>
                                <span className="text-xs text-slate-400 dark:text-slate-500">
                                  {item.slaTimeLeft || "Preserved"}
                                </span>
                              </div>
                            ) : (
                              <>
                                <span
                                  className={`text-sm font-medium whitespace-nowrap ${
                                    highlightSla
                                      ? "text-rose-600 font-bold dark:text-rose-400"
                                      : item.slaStatus === "AT_RISK"
                                        ? "text-amber-800 font-semibold dark:text-amber-400"
                                        : "text-slate-600 dark:text-slate-300"
                                  }`}
                                >
                                  {item.slaTimeLeft}
                                </span>
                                {item.slaStatus === "AT_RISK" && (
                                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                                    SLA At Risk
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </TableCell>

                        {/* 6. Head Intervention */}
                        <TableCell className="py-3 px-4 align-top overflow-hidden">
                          {isItemBlocked ? (
                            <span className="text-xs text-slate-400 font-normal">
                              —
                            </span>
                          ) : hasHeadResolutionAuthority(item) ||
                            item.hodIntervention?.isResolutionAuthority ||
                            item.hodIntervention?.actionType ===
                              "ASSUME_RESOLUTION_AUTHORITY" ? (
                            <span
                              title="Department Head intervention active - direct resolution authority assumed"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300 px-2.5 py-1 rounded-md border border-amber-200 dark:border-amber-800 whitespace-nowrap"
                            >
                              <ShieldAlert className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                              <span>Direct Authority Assumed</span>
                            </span>
                          ) : isResolutionSubmittedByHead(item) ? (
                            <span
                              title="Resolution provided directly by Department Head"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-1 rounded-md border border-emerald-200 dark:border-emerald-800 whitespace-nowrap"
                            >
                              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              <span>Resolved by Head</span>
                            </span>
                          ) : item.hodIntervention ? (
                            <span
                              title={
                                item.hodIntervention.actionLabel ||
                                "Intervention Taken"
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-50 dark:bg-teal-950/40 dark:text-teal-300 px-2.5 py-1 rounded-md border border-teal-200 dark:border-teal-800 max-w-full"
                            >
                              <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                              <span className="truncate">
                                {item.hodIntervention.actionLabel ||
                                  "Intervention Taken"}
                              </span>
                            </span>
                          ) : isItemClosed ? (
                            <span className="text-xs text-slate-400 font-normal">
                              —
                            </span>
                          ) : item.status === "ESCALATED" ||
                            item.slaStatus === "BREACHED" ? (
                            <span
                              title="SLA breached or grievance escalated - intervention required"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300 px-2.5 py-1 rounded-md border border-rose-200 dark:border-rose-800 whitespace-nowrap"
                            >
                              <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                              <span>Intervention Required</span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 font-normal">
                              —
                            </span>
                          )}
                        </TableCell>

                        {/* 7. Assigned Officer */}
                        <TableCell className="py-3 px-4 whitespace-nowrap align-top overflow-hidden">
                          {isItemBlocked ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400 px-2.5 py-1 rounded-md border border-amber-200 dark:border-amber-500/20">
                              Blocked
                            </span>
                          ) : hasAssignedStaff ? (
                            <span
                              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200 max-w-full truncate"
                              title={item.assignedStaffName || undefined}
                            >
                              <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">
                                {item.assignedStaffName}
                              </span>
                              {item.supportingStaff &&
                                item.supportingStaff.length > 0 && (
                                  <span
                                    title={`Supporting Staff: ${item.supportingStaff.map((s) => s.name).join(", ")}`}
                                    className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800 shrink-0"
                                  >
                                    +{item.supportingStaff.length} supporting
                                  </span>
                                )}
                              {item.isAssignedStaffInactive && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 shrink-0">
                                  Inactive
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-sm font-normal text-slate-400">
                              {isItemClosed ? "—" : "Unassigned"}
                            </span>
                          )}
                        </TableCell>

                        {/* 7. Submitter & Date */}
                        <TableCell className="py-3 px-4 whitespace-nowrap align-top overflow-hidden">
                          <div className="text-sm">
                            <p
                              className="font-medium text-slate-800 dark:text-slate-200 truncate"
                              title={item.submitterName || undefined}
                            >
                              {item.submitterName}
                            </p>
                            <p className="text-sm text-slate-400 font-normal mt-0.5">
                              {item.createdAt}
                            </p>
                          </div>
                        </TableCell>

                        {/* 8. Actions */}
                        <TableCell className="py-3 pl-3 pr-4 text-right whitespace-nowrap align-top">
                          <div className="flex items-center justify-end gap-1.5">
                            {(item.status === "REWORK" ||
                              item.status === "REOPENED") &&
                              (item.isPrimaryDepartment ?? true) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAcceptRequest
                                      ? onAcceptRequest(item)
                                      : onAssign(item)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-700 border border-teal-200 hover:bg-teal-100 hover:text-teal-800 transition cursor-pointer shadow-2xs"
                                  title="Review and approve/assign reopen or rework request"
                                >
                                  <CheckCircle2 className="h-3 w-3 text-teal-600" />
                                  <span>
                                    {item.status === "REOPENED"
                                      ? "Review Reopening"
                                      : "Review Rework"}
                                  </span>
                                </button>
                              )}
                            <ActionMenu
                              widthClass="w-44"
                              items={[
                                {
                                  label: "Inspect",
                                  icon: <Eye className="h-3.5 w-3.5" />,
                                  onClick: () => onInspect(item, "progress"),
                                },
                                ...(canHeadSubmitResolution(item) &&
                                item.status !== "CLOSED" &&
                                item.status !== "RESOLVED" &&
                                item.status !== "REWORK" &&
                                item.status !== "REOPENED" &&
                                item.myDepartmentStatus !== "COMPLETED"
                                  ? [
                                      {
                                        label:
                                          item.isPrimaryDepartment !== false &&
                                          item.myInvolvementType !==
                                            "SUPPORTING"
                                            ? "Submit Resolution"
                                            : item.canSubmitFinalResolution !==
                                                false
                                              ? "Submit Resolution"
                                              : "Submit Findings",
                                        icon: (
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                        ),
                                        variant: "default" as const,
                                        onClick: () => onReviewResolution(item),
                                      },
                                    ]
                                  : []),
                                ...((item.status === "REWORK" ||
                                  item.status === "REOPENED") &&
                                (item.isPrimaryDepartment ?? true)
                                  ? [
                                      {
                                        label: "Accept Request",
                                        icon: (
                                          <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                                        ),
                                        variant: "default" as const,
                                        onClick: () =>
                                          onAcceptRequest
                                            ? onAcceptRequest(item)
                                            : onAssign(item),
                                      },
                                      ...(onRejectRequest
                                        ? [
                                            {
                                              label: "Decline Request",
                                              icon: (
                                                <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                                              ),
                                              variant: "danger" as const,
                                              onClick: () =>
                                                onRejectRequest(item),
                                            },
                                          ]
                                        : []),
                                    ]
                                  : []),
                                ...(!hasHeadResolutionAuthority(item) &&
                                item.status !== "REWORK" &&
                                !item.isBlocked &&
                                item.status !== "BLOCKED" &&
                                item.myDepartmentStatus !== "BLOCKED" &&
                                (item.status === "ESCALATED" ||
                                  item.slaStatus === "BREACHED" ||
                                  item.slaStatus === "AT_RISK" ||
                                  Boolean(item.escalationReason) ||
                                  item.escalationStage ===
                                    "GRIEVANCE_ESCALATED" ||
                                  Boolean(item.isReopened) ||
                                  isItemClosed)
                                  ? [
                                      {
                                        label: "Intervene",
                                        icon: (
                                          <AlertCircle className="h-3.5 w-3.5" />
                                        ),
                                        variant: "warning" as const,
                                        disabled: isItemClosed,
                                        onClick: () => {
                                          if (isItemClosed) return;
                                          onIntervene(item);
                                        },
                                      },
                                    ]
                                  : []),
                                ...(!hasHeadResolutionAuthority(item) &&
                                item.status !== "CLOSED" &&
                                item.status !== "RESOLVED" &&
                                item.status !== "REWORK" &&
                                item.status !== "COMPLETED" &&
                                item.status !== "UNDER_REVIEW" &&
                                item.myDepartmentStatus !== "COMPLETED" &&
                                item.status !== "ESCALATED" &&
                                item.slaStatus !== "BREACHED" &&
                                (!hasAssignedStaff ||
                                  item.myDepartmentStatus ===
                                    "PENDING_ASSIGNMENT")
                                  ? [
                                      {
                                        label: "Assign",
                                        icon: (
                                          <UserPlus className="h-3.5 w-3.5" />
                                        ),
                                        variant: "default" as const,
                                        onClick: () => onAssign(item),
                                      },
                                    ]
                                  : []),
                                ...(item.isAssignedStaffInactive &&
                                item.status !== "CLOSED" &&
                                item.status !== "RESOLVED"
                                  ? [
                                      {
                                        label: "Reassign (Staff Inactive)",
                                        icon: (
                                          <UserCheck className="h-3.5 w-3.5 text-rose-600" />
                                        ),
                                        variant: "warning" as const,
                                        onClick: () =>
                                          onAssign(
                                            item,
                                            item.assignedStaffId || "",
                                          ),
                                      },
                                    ]
                                  : []),
                                ...(!hasHeadResolutionAuthority(item) &&
                                !item.isAssignedStaffInactive &&
                                item.status !== "CLOSED" &&
                                item.status !== "RESOLVED" &&
                                item.status !== "COMPLETED" &&
                                item.status !== "UNDER_REVIEW" &&
                                item.myDepartmentStatus !== "COMPLETED" &&
                                item.status !== "ESCALATED" &&
                                item.slaStatus !== "BREACHED" &&
                                hasAssignedStaff &&
                                item.myDepartmentStatus !== "PENDING_ASSIGNMENT"
                                  ? [
                                      {
                                        label: "Change Assignment",
                                        icon: (
                                          <UserCheck className="h-3.5 w-3.5" />
                                        ),
                                        variant: "default" as const,
                                        onClick: () =>
                                          onAssign(
                                            item,
                                            item.assignedStaffId || "",
                                          ),
                                      },
                                    ]
                                  : []),
                                ...(!item.hasProposedKb &&
                                canHeadProposeKnowledge(item)
                                  ? [
                                      {
                                        label: "Propose KB Article",
                                        icon: (
                                          <BookOpen className="h-3.5 w-3.5" />
                                        ),
                                        variant: "default" as const,
                                        onClick: () => onProposeKb?.(item),
                                      },
                                    ]
                                  : []),
                              ]}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </table>
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-10 shrink-0 mt-auto border-t border-slate-200 bg-white dark:bg-slate-900">
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(localFilteredGrievances.length / pageSize)}
          totalCount={localFilteredGrievances.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          itemLabel="grievances"
        />
      </div>
    </div>
  );
}
