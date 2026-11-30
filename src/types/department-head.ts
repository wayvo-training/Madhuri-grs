export interface EscalationAuditRecord {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  bottleneck?: string;
  details: string;
  stage?: string;
}

export interface InternalNoteItem {
  id: string;
  author: string;
  role: string;
  timestamp: string;
  note: string;
  parentId?: string;
  replyToAuthor?: string;
  createdAt?: string;
}

export interface FindingAttachment {
  id: string;
  name: string;
  size?: string;
  type?: string;
  path: string;
  downloadUrl?: string;
}

export interface SupportingDepartmentFinding {
  id: string;
  departmentName: string;
  submittedBy: string;
  findings: string;
  actionTaken?: string;
  notes?: string;
  createdAt: string;
  timestamp: string;
  attachments?: FindingAttachment[];
}

export interface GrievanceItem {
  id: string;
  ticketCode: string;
  title: string;
  category: string;
  subcategory: string;
  categoryId?: string | null;
  subcategoryId?: string | null;
  submitterName: string;
  submitterRole: string;
  submitterEmail: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  status:
    | "SUBMITTED"
    | "AWAITING_ROUTING"
    | "AWAITING_ASSIGNMENT"
    | "ASSIGNED"
    | "IN_PROGRESS"
    | "AWAITING_INFORMATION"
    | "RESOLVED"
    | "REWORK"
    | "RESOLUTION_PENDING_APPROVAL"
    | "REOPENED"
    | "CLOSED"
    // Legacy aliases & departmental stage statuses
    | "ROUTED"
    | "WAITING_ON_USER"
    | "UNDER_REVIEW"
    | "ESCALATED"
    | "BLOCKED"
    | "PENDING_ASSIGNMENT"
    | "COMPLETED";
  overallStatus?: string;
  slaStatus: "ON_TRACK" | "AT_RISK" | "BREACHED" | "PAUSED";
  slaDeadline: string;
  slaTimeLeft: string;
  slaConsumptionPercent?: number;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  assignedStaffStatus?: "ACTIVE" | "INACTIVE" | "SUSPENDED" | string | null;
  assignedStaffRole?: string | null;
  isAssignedStaffInactive?: boolean;
  isAssignedToHead?: boolean;
  primaryStaff?: { id: string; name: string; email: string } | null;
  supportingStaff?: Array<{
    id: string;
    name: string;
    email: string;
    assignedAt: string;
  }>;
  supportingStaffFindings?: Array<{
    id: string;
    staffId: string;
    staffName: string;
    departmentId?: string;
    departmentName?: string;
    findings: string;
    submittedAt: string;
  }>;
  createdAt: string;
  isReopened?: boolean;
  reopenCount?: number;
  rejectionCount?: number;
  maxReopenAttempts?: number;
  maxRejections?: number;
  reopenReason?: string;
  hasProposedKb?: boolean;
  isCrossDepartment?: boolean;
  collaboratingDepartments?: string[];
  isPrimaryDepartment?: boolean;
  canSubmitFinalResolution?: boolean;
  hasPendingSupportingDepartments?: boolean;
  pendingSupportingDepartmentNames?: string[];
  myInvolvementType?: "PRIMARY" | "SUPPORTING" | "EQUAL";
  myDepartmentStatus?: string;
  isBlocked?: boolean;
  escalationReason?: string;
  escalationLevel?: number;
  latestExtension?: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    requestedMinutes: number;
    grantedMinutes?: number | null;
    reason: string;
    createdAt: string;
    requestedByName?: string;
  } | null;
  hasPendingExtension?: boolean;
  // 11-Step SLA Escalation & Resolution Lifecycle
  escalationStage?:
    | "SLA_THRESHOLD_REACHED"
    | "GRIEVANCE_ESCALATED"
    | "HOD_NOTIFIED"
    | "UNDER_REVIEW"
    | "BOTTLENECK_IDENTIFIED"
    | "INTERVENTION_TAKEN"
    | "AUDIT_LOGGED"
    | "STAFF_NOTIFIED"
    | "IN_PROGRESS"
    | "RESOLUTION_SUBMITTED"
    | "ESCALATION_CLEARED";
  identifiedBottleneck?: string;
  hodIntervention?: {
    actionType:
      | EscalationInterventionType
      | "EXPEDITE"
      | "OVERRIDE"
      | "SLA_EXTENSION";
    actionLabel: string;
    note: string;
    intervenedAt: string;
    intervenedBy: string;
    targetStaffName?: string;
    departmentId?: string;
    targetDepartment?: string;
    newDeadline?: string;
    isResolutionAuthority?: boolean;
    resolutionAuthorityUserId?: string;
    resolutionAuthorityName?: string;
    rootBottleneck?: string;
    bottleneckExplanation?: string;
    directiveJustification?: string;
  } | null;
  submittedResolution?: {
    id?: string;
    submittedByUserId?: string;
    submittedByRole?: string | null;
    staffName: string;
    problemSummary?: string;
    actionTaken?: string;
    findings?: string;
    outcome?: string;
    note: string;
    submittedAt: string;
    attachments?: {
      id?: string;
      name: string;
      size?: string;
      type?: string;
      path?: string;
      downloadUrl?: string;
      uploadedAt?: string;
    }[];
  } | null;
  auditTrail?: EscalationAuditRecord[];
  description?: string;
  attachments?: {
    id?: string;
    name: string;
    size: string;
    type: string;
    path?: string;
    downloadUrl?: string;
    uploadedAt?: string;
  }[];
  internalNotes?: InternalNoteItem[];
  collaborationNotes?: InternalNoteItem[];
  supportingFindings?: SupportingDepartmentFinding[];
  blockedReason?: string;
  prerequisiteDepartments?: string[];
  slaPercentAllocation?: number | null;
  allocatedDurationMinutes?: number | null;
  departmentsInvolved?: {
    id: string;
    departmentId?: string;
    departmentName: string;
    involvementType: string;
    status: string;
    assignedStaff?: string | null;
    primaryStaff?: { id: string; name: string } | null;
    supportingStaff?: Array<{ id: string; name: string }>;
    slaPercentAllocation?: number | null;
    allocatedDurationMinutes?: number | null;
    executionOrder?: number;
    activatedAt?: string | null;
    dueAt?: string | null;
    completedAt?: string | null;
    slaState?: string;
    slaStateLabel?: string;
    consumptionPercent?: number;
    timeRemaining?: string;
  }[];
  feedback?: {
    rating: number;
    comments?: string | null;
    submittedAt: string;
  } | null;
}

export interface StaffMember {
  id: string;
  employeeCode: string;
  name: string;
  designation: string;
  email: string;
  activeTickets: number;
  maxCapacity: number;
  status: "ACTIVE" | "ON_LEAVE" | "BUSY";
}

export type EscalationBottleneck =
  | "STAFF_CAPACITY"
  | "CROSS_DEPT"
  | "MISSING_DOCS"
  | "COMPLEX_INVESTIGATION"
  | "OTHER_CONSTRAINT"
  | "ADMIN_DELAY";

export type EscalationInterventionType =
  | "MONITOR"
  | "REQUEST_STATUS_UPDATE"
  | "CROSS_DEPT"
  | "REASSIGN"
  | "NOTIFY_STAFF"
  | "ASSUME_RESOLUTION_AUTHORITY"
  | "REQUEST_ADDITIONAL_INFO"
  | "EXTEND_SLA"
  | "DIRECT_OVERSIGHT"
  | "CO_ASSIGN";

export type DepartmentHeadTab =
  | "ALL"
  | "EXCEPTIONS"
  | "IN_PROGRESS"
  | "SLA_RISK"
  | "SLA_CRITICAL"
  | "REOPENED"
  | "ESCALATED"
  | "CLOSED"
  | "UNASSIGNED"
  | "BLOCKED"
  | "HIGH_CRITICAL"
  | "AT_RISK"
  | "CROSS_DEPT"
  | "RESOLUTION_REVIEW";

export type DepartmentHeadView =
  | "overview"
  | "queue"
  | "staff"
  | "sla"
  | "activity"
  | "knowledge"
  | "notifications";

export type CaseDrawerTab =
  | "progress"
  | "statement"
  | "notes"
  | "activity"
  | "collaboration"
  | "findings";

export interface DepartmentHeadInitialData {
  grievances: GrievanceItem[];
  staffList: StaffMember[];
  governanceAuditFeed: EscalationAuditRecord[];
  availableDepartments: { id: string; name: string }[];
  selectedDeptId: string;
  metrics?: DepartmentMetricsSummary;
  totalCount?: number;
  page?: number;
  limit?: number;
}

export interface DepartmentHeadOverviewProps {
  initialData?: DepartmentHeadInitialData;
  departmentName?: string;
  hodName?: string;
  hodEmail?: string;
  employeeCode?: string;
  isAdminPreview?: boolean;
  initialView?: DepartmentHeadView;
  initialStatusFilter?: string;
  initialPriorityFilter?: string;
  initialStaffFilter?: string;
  initialTab?: DepartmentHeadTab;
}

export interface DocumentPreviewData {
  id?: string;
  name: string;
  size: string;
  type: string;
  path?: string;
  downloadUrl?: string;
  uploadedAt?: string;
  grievanceNumber?: string;
  category?: string;
  title?: string;
  submitterName?: string;
  submitterRole?: string;
}

export interface CaseProgressData {
  grievance?: Partial<GrievanceItem>;
  isBlocked?: boolean;
  blockedReason?: string;
  prerequisiteDepartments?: string[];
  currentStage?: {
    key: string;
    label: string;
    stageNumber?: number;
    progressSteps: {
      key: string;
      label: string;
      isComplete: boolean;
      isCurrent?: boolean;
      isBlocked?: boolean;
    }[];
  };
  assignment?: {
    isAssigned: boolean;
    staffId: string | null;
    staffName: string;
    designation: string;
    email: string | null;
    assignedAt: string | null;
    assignedAtRelative: string | null;
    status: string;
    isResolutionAuthority?: boolean;
    resolutionAuthorityName?: string;
  };
  sla?: {
    consumptionPercent: number;
    timeRemaining: string;
    dueAt: string;
    state: string;
    stateLabel: string;
    slaPercentAllocation?: number | null;
    allocatedDurationMinutes?: number | null;
    targetDepartmentName?: string | null;
  };
  latestActivity?: string;
  latestExtension?: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    requestedMinutes: number;
    grantedMinutes?: number | null;
    reason: string;
    createdAt: string;
    requestedByName?: string;
  } | null;
  timeline?: {
    id: string;
    timestamp: string;
    relativeTime: string;
    title: string;
    description: string;
    actor: string;
  }[];
  departmentsInvolved?: {
    id: string;
    departmentId?: string;
    departmentName: string;
    involvementType: string;
    status: string;
    assignedStaff?: string | null;
    primaryStaff?: { id: string; name: string } | null;
    supportingStaff?: Array<{ id: string; name: string }>;
    slaPercentAllocation?: number | null;
    allocatedDurationMinutes?: number | null;
    executionOrder?: number;
    activatedAt?: string | null;
    dueAt?: string | null;
    completedAt?: string | null;
    slaState?: string;
    slaStateLabel?: string;
    consumptionPercent?: number;
    timeRemaining?: string;
  }[];
  hodIntervention?: GrievanceItem["hodIntervention"];
  internalNotes?: InternalNoteItem[];
  collaborationNotes?: InternalNoteItem[];
  supportingFindings?: SupportingDepartmentFinding[];
}

export interface DepartmentMetricsSummary {
  totalGrievances?: number;
  activeGrievances?: number;
  completedGrievances?: number;
  unassignedCount: number;
  blockedCount?: number;
  inProgressCount: number;
  slaAtRiskCount: number;
  escalatedCount: number;
  atRiskCount: number;
  reopenedCount: number;
  crossDeptCount: number;
  resolutionReviewCount: number;
  closedCount: number;
  resolvedCount?: number;
  highCriticalCount: number;
  totalStaffCapacity: number;
  totalActiveTickets: number;
  activeStaffCount: number;
  onLeaveStaffCount: number;
  exceptionsCount?: number;
  slaCriticalCount?: number;
  statusBreakdown?: {
    unassigned: number;
    assigned: number;
    inProgress: number;
    pendingApproval: number;
    awaitingInfo: number;
    escalated: number;
    blocked: number;
    reopened: number;
    resolved: number;
    closed: number;
  };
  priorityBreakdown?: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  slaBreakdown?: {
    onTrack: number;
    atRisk: number;
    breached: number;
  };
}
