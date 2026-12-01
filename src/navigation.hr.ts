import type { HRProject, SalaryRecord, StaffMember } from "./lib/hr";
import type { AttendanceParamList } from "./navigation";

export type HRStackParamList = AttendanceParamList & {
  HRHome: undefined;
  HRStaffForm: { staff?: StaffMember; salaryRecords?: SalaryRecord[] } | undefined;
  HRProjectForm: { project?: HRProject } | undefined;
};
