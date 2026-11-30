"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ProposeKnowledgeModal } from "@/components/knowledge/ProposeKnowledgeModal";
import { NotificationsPageView } from "@/components/notifications/NotificationsPageView";
import { ResolutionForm } from "@/components/staff/resolution-form";
import {
  useDepartmentHeadNavigation,
  useGrievanceActions,
  useQueueFilters,
  useStaffActions,
} from "@/hooks/department-head";
import { hasHeadResolutionAuthority } from "@/lib/department-head/filters";
import type {
  CaseDrawerTab,
  DepartmentHeadOverviewProps,
  DocumentPreviewData,
  EscalationBottleneck,
  EscalationInterventionType,
  GrievanceItem,
  StaffMember,
} from "@/types/department-head";
import type { GrievanceLifecycleStatus } from "@/types/grievance-status";
import type { StaffGrievanceItem } from "@/types/staff";
import { DepartmentHeadViewSwitcher } from "./components";
import { DepartmentHeadProvider } from "./DepartmentHeadContext";
import {
  AcceptReworkModal,
  CaseFileInspectionModal,
  DeclineRequestModal,
  DepartmentHeadEscalationModal,
  DepartmentHeadResolutionModal,
  DocumentViewerModal,
  SmartStaffAssignmentModal,
} from "./modals";
import {
  ActivityView,
  KnowledgeView,
  OverviewView,
  QueueView,
  StaffView,
} from "./views";

export function DepartmentHeadOverviewInner({
  initialData,
  departmentName = "Department Operations",
  hodName = "Department Head",
  hodEmail = "",
  employeeCode = "HOD-01",
  isAdminPreview: _isAdminPreview = false,
  initialView = "overview",
  initialStatusFilter,
  initialPriorityFilter,
  initialStaffFilter,
  initialTab,
}: DepartmentHeadOverviewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Data management via server component initialData
  const [grievances, setGrievances] = useState<GrievanceItem[]>(
    initialData?.grievances || [],
  );
  const [staffList, setStaffList] = useState<StaffMember[]>(
    initialData?.staffList || [],
  );
  const [governanceAuditFeed, setGovernanceAuditFeed] = useState(
    initialData?.governanceAuditFeed || [],
  );
  const [availableDepartments, setAvailableDepartments] = useState(
    initialData?.availableDepartments || [],
  );
  const [selectedDeptId, setSelectedDeptId] = useState<string>(
    initialData?.selectedDeptId || "",
  );

  const [currentDepartmentName, setCurrentDepartmentName] =
    useState(departmentName);
  const [currentHodName, setCurrentHodName] = useState(hodName);
  const [currentHodEmail, setCurrentHodEmail] = useState(hodEmail);
  const [currentEmployeeCode, setCurrentEmployeeCode] = useState(employeeCode);
  const [isLoading, setIsLoading] = useState(false);

  // Synchronize state when server component passes fresh initialData
  useEffect(() => {
    if (initialData) {
      if (initialData.grievances) setGrievances(initialData.grievances);
      if (initialData.staffList) setStaffList(initialData.staffList);
      if (initialData.governanceAuditFeed)
        setGovernanceAuditFeed(initialData.governanceAuditFeed);
      if (initialData.availableDepartments)
        setAvailableDepartments(initialData.availableDepartments);
      if (initialData.selectedDeptId)
        setSelectedDeptId(initialData.selectedDeptId);
    }
    if (departmentName) setCurrentDepartmentName(departmentName);
    if (hodName) setCurrentHodName(hodName);
    if (hodEmail) setCurrentHodEmail(hodEmail);
    if (employeeCode) setCurrentEmployeeCode(employeeCode);
  }, [initialData, departmentName, hodName, hodEmail, employeeCode]);

  const loadData = useCallback(
    async (deptId?: string, isSilentRefresh = false) => {
      const targetDeptId = deptId !== undefined ? deptId : selectedDeptId;
      if (targetDeptId && targetDeptId !== selectedDeptId) {
        setSelectedDeptId(targetDeptId);
        const params = new URLSearchParams(searchParams.toString());
        params.set("deptId", targetDeptId);
        router.push(`${pathname}?${params.toString()}`);
      } else {
        if (!isSilentRefresh) {
          setIsLoading(true);
        }
        router.refresh();
        setIsLoading(false);
      }
    },
    [selectedDeptId, searchParams, pathname, router],
  );

  // Navigation
  const { activeView, switchView } = useDepartmentHeadNavigation(initialView);
  const queryClient = useQueryClient();

  // Background prefetch notifications & knowledge so tab clicks are 0ms
  useEffect(() => {
    queryClient.prefetchQuery({
      queryKey: ["notifications", "me"],
      queryFn: async () => {
        const res = await fetch("/api/notifications");
        const data = await res.json();
        return data.success && Array.isArray(data.notifications)
          ? data.notifications
          : [];
      },
      staleTime: 5 * 60 * 1000,
    });

    queryClient.prefetchQuery({
      queryKey: ["department-head-knowledge"],
      queryFn: async () => {
        const res = await fetch("/api/department-head/knowledge");
        const data = await res.json();
        return data.success && Array.isArray(data.articles)
          ? data.articles
          : [];
      },
      staleTime: 5 * 60 * 1000,
    });
  }, [queryClient]);

  // Queue Filters & Metrics
  const {
    selectedTab,
    setSelectedTab,
    searchQuery,
    setSearchQuery,
    priorityFilter,
    setPriorityFilter,
    staffFilter,
    setStaffFilter,
    statusFilter,
    setStatusFilter,
    departmentFilter,
    setDepartmentFilter,
    resetFilters,
    metrics,
    attentionRequiredList,
    filteredGrievances,
  } = useQueueFilters({
    grievances,
    staffList,
    initialMetrics: initialData?.metrics,
    initialStatusFilter,
    initialPriorityFilter,
    initialStaffFilter,
    initialTab,
  });

  // Operational Grievance Actions
  const {
    actionSuccessMessage,
    setActionSuccessMessage,
    showSuccess,
    handleAssignmentSuccess,
    handleEscalationSubmit: executeEscalationSubmit,
    handleResolutionSubmit: executeResolutionSubmit,
    handleAddInternalNote,
    handleAddCollaborationNote,
    handleDownloadDocument,
  } = useGrievanceActions({
    currentHodName,
    hodName,
    staffList,
    setStaffList,
    setGrievances,
    setGovernanceAuditFeed,
    loadData,
  });

  // Staff Availability Actions
  const { handleToggleStaffAvailability } = useStaffActions({
    setStaffList,
    showSuccess,
    loadData,
  });

  // Modals state
  const [assignModalGrievance, setAssignModalGrievance] =
    useState<GrievanceItem | null>(null);

  const [escalationModalGrievance, setEscalationModalGrievance] =
    useState<GrievanceItem | null>(null);
  const [escalationBottleneck, setEscalationBottleneck] =
    useState<EscalationBottleneck>("STAFF_CAPACITY");
  const [escalationBottleneckExplanation, setEscalationBottleneckExplanation] =
    useState("");
  const [escalationInterventionType, setEscalationInterventionType] =
    useState<EscalationInterventionType>("ASSUME_RESOLUTION_AUTHORITY");
  const [escalationTargetStaffId, setEscalationTargetStaffId] = useState("");
  const [escalationTargetDept, setEscalationTargetDept] = useState("");
  const [escalationNote, setEscalationNote] = useState("");
  const [escalationExtensionHours, setEscalationExtensionHours] =
    useState<number>(24);

  const [resolutionModalGrievance, setResolutionModalGrievance] =
    useState<GrievanceItem | null>(null);
  const [resolutionDecision, setResolutionDecision] = useState<
    "APPROVE" | "CLARIFY"
  >("APPROVE");
  const [resolutionFeedback, setResolutionFeedback] = useState("");

  const [selectedCaseFile, setSelectedCaseFile] =
    useState<GrievanceItem | null>(null);
  const [caseDrawerTab, setCaseDrawerTab] = useState<CaseDrawerTab>("progress");

  const [previewDocument, setPreviewDocument] =
    useState<DocumentPreviewData | null>(null);

  const [proposeKbGrievance, setProposeKbGrievance] =
    useState<GrievanceItem | null>(null);

  const [declineModalGrievance, setDeclineModalGrievance] =
    useState<GrievanceItem | null>(null);
  const [acceptReworkModalGrievance, setAcceptReworkModalGrievance] =
    useState<GrievanceItem | null>(null);

  // Modal Handlers
  const handleOpenProposeKbModal = useCallback((item: GrievanceItem) => {
    setProposeKbGrievance(item);
  }, []);

  const handleOpenAssignModal = useCallback(
    (item: GrievanceItem, _currentStaffId?: string) => {
      if (
        item.status === "CLOSED" ||
        item.status === "RESOLVED" ||
        item.status === "COMPLETED" ||
        item.status === "UNDER_REVIEW" ||
        item.myDepartmentStatus === "COMPLETED"
      ) {
        toast.error(
          `Cannot assign or change assignment for a ${item.status.toLowerCase().replace(/_/g, " ")} grievance.`,
        );
        return;
      }
      if (item.isBlocked || item.myDepartmentStatus === "BLOCKED") {
        toast.error(
          "Cannot assign staff: This department is currently BLOCKED waiting for prerequisite departments to complete.",
        );
        return;
      }
      setAssignModalGrievance(item);
    },
    [],
  );

  const handleOpenEscalateModal = useCallback(
    (item: GrievanceItem) => {
      if (
        item.status === "CLOSED" ||
        item.status === "RESOLVED" ||
        item.status === "COMPLETED" ||
        item.overallStatus === "CLOSED" ||
        item.overallStatus === "RESOLVED" ||
        item.myDepartmentStatus === "COMPLETED"
      ) {
        toast.error(
          `Cannot intervene on a ${String(item.overallStatus || item.status).toLowerCase()} grievance.`,
        );
        return;
      }
      if (
        item.isBlocked ||
        item.myDepartmentStatus === "BLOCKED" ||
        item.status === "BLOCKED"
      ) {
        toast.error(
          "Cannot intervene: This department is currently BLOCKED waiting for prerequisite departments to complete.",
        );
        return;
      }
      setEscalationModalGrievance(item);
      setEscalationBottleneck("STAFF_CAPACITY");
      setEscalationBottleneckExplanation("");
      setEscalationInterventionType("ASSUME_RESOLUTION_AUTHORITY");
      setEscalationTargetStaffId("");
      const defaultDept =
        availableDepartments.find(
          (d) =>
            d.name !== currentDepartmentName &&
            !item.collaboratingDepartments?.includes(d.name),
        )?.name || "";
      setEscalationTargetDept(defaultDept);
      setEscalationNote("");
      setEscalationExtensionHours(24);
    },
    [availableDepartments, currentDepartmentName],
  );

  const handleOpenResolutionModal = useCallback((item: GrievanceItem) => {
    setResolutionModalGrievance(item);
    setResolutionDecision("APPROVE");
    setResolutionFeedback("");
  }, []);

  const handleInspectCase = useCallback(
    (item: GrievanceItem, tab: CaseDrawerTab = "progress") => {
      setSelectedCaseFile(item);
      setCaseDrawerTab(tab);
    },
    [],
  );

  const handleOpenDeclineModal = useCallback((item: GrievanceItem) => {
    setDeclineModalGrievance(item);
  }, []);

  const handleOpenAcceptReworkModal = useCallback((item: GrievanceItem) => {
    setAcceptReworkModalGrievance(item);
  }, []);

  const handleExecuteDeclineRequest = useCallback(
    async (item: GrievanceItem, reason: string): Promise<boolean> => {
      try {
        const res = await fetch(
          `/api/department-head/grievances/${item.id}/review-request`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              decision: "REJECT",
              reason,
            }),
          },
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          toast.error(data.message || "Failed to decline request.");
          return false;
        }

        toast.success(
          data.message ||
            (data.isClosed
              ? `Rework request rejected. Maximum reviews reached (3/3). Case CLOSED.`
              : `Rework request declined. Grievance reverted to RESOLVED.`),
        );

        const targetStatus =
          (data.status as GrievanceLifecycleStatus) ||
          (data.isClosed
            ? "CLOSED"
            : item.status === "REWORK"
              ? "RESOLVED"
              : "CLOSED");
        setGrievances((prev) =>
          prev.map((g) =>
            g.id === item.id
              ? {
                  ...g,
                  status: targetStatus,
                  rejectionCount:
                    typeof data.rejectionCount === "number"
                      ? data.rejectionCount
                      : (g.rejectionCount ?? 0) + 1,
                  rejectionInfo: {
                    type: item.status === "REWORK" ? "REWORK" : "REOPEN",
                    reason,
                    rejectedAt: new Date().toISOString(),
                  },
                }
              : g,
          ),
        );
        setSelectedCaseFile(null);
        loadData(selectedDeptId, true);
        return true;
      } catch (err) {
        console.error("Error declining request:", err);
        toast.error("An unexpected error occurred while declining request.");
        return false;
      }
    },
    [loadData, selectedDeptId],
  );

  const handleDirectIntervention = useCallback(
    async (item: GrievanceItem) => {
      if (
        item.status === "CLOSED" ||
        item.status === "RESOLVED" ||
        item.status === "COMPLETED" ||
        item.overallStatus === "CLOSED" ||
        item.overallStatus === "RESOLVED" ||
        item.myDepartmentStatus === "COMPLETED"
      ) {
        toast.error("Cannot intervene on a closed or resolved grievance.");
        return;
      }
      try {
        const res = await fetch(
          `/api/department-head/grievances/${item.id}/review-request`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              decision: "APPROVE",
              reason: "Department Head assumed direct authority to resolve",
            }),
          },
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          toast.error(
            data.message || "Failed to assume direct authority on grievance.",
          );
          return;
        }

        toast.success(
          "Direct authority assumed. You may now investigate and submit the revised resolution.",
        );

        const updatedGrievance: GrievanceItem = {
          ...item,
          status: "IN_PROGRESS",
          assignedStaffName: currentHodName || "Department Head",
          isAssignedToHead: true,
          reopenCount: (item.reopenCount ?? 0) + 1,
          hodIntervention: {
            actionType: "ASSUME_RESOLUTION_AUTHORITY",
            actionLabel: "Direct Resolution Authority",
            note: "Department Head assumed direct authority",
            intervenedAt: "Just now",
            intervenedBy: currentHodName || "Department Head",
            isResolutionAuthority: true,
            resolutionAuthorityName: currentHodName || "Department Head",
          },
        };

        setGrievances((prev) =>
          prev.map((g) => (g.id === item.id ? updatedGrievance : g)),
        );
        setSelectedCaseFile(null);
        loadData(selectedDeptId, true);

        // Open resolution modal directly so Head can formulate resolution
        handleOpenResolutionModal(updatedGrievance);
      } catch (err) {
        console.error("Error assuming direct authority:", err);
        toast.error("Failed to assume direct authority.");
      }
    },
    [currentHodName, handleOpenResolutionModal, loadData, selectedDeptId],
  );

  const handleEscalationFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalationModalGrievance) return;

    if (escalationInterventionType === "REASSIGN" && !escalationTargetStaffId) {
      const g = escalationModalGrievance;
      setEscalationModalGrievance(null);
      handleOpenAssignModal(g);
      return;
    }

    const currentModalGrievance = escalationModalGrievance;
    const isAssumingAuthority =
      escalationInterventionType === "ASSUME_RESOLUTION_AUTHORITY" ||
      escalationInterventionType === "DIRECT_OVERSIGHT";

    await executeEscalationSubmit({
      grievance: currentModalGrievance,
      bottleneck: escalationBottleneck,
      bottleneckExplanation: escalationBottleneckExplanation,
      interventionType: escalationInterventionType,
      targetStaffId: escalationTargetStaffId,
      targetDept: escalationTargetDept,
      note: escalationNote,
      extensionHours: escalationExtensionHours,
    });
    setEscalationModalGrievance(null);

    if (isAssumingAuthority) {
      handleOpenResolutionModal({
        ...currentModalGrievance,
        hodIntervention: {
          actionType: escalationInterventionType,
          actionLabel:
            escalationInterventionType === "ASSUME_RESOLUTION_AUTHORITY"
              ? "Resolution Authority Assumed"
              : "Direct Oversight",
          note: escalationNote,
          intervenedAt: "Just now",
          intervenedBy: currentHodName || "Department Head",
          isResolutionAuthority: true,
          resolutionAuthorityName: currentHodName || "Department Head",
        },
      });
    }
  };

  const handleResolutionFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolutionModalGrievance) return;

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    const findings = formData.get("findings") as string | null;
    const actionTaken = formData.get("actionTaken") as string | null;

    await executeResolutionSubmit({
      grievance: resolutionModalGrievance,
      decision: resolutionDecision,
      feedback: resolutionFeedback,
      findings: findings || undefined,
      actionTaken: actionTaken || undefined,
    });
    setResolutionModalGrievance(null);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5 sm:gap-3">
      {/* Top View Navigation & Global Controls */}
      <DepartmentHeadViewSwitcher
        activeView={activeView}
        switchView={switchView}
        unassignedCount={metrics.unassignedCount}
        staffCount={staffList.length}
        atRiskCount={metrics.atRiskCount}
        escalatedCount={metrics.escalatedCount}
        availableDepartments={availableDepartments}
        selectedDeptId={selectedDeptId}
        currentDepartmentName={currentDepartmentName}
        onDepartmentChange={(deptId) => {
          setSelectedDeptId(deptId);
          loadData(deptId);
        }}
        actionSuccessMessage={actionSuccessMessage}
        onClearSuccessMessage={() => setActionSuccessMessage(null)}
      />

      {/* Main Feature Views */}
      {activeView === "overview" && (
        <OverviewView
          currentDepartmentName={currentDepartmentName}
          currentHodName={currentHodName}
          currentHodEmail={currentHodEmail}
          currentEmployeeCode={currentEmployeeCode}
          metrics={metrics}
          attentionRequiredList={attentionRequiredList}
          grievances={grievances}
          staffList={staffList}
          governanceAuditFeed={governanceAuditFeed}
          isLoading={isLoading}
          onViewQueue={() => switchView("queue")}
          onViewStaff={() => switchView("staff")}
          onViewActivity={() => switchView("activity")}
          onInspectGrievance={handleInspectCase}
          onAssignGrievance={handleOpenAssignModal}
          onFilterQueue={(filterType, value) => {
            setSearchQuery("");
            setStaffFilter("ALL");
            setDepartmentFilter("ALL");
            if (filterType === "status") {
              setPriorityFilter("ALL");
              if (value === "CLOSED" || value === "RESOLVED") {
                setSelectedTab("CLOSED");
                setStatusFilter(value);
                switchView("queue", {
                  view: "queue",
                  tab: "CLOSED",
                  status: value,
                });
              } else if (value === "ESCALATED") {
                setSelectedTab("ESCALATED");
                setStatusFilter("ESCALATED");
                switchView("queue", {
                  view: "queue",
                  tab: "ESCALATED",
                  status: "ESCALATED",
                });
              } else if (value === "BLOCKED") {
                setSelectedTab("BLOCKED");
                setStatusFilter("BLOCKED");
                switchView("queue", {
                  view: "queue",
                  tab: "BLOCKED",
                  status: "BLOCKED",
                });
              } else if (value === "UNASSIGNED") {
                setSelectedTab("UNASSIGNED");
                setStatusFilter("UNASSIGNED");
                switchView("queue", {
                  view: "queue",
                  tab: "UNASSIGNED",
                  status: "UNASSIGNED",
                });
              } else if (value === "IN_PROGRESS") {
                setSelectedTab("IN_PROGRESS");
                setStatusFilter("IN_PROGRESS");
                switchView("queue", {
                  view: "queue",
                  tab: "IN_PROGRESS",
                  status: "IN_PROGRESS",
                });
              } else {
                setSelectedTab("ALL");
                setStatusFilter(value);
                switchView("queue", { view: "queue", status: value });
              }
            } else if (filterType === "priority") {
              setStatusFilter("ALL");
              setSelectedTab("ALL");
              setPriorityFilter(value);
              switchView("queue", { view: "queue", priority: value });
            }
          }}
        />
      )}

      {activeView === "queue" && (
        <QueueView
          grievances={grievances}
          filteredGrievances={filteredGrievances}
          staffList={staffList}
          selectedTab={selectedTab}
          setSelectedTab={setSelectedTab}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          priorityFilter={priorityFilter}
          setPriorityFilter={setPriorityFilter}
          staffFilter={staffFilter}
          setStaffFilter={setStaffFilter}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          departmentFilter={departmentFilter}
          setDepartmentFilter={setDepartmentFilter}
          availableDepartments={availableDepartments}
          selectedDeptId={selectedDeptId}
          isLoading={isLoading}
          onDepartmentChange={(deptId) => {
            setSelectedDeptId(deptId);
            loadData(deptId);
          }}
          resetFilters={resetFilters}
          metrics={metrics}
          onInspect={handleInspectCase}
          onAssign={handleOpenAssignModal}
          onIntervene={handleOpenEscalateModal}
          onDirectIntervene={handleDirectIntervention}
          onAcceptRequest={handleOpenAcceptReworkModal}
          onRejectRequest={handleOpenDeclineModal}
          onReviewResolution={handleOpenResolutionModal}
          onProposeKb={handleOpenProposeKbModal}
        />
      )}

      {activeView === "staff" && (
        <StaffView
          staffList={staffList}
          grievances={grievances}
          currentDepartmentName={currentDepartmentName}
          metrics={metrics}
          isLoading={isLoading}
          onToggleAvailability={handleToggleStaffAvailability}
          onInspect={handleInspectCase}
          onReassign={(item, staffId) => handleOpenAssignModal(item, staffId)}
          onFilterStaffInQueue={(staffId) => {
            setSearchQuery("");
            setPriorityFilter("ALL");
            setStatusFilter("ALL");
            setSelectedTab("ALL");
            setDepartmentFilter("ALL");
            setStaffFilter(staffId);
            switchView("queue", { view: "queue", staff: staffId });
          }}
        />
      )}

      {activeView === "activity" && (
        <ActivityView
          governanceAuditFeed={governanceAuditFeed}
          isLoading={isLoading}
        />
      )}

      {activeView === "sla" && (
        <QueueView
          grievances={grievances}
          filteredGrievances={filteredGrievances}
          staffList={staffList}
          selectedTab="ESCALATED"
          setSelectedTab={setSelectedTab}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          priorityFilter={priorityFilter}
          setPriorityFilter={setPriorityFilter}
          staffFilter={staffFilter}
          setStaffFilter={setStaffFilter}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          departmentFilter={departmentFilter}
          setDepartmentFilter={setDepartmentFilter}
          availableDepartments={availableDepartments}
          selectedDeptId={selectedDeptId}
          isLoading={isLoading}
          onDepartmentChange={(deptId) => {
            setSelectedDeptId(deptId);
            loadData(deptId);
          }}
          resetFilters={resetFilters}
          metrics={metrics}
          onInspect={handleInspectCase}
          onAssign={handleOpenAssignModal}
          onIntervene={handleOpenEscalateModal}
          onDirectIntervene={handleDirectIntervention}
          onAcceptRequest={handleOpenAcceptReworkModal}
          onRejectRequest={handleOpenDeclineModal}
          onReviewResolution={handleOpenResolutionModal}
          onProposeKb={handleOpenProposeKbModal}
        />
      )}

      {activeView === "knowledge" && <KnowledgeView />}
      {activeView === "notifications" && (
        <NotificationsPageView userRole="DEPARTMENT_HEAD" />
      )}

      {/* Modals & Dialogs */}
      {assignModalGrievance && (
        <SmartStaffAssignmentModal
          grievance={assignModalGrievance}
          currentDepartmentName={currentDepartmentName}
          staffList={staffList}
          onClose={() => setAssignModalGrievance(null)}
          onAssignmentSuccess={(staffId, staffName) => {
            const assignedStaffMember = staffList.find((s) => s.id === staffId);
            const isAssignedToHead = Boolean(
              assignedStaffMember?.designation === "Department Head" ||
                (currentHodName &&
                  (staffName
                    .toLowerCase()
                    .includes(currentHodName.toLowerCase()) ||
                    currentHodName
                      .toLowerCase()
                      .includes(staffName.toLowerCase()))),
            );
            handleAssignmentSuccess(assignModalGrievance, staffId, staffName);
            setSelectedCaseFile((prev) =>
              prev && prev.id === assignModalGrievance.id
                ? {
                    ...prev,
                    assignedStaffId: staffId,
                    assignedStaffName: staffName,
                    isAssignedToHead,
                    status: "ASSIGNED",
                    hodIntervention: isAssignedToHead
                      ? prev.hodIntervention
                      : undefined,
                  }
                : prev,
            );
            setAssignModalGrievance(null);
          }}
        />
      )}

      {escalationModalGrievance && (
        <DepartmentHeadEscalationModal
          grievance={escalationModalGrievance}
          bottleneck={escalationBottleneck}
          bottleneckExplanation={escalationBottleneckExplanation}
          interventionType={escalationInterventionType}
          targetDept={escalationTargetDept}
          targetStaffId={escalationTargetStaffId}
          note={escalationNote}
          availableDepartments={availableDepartments}
          staffList={staffList}
          currentDepartmentName={currentDepartmentName}
          onClose={() => setEscalationModalGrievance(null)}
          onSubmit={handleEscalationFormSubmit}
          onBottleneckChange={setEscalationBottleneck}
          onBottleneckExplanationChange={setEscalationBottleneckExplanation}
          onInterventionTypeChange={setEscalationInterventionType}
          onTargetDeptChange={setEscalationTargetDept}
          onTargetStaffIdChange={setEscalationTargetStaffId}
          onNoteChange={setEscalationNote}
          extensionHours={escalationExtensionHours}
          onExtensionHoursChange={setEscalationExtensionHours}
          onNavigateToSmartAssignment={(item) => {
            setEscalationModalGrievance(null);
            handleOpenAssignModal(item);
          }}
        />
      )}

      {resolutionModalGrievance &&
        (hasHeadResolutionAuthority(resolutionModalGrievance) ||
        resolutionModalGrievance.hodIntervention?.isResolutionAuthority ||
        resolutionModalGrievance.isAssignedToHead ||
        !resolutionModalGrievance.submittedResolution ||
        resolutionModalGrievance.status !== "UNDER_REVIEW" ? (
          <ResolutionForm
            isOpen={!!resolutionModalGrievance}
            onClose={() => setResolutionModalGrievance(null)}
            grievance={
              {
                id: resolutionModalGrievance.id,
                grievanceNumber: resolutionModalGrievance.ticketCode,
                category: resolutionModalGrievance.category,
                title: resolutionModalGrievance.title,
                status: resolutionModalGrievance.status,
                priority: resolutionModalGrievance.priority,
                reopenCount: resolutionModalGrievance.reopenCount,
                isPrimaryOwner:
                  resolutionModalGrievance.isPrimaryDepartment ?? true,
                myInvolvementType: resolutionModalGrievance.myInvolvementType,
                canSubmitFinalResolution:
                  resolutionModalGrievance.canSubmitFinalResolution ?? false,
                hasPendingSupportingDepartments:
                  resolutionModalGrievance.hasPendingSupportingDepartments ??
                  Boolean(
                    resolutionModalGrievance.departmentsInvolved &&
                      resolutionModalGrievance.departmentsInvolved.some(
                        (d) =>
                          d.involvementType === "SUPPORTING" &&
                          d.status !== "COMPLETED" &&
                          d.status !== "RESOLVED",
                      ),
                  ),
                pendingSupportingDepartmentNames:
                  resolutionModalGrievance.pendingSupportingDepartmentNames ||
                  (resolutionModalGrievance.departmentsInvolved || [])
                    .filter(
                      (d) =>
                        d.involvementType === "SUPPORTING" &&
                        d.status !== "COMPLETED" &&
                        d.status !== "RESOLVED",
                    )
                    .map((d) => d.departmentName || "Supporting Department"),
              } as StaffGrievanceItem
            }
            onResolutionSuccess={() => {
              setResolutionModalGrievance(null);
              loadData(undefined, true);
            }}
            onSubmit={async (_id, data) => {
              await executeResolutionSubmit({
                grievance: resolutionModalGrievance,
                decision: "APPROVE",
                feedback: data.problemSummary,
                findings: data.findings,
                actionTaken: data.actionTaken,
                outcome: data.outcome,
                evidence: data.evidence || undefined,
                attachments: data.attachments?.map((att) => ({
                  fileName: att.name,
                  filePath: att.path,
                  fileType: att.type,
                  fileSize:
                    typeof att.fileSize === "number"
                      ? Math.round(att.fileSize)
                      : typeof att.size === "string"
                        ? Math.round(Number.parseFloat(att.size) * 1024)
                        : undefined,
                })),
              });
              setResolutionModalGrievance(null);
            }}
          />
        ) : (
          <DepartmentHeadResolutionModal
            grievance={resolutionModalGrievance}
            decision={resolutionDecision}
            feedback={resolutionFeedback}
            onClose={() => setResolutionModalGrievance(null)}
            onSubmit={handleResolutionFormSubmit}
            onDecisionChange={setResolutionDecision}
            onFeedbackChange={setResolutionFeedback}
          />
        ))}

      {selectedCaseFile && (
        <CaseFileInspectionModal
          grievance={selectedCaseFile}
          staffList={staffList}
          currentHodName={currentHodName}
          hodName={hodName}
          currentHodEmail={currentHodEmail}
          hodEmail={hodEmail}
          initialTab={caseDrawerTab}
          onClose={() => setSelectedCaseFile(null)}
          onOpenDocumentPreview={setPreviewDocument}
          onDownloadDocument={handleDownloadDocument}
          onAssignClick={(item) => {
            setSelectedCaseFile(null);
            handleOpenAssignModal(item);
          }}
          onDirectInterveneClick={handleDirectIntervention}
          onDeclineRequestClick={handleOpenDeclineModal}
          onEscalateClick={(item) => {
            setSelectedCaseFile(null);
            handleOpenEscalateModal(item);
          }}
          onReviewResolutionClick={(item) => {
            setSelectedCaseFile(null);
            handleOpenResolutionModal(item);
          }}
          onProposeKbClick={(item) => {
            handleOpenProposeKbModal(item);
          }}
          onAddInternalNote={handleAddInternalNote}
          onAddCollaborationNote={handleAddCollaborationNote}
        />
      )}

      {proposeKbGrievance && (
        <ProposeKnowledgeModal
          isOpen={Boolean(proposeKbGrievance)}
          onClose={() => setProposeKbGrievance(null)}
          onSuccess={() => {
            const proposedId = proposeKbGrievance.id;
            setGrievances((prev) =>
              prev.map((g) =>
                g.id === proposedId ? { ...g, hasProposedKb: true } : g,
              ),
            );
            if (selectedCaseFile && selectedCaseFile.id === proposedId) {
              setSelectedCaseFile((prev) =>
                prev ? { ...prev, hasProposedKb: true } : null,
              );
            }
            loadData(selectedDeptId);
          }}
          grievance={proposeKbGrievance}
        />
      )}

      <AcceptReworkModal
        isOpen={Boolean(acceptReworkModalGrievance)}
        onClose={() => setAcceptReworkModalGrievance(null)}
        grievance={acceptReworkModalGrievance}
        onAssignStaff={(item) => {
          setAcceptReworkModalGrievance(null);
          handleOpenAssignModal(item);
        }}
        onDirectIntervene={(item) => {
          setAcceptReworkModalGrievance(null);
          handleDirectIntervention(item);
        }}
      />

      <DeclineRequestModal
        isOpen={Boolean(declineModalGrievance)}
        onClose={() => setDeclineModalGrievance(null)}
        grievance={declineModalGrievance}
        onConfirmDecline={handleExecuteDeclineRequest}
      />

      <DocumentViewerModal
        document={previewDocument}
        onClose={() => setPreviewDocument(null)}
        onDownload={handleDownloadDocument}
      />
    </div>
  );
}

export function DepartmentHeadOverview(props: DepartmentHeadOverviewProps) {
  return (
    <DepartmentHeadProvider
      initialData={props.initialData}
      initialDepartmentName={props.departmentName}
      initialHodName={props.hodName}
      initialHodEmail={props.hodEmail}
      initialEmployeeCode={props.employeeCode}
    >
      <DepartmentHeadOverviewInner {...props} />
    </DepartmentHeadProvider>
  );
}
