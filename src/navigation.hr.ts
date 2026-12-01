import type { HRProject, SalaryRecord, StaffMember } from "./lib/hr";

export type HRStackParamList = {
  HRHome: undefined;
  HRStaffForm: { staff?: StaffMember; salaryRecords?: SalaryRecord[] } | undefined;
  HRProjectForm: { project?: HRProject } | undefined;
};
