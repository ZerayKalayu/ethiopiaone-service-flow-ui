// Model mirroring GET /api/v1/dashboard/summary
export interface DashboardCountByValue {
  label: string;
  count: number;
}

export interface ApplicationVolumePoint {
  date: string;
  count: number;
}

export interface DashboardSummaryResponse {
  totalApplications: number;
  receivedApplications: number;
  underReviewApplications: number;
  informationRequestedApplications: number;
  approvedApplications: number;
  rejectedApplications: number;
  completedApplications: number;
  openTasks: number;
  assignedTasks: number;
  completedTasks: number;
  applicationsByStatus: DashboardCountByValue[];
  applicationsByService: DashboardCountByValue[];
  tasksByRole: DashboardCountByValue[];
  applicationsByDay: ApplicationVolumePoint[];
  avgProcessingDays: number | null;
}