// Clock-in screens. Every staff role clocks in, so each role's stack includes these
// two routes and the AttendanceCard on its home screen navigates to them.
export type AttendanceParamList = {
  StartDay: undefined;
  RecordProject: { timesheetEntryId: string; staffId: string; activeProjectEntryId?: string };
};

export type RootStackParamList = AttendanceParamList & {
  Home: undefined;
  MyRecords: undefined;
  LeaveRequest: undefined;
  LeaveHistory: undefined;
  LeaveEdit: { requestId: string };
  PettyCash: undefined;
  PettyCashHistory: undefined;
  PettyCashEdit: { claimId: string };
};
