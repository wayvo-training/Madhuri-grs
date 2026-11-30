import type {
  DepartmentHeadTab,
  DepartmentMetricsSummary,
  GrievanceItem,
  StaffMember,
} from "@/types/department-head";

export function isResolutionSubmittedByHead(item: GrievanceItem): boolean {
  if (!item.submittedResolution) return false;
  // A resolution only represents an active "submitted by Head awaiting citizen review" state
  // when the grievance is actively in RESOLUTION_PENDING_APPROVAL or legacy UNDER_REVIEW status.
  // If the grievance was reopened or escalated, any past resolution belongs to a prior cycle.
  if (
    item.status !== "UNDER_REVIEW" &&
    item.status !== "RESOLUTION_PENDING_APPROVAL"
  ) {
    return false;
  }
  const role = item.submittedResolution.submittedByRole;
  if (role === "DEPARTMENT_HEAD" || role === "ADMIN") {
    return true;
  }
  if (
    item.hodIntervention?.resolutionAuthorityUserId &&
    item.submittedResolution.submittedByUserId ===
      item.hodIntervention.resolutionAuthorityUserId
  ) {
    return true;
  }
  return false;
}

export function hasHeadResolutionAuthority(item: GrievanceItem): boolean {
  if (
    item.status === "CLOSED" ||
    item.status === "RESOLVED" ||
    item.status === "COMPLETED" ||
    item.status === "REWORK" ||
    isResolutionSubmittedByHead(item)
  ) {
    return false;
  }
  return Boolean(
    item.hodIntervention?.isResolutionAuthority ||
      item.hodIntervention?.actionType === "ASSUME_RESOLUTION_AUTHORITY" ||
      item.hodIntervention?.actionType === "DIRECT_OVERSIGHT",
  );
}

export function canHeadSubmitResolution(item: GrievanceItem): boolean {
  if (
    item.status === "CLOSED" ||
    item.status === "RESOLVED" ||
    item.status === "COMPLETED" ||
    item.status === "REWORK" ||
    item.overallStatus === "CLOSED" ||
    item.overallStatus === "RESOLVED" ||
    isResolutionSubmittedByHead(item)
  ) {
    return false;
  }
  // If resolution is already submitted by Department Head and awaiting employee acceptance, head cannot submit again
  if (
    (item.status === "UNDER_REVIEW" ||
      item.status === "RESOLUTION_PENDING_APPROVAL") &&
    isResolutionSubmittedByHead(item)
  ) {
    return false;
  }
  // If this department's stage is already completed in a multi-department case
  if (item.myDepartmentStatus === "COMPLETED") {
    return false;
  }
  // 1. Department Head explicitly assumed resolution authority (and hasn't submitted yet)
  if (hasHeadResolutionAuthority(item)) {
    return true;
  }
  // 2. Grievance is directly assigned to the Department Head (e.g. via Smart Assignment)
  if (item.isAssignedToHead) {
    return true;
  }
  // 3. Staff submitted a resolution pending Head review
  if (
    (item.status === "UNDER_REVIEW" ||
      item.status === "RESOLUTION_PENDING_APPROVAL") &&
    item.submittedResolution &&
    !isResolutionSubmittedByHead(item)
  ) {
    return true;
  }
  // 4. Reopened grievance with submitted resolution pending Head review
  if (
    item.isReopened ||
    ((item.reopenCount ?? 0) > 0 &&
      item.submittedResolution &&
      !isResolutionSubmittedByHead(item))
  ) {
    return true;
  }
  return false;
}

export function requiresHeadResolutionReview(item: GrievanceItem): boolean {
  return canHeadSubmitResolution(item);
}

export function canHeadProposeKnowledge(item: GrievanceItem): boolean {
  if (item.hasProposedKb) return false;

  // Strictly only for user-accepted grievances (CLOSED status)
  const isUserAccepted =
    item.status === "CLOSED" || item.overallStatus === "CLOSED";
  if (!isUserAccepted) return false;

  // 1. Supporting Department: If supporting department head submitted department findings / resolution
  const isSupportingDept =
    item.myInvolvementType === "SUPPORTING" ||
    item.isPrimaryDepartment === false;

  if (isSupportingDept) {
    const hasSubmittedFindings =
      item.myDepartmentStatus === "COMPLETED" ||
      item.status === "COMPLETED" ||
      (item.supportingFindings && item.supportingFindings.length > 0);

    return Boolean(hasSubmittedFindings);
  }

  // 2. Lead / Primary Department: Final resolution submitted by Department Head
  const hasHeadResolution = Boolean(
    item.submittedResolution &&
      (item.submittedResolution.submittedByRole === "DEPARTMENT_HEAD" ||
        item.submittedResolution.submittedByRole === "ADMIN" ||
        item.isAssignedToHead ||
        Boolean(item.hodIntervention?.isResolutionAuthority) ||
        (item.hodIntervention?.resolutionAuthorityUserId &&
          item.submittedResolution.submittedByUserId ===
            item.hodIntervention.resolutionAuthorityUserId) ||
        item.isPrimaryDepartment !== false),
  );

  return hasHeadResolution;
}

export function computeDepartmentMetrics(
  grievances: GrievanceItem[],
  staffList: StaffMember[],
): DepartmentMetricsSummary {
  const isGrievanceBlocked = (g: GrievanceItem) =>
    Boolean(
      g.isBlocked ||
        (g.status || "").toUpperCase() === "BLOCKED" ||
        (g.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
        g.assignedStaffName === "Blocked",
    );

  const blockedCount = grievances.filter(
    (g) =>
      isGrievanceBlocked(g) &&
      g.status !== "CLOSED" &&
      g.status !== "RESOLVED" &&
      g.status !== "COMPLETED" &&
      g.myDepartmentStatus !== "COMPLETED" &&
      g.overallStatus !== "CLOSED" &&
      g.overallStatus !== "RESOLVED",
  ).length;

  const unassignedCount = grievances.filter(
    (g) =>
      !isGrievanceBlocked(g) &&
      (!g.assignedStaffId ||
        g.status === "SUBMITTED" ||
        g.status === "AWAITING_ROUTING" ||
        g.status === "AWAITING_ASSIGNMENT" ||
        g.status === "ROUTED" ||
        g.status === "PENDING_ASSIGNMENT" ||
        g.myDepartmentStatus === "PENDING_ASSIGNMENT" ||
        g.assignedStaffName === "Unassigned") &&
      g.status !== "CLOSED" &&
      g.status !== "RESOLVED" &&
      g.status !== "COMPLETED" &&
      g.myDepartmentStatus !== "COMPLETED" &&
      g.overallStatus !== "CLOSED" &&
      g.overallStatus !== "RESOLVED",
  ).length;

  const inProgressCount = grievances.filter(
    (g) =>
      !isGrievanceBlocked(g) &&
      g.status !== "CLOSED" &&
      g.status !== "RESOLVED" &&
      g.overallStatus !== "CLOSED" &&
      g.overallStatus !== "RESOLVED" &&
      Boolean(g.assignedStaffId) &&
      g.status !== "SUBMITTED" &&
      g.status !== "AWAITING_ROUTING" &&
      g.status !== "AWAITING_ASSIGNMENT" &&
      g.status !== "ROUTED" &&
      g.status !== "PENDING_ASSIGNMENT" &&
      g.myDepartmentStatus !== "PENDING_ASSIGNMENT" &&
      g.assignedStaffName !== "Unassigned",
  ).length;

  // SLA At Risk = 75%+ consumed, but not yet breached/escalated
  const slaAtRiskCount = grievances.filter(
    (g) =>
      g.slaStatus === "AT_RISK" &&
      g.status !== "ESCALATED" &&
      g.status !== "CLOSED" &&
      g.status !== "RESOLVED",
  ).length;

  // Escalated = Active grievances requiring HOD intervention (escalated or SLA breached)
  const escalatedCount = grievances.filter(
    (g) =>
      (g.status === "ESCALATED" ||
        g.slaStatus === "BREACHED" ||
        Boolean(g.escalationReason || g.hodIntervention)) &&
      g.status !== "CLOSED" &&
      g.status !== "RESOLVED",
  ).length;

  const atRiskCount = slaAtRiskCount;

  const reopenedCount = grievances.filter(
    (g) =>
      (g.isReopened || g.status === "REOPENED" || g.status === "REWORK") &&
      g.status !== "CLOSED" &&
      g.status !== "RESOLVED",
  ).length;

  const crossDeptCount = grievances.filter(
    (g) => g.isCrossDepartment && g.status !== "CLOSED",
  ).length;

  const resolutionReviewCount = grievances.filter((g) =>
    requiresHeadResolutionReview(g),
  ).length;

  const closedCount = grievances.filter(
    (g) => g.status === "CLOSED" || g.status === "RESOLVED",
  ).length;

  const highCriticalCount = grievances.filter(
    (g) =>
      (g.priority === "CRITICAL" || g.priority === "HIGH") &&
      g.status !== "CLOSED",
  ).length;

  const exceptionsCount = grievances.filter(
    (g) =>
      (!g.assignedStaffId ||
        g.status === "SUBMITTED" ||
        g.status === "AWAITING_ROUTING" ||
        g.status === "AWAITING_ASSIGNMENT" ||
        g.status === "ROUTED" ||
        g.isReopened ||
        g.status === "REOPENED" ||
        g.status === "REWORK" ||
        g.isCrossDepartment ||
        g.slaStatus === "BREACHED" ||
        Boolean(g.escalationReason || g.hodIntervention)) &&
      g.status !== "CLOSED" &&
      g.status !== "RESOLVED",
  ).length;

  const slaCriticalCount = grievances.filter(
    (g) =>
      (g.slaStatus === "BREACHED" ||
        g.status === "ESCALATED" ||
        Boolean(g.escalationReason || g.hodIntervention)) &&
      g.status !== "CLOSED" &&
      g.status !== "RESOLVED",
  ).length;

  const totalStaffCapacity = staffList.reduce(
    (acc, s) => acc + s.maxCapacity,
    0,
  );

  const totalActiveTickets = staffList.reduce(
    (acc, s) => acc + s.activeTickets,
    0,
  );

  const activeStaffCount = staffList.filter(
    (s) => s.status === "ACTIVE",
  ).length;

  const onLeaveStaffCount = staffList.filter(
    (s) => s.status === "ON_LEAVE",
  ).length;

  return {
    unassignedCount,
    blockedCount,
    inProgressCount,
    slaAtRiskCount,
    escalatedCount,
    atRiskCount,
    reopenedCount,
    crossDeptCount,
    resolutionReviewCount,
    closedCount,
    highCriticalCount,
    exceptionsCount,
    slaCriticalCount,
    totalStaffCapacity,
    totalActiveTickets,
    activeStaffCount,
    onLeaveStaffCount,
  };
}

export function computeAttentionRequiredList(
  grievances: GrievanceItem[],
): GrievanceItem[] {
  return grievances
    .filter((g) => {
      if (g.status === "CLOSED" || g.status === "RESOLVED") return false;
      const isBlocked =
        Boolean(g.isBlocked) ||
        (g.status || "").toUpperCase() === "BLOCKED" ||
        (g.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
        g.assignedStaffName === "Blocked";
      const isStaffInactive = Boolean(g.isAssignedStaffInactive);
      const isBreached =
        g.slaStatus === "BREACHED" ||
        g.status === "ESCALATED" ||
        Boolean(g.escalationReason || g.hodIntervention);
      const isAtRisk = g.slaStatus === "AT_RISK";
      const isUnassigned =
        !isBlocked &&
        (!g.assignedStaffId ||
          g.status === "SUBMITTED" ||
          g.status === "AWAITING_ROUTING" ||
          g.status === "AWAITING_ASSIGNMENT" ||
          g.status === "ROUTED" ||
          g.status === "PENDING_ASSIGNMENT" ||
          g.myDepartmentStatus === "PENDING_ASSIGNMENT" ||
          g.assignedStaffName === "Unassigned");
      const isPendingReview = requiresHeadResolutionReview(g);
      const isPendingGracePeriod = Boolean(
        g.hasPendingExtension || g.latestExtension?.status === "PENDING",
      );
      const isException =
        g.isReopened ||
        g.status === "REOPENED" ||
        g.status === "REWORK" ||
        g.isCrossDepartment;
      return (
        isStaffInactive ||
        isPendingGracePeriod ||
        isBreached ||
        isAtRisk ||
        isUnassigned ||
        isPendingReview ||
        isException
      );
    })
    .sort((a, b) => {
      const getPriorityRank = (g: GrievanceItem) => {
        const isBlocked =
          Boolean(g.isBlocked) ||
          (g.status || "").toUpperCase() === "BLOCKED" ||
          (g.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
          g.assignedStaffName === "Blocked";
        if (g.isAssignedStaffInactive) return 5;
        if (g.hasPendingExtension || g.latestExtension?.status === "PENDING")
          return 4.5;
        if (
          g.slaStatus === "BREACHED" ||
          g.status === "ESCALATED" ||
          g.escalationReason ||
          g.hodIntervention
        )
          return 4;
        if (g.slaStatus === "AT_RISK") return 3;
        if (!isBlocked && !g.assignedStaffId) return 2;
        return 1;
      };
      return getPriorityRank(b) - getPriorityRank(a);
    });
}

export interface FilterGrievanceOptions {
  selectedTab: DepartmentHeadTab;
  searchQuery: string;
  priorityFilter: string;
  staffFilter: string;
  statusFilter?: string;
  departmentFilter?: string;
  slaFilter?: string;
  categoryFilter?: string;
  subCategoryFilter?: string;
}

export function filterDepartmentGrievances(
  grievances: GrievanceItem[],
  {
    selectedTab,
    searchQuery,
    priorityFilter,
    staffFilter,
    statusFilter,
    departmentFilter,
    slaFilter,
    categoryFilter,
    subCategoryFilter,
  }: FilterGrievanceOptions,
): GrievanceItem[] {
  return grievances.filter((g) => {
    if (selectedTab === "CLOSED") {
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
          s !== "COMPLETED"
        )
          return false;
      }
    } else {
      if (
        statusFilter !== "CLOSED" &&
        statusFilter !== "RESOLVED" &&
        selectedTab !== "ALL" &&
        ["CLOSED", "RESOLVED"].includes(g.status)
      ) {
        return false;
      }
    }

    if (selectedTab === "EXCEPTIONS") {
      const isException =
        !g.assignedStaffId ||
        g.status === "SUBMITTED" ||
        g.status === "AWAITING_ROUTING" ||
        g.status === "AWAITING_ASSIGNMENT" ||
        g.status === "ROUTED" ||
        g.isReopened ||
        g.status === "REOPENED" ||
        g.status === "REWORK" ||
        g.isCrossDepartment ||
        g.slaStatus === "BREACHED" ||
        Boolean(g.escalationReason || g.hodIntervention);
      if (!isException) return false;
    }
    if (selectedTab === "UNASSIGNED") {
      const isBlocked =
        Boolean(g.isBlocked) ||
        (g.status || "").toUpperCase() === "BLOCKED" ||
        (g.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
        g.assignedStaffName === "Blocked";
      if (isBlocked) return false;
      const isUnassigned =
        (!g.assignedStaffId ||
          g.status === "SUBMITTED" ||
          g.status === "AWAITING_ROUTING" ||
          g.status === "AWAITING_ASSIGNMENT" ||
          g.status === "ROUTED" ||
          g.status === "PENDING_ASSIGNMENT" ||
          g.myDepartmentStatus === "PENDING_ASSIGNMENT" ||
          g.assignedStaffName === "Unassigned") &&
        g.status !== "CLOSED" &&
        g.status !== "RESOLVED" &&
        g.status !== "COMPLETED" &&
        g.myDepartmentStatus !== "COMPLETED" &&
        g.overallStatus !== "CLOSED" &&
        g.overallStatus !== "RESOLVED";
      if (!isUnassigned) return false;
    }
    if (selectedTab === "BLOCKED") {
      const isBlocked =
        Boolean(g.isBlocked) ||
        (g.status || "").toUpperCase() === "BLOCKED" ||
        (g.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
        g.assignedStaffName === "Blocked";
      if (!isBlocked) return false;
      if (
        g.status === "CLOSED" ||
        g.status === "RESOLVED" ||
        g.overallStatus === "CLOSED" ||
        g.overallStatus === "RESOLVED"
      )
        return false;
    }
    if (selectedTab === "IN_PROGRESS") {
      const isBlocked =
        Boolean(g.isBlocked) ||
        (g.status || "").toUpperCase() === "BLOCKED" ||
        (g.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
        g.assignedStaffName === "Blocked";
      if (isBlocked) return false;
      const isInProgress =
        !["CLOSED", "RESOLVED"].includes(g.status) &&
        (g.status === "IN_PROGRESS" ||
          g.status === "ASSIGNED" ||
          g.status === "AWAITING_INFORMATION" ||
          g.status === "REWORK" ||
          g.myDepartmentStatus === "IN_PROGRESS" ||
          g.myDepartmentStatus === "ASSIGNED");
      if (!isInProgress) return false;
    }
    if (
      selectedTab === "HIGH_CRITICAL" &&
      !["CRITICAL", "HIGH"].includes(g.priority)
    ) {
      return false;
    }
    if (
      (selectedTab === "AT_RISK" || selectedTab === "SLA_RISK") &&
      (g.slaStatus !== "AT_RISK" ||
        g.status === "ESCALATED" ||
        ["CLOSED", "RESOLVED"].includes(g.status))
    ) {
      return false;
    }
    if (selectedTab === "SLA_CRITICAL") {
      const isCritical =
        (g.slaStatus === "BREACHED" ||
          g.status === "ESCALATED" ||
          Boolean(g.escalationReason || g.hodIntervention)) &&
        !["CLOSED", "RESOLVED"].includes(g.status);
      if (!isCritical) return false;
    }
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
        Boolean(g.escalationReason || g.hodIntervention);
      if (!isEscalated) return false;
    }
    if (
      selectedTab === "REOPENED" &&
      !g.isReopened &&
      g.status !== "REOPENED" &&
      g.status !== "REWORK"
    ) {
      return false;
    }
    if (selectedTab === "CROSS_DEPT" && !g.isCrossDepartment) return false;
    if (
      selectedTab === "RESOLUTION_REVIEW" &&
      !requiresHeadResolutionReview(g)
    ) {
      return false;
    }

    if (statusFilter && statusFilter !== "ALL") {
      const s = (g.status || "").toUpperCase();
      const myDeptStatus = (g.myDepartmentStatus || "").toUpperCase();
      const overallStatus = (g.overallStatus || "").toUpperCase();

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
          Boolean(g.escalationReason || g.hodIntervention);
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
          !["AWAITING_INFORMATION", "WAITING_ON_USER", "PENDING_INFO"].includes(
            s,
          )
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
            (isResolutionSubmittedByHead(g) || !canHeadSubmitResolution(g))) ||
          ["AWAITING_INFORMATION", "WAITING_ON_USER", "PENDING_INFO"].includes(
            s,
          )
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
          ((s === "UNDER_REVIEW" || s === "RESOLUTION_PENDING_APPROVAL") &&
            (isResolutionSubmittedByHead(g) || !canHeadSubmitResolution(g))) ||
          ["AWAITING_INFORMATION", "WAITING_ON_USER", "PENDING_INFO"].includes(
            s,
          )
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

    if (departmentFilter && departmentFilter !== "ALL") {
      const matchCollab = g.collaboratingDepartments?.some(
        (d) =>
          d === departmentFilter ||
          d.toLowerCase() === departmentFilter.toLowerCase(),
      );
      if (!matchCollab) return false;
    }

    if (slaFilter && slaFilter !== "ALL") {
      if (g.slaStatus !== slaFilter) return false;
    }

    if (categoryFilter && categoryFilter !== "ALL") {
      if (g.category !== categoryFilter) return false;
    }

    if (subCategoryFilter && subCategoryFilter !== "ALL") {
      if (g.subcategory !== subCategoryFilter) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = g.title.toLowerCase().includes(q);
      const matchCode = g.ticketCode.toLowerCase().includes(q);
      const matchSub = g.submitterName.toLowerCase().includes(q);
      const matchCat =
        g.category.toLowerCase().includes(q) ||
        g.subcategory.toLowerCase().includes(q);
      const matchCollab = g.collaboratingDepartments?.some((d) =>
        d.toLowerCase().includes(q),
      );
      if (!matchTitle && !matchCode && !matchSub && !matchCat && !matchCollab) {
        return false;
      }
    }

    if (priorityFilter !== "ALL" && g.priority !== priorityFilter) return false;

    if (staffFilter === "UNASSIGNED") {
      const isBlocked =
        Boolean(g.isBlocked) ||
        (g.status || "").toUpperCase() === "BLOCKED" ||
        (g.myDepartmentStatus || "").toUpperCase() === "BLOCKED" ||
        g.assignedStaffName === "Blocked";
      if (isBlocked) return false;
      if (g.assignedStaffId) return false;
    }
    if (
      staffFilter !== "ALL" &&
      staffFilter !== "UNASSIGNED" &&
      g.assignedStaffId !== staffFilter
    ) {
      return false;
    }

    return true;
  });
}
