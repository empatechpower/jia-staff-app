import { useCallback, useState } from "react";
import { api } from "./api";
import { fmtTime, toDateKey } from "./format";
import { loadProjects } from "./projects";

export type ProjectRow = { id: string; name: string; startTime: string; endTime: string };
export type ActiveDay = { timesheetEntryId: string; clockedIn: string };

// The clock-in / clock-out state for one staff member's day. Shared by the staff
// Home screen and the AttendanceCard that every other role's home shows, so the
// two never drift apart on what "clocked in today" means.
export function useAttendance(staffId: string) {
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<ActiveDay | null>(null);
  const [projectRows, setProjectRows] = useState<ProjectRow[]>([]);
  const [activeProjectEntryId, setActiveProjectEntryId] = useState("");
  // "Forgot to clock in": the day was ended with only a clock-out so HR can fill in the start.
  const [dayEndedWithoutClockInAt, setDayEndedWithoutClockInAt] = useState<string | null>(null);
  const [endingWithoutClockIn, setEndingWithoutClockIn] = useState(false);

  const load = useCallback(async () => {
    if (!staffId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const todayKey = toDateKey(Date.now());
      const tRes: any = await api.hr.getTodayTimesheet(staffId);
      const entries: any[] = tRes?.response?.results ?? [];
      const open = entries.find((e) => e.clock_in_time && !e.clock_out_time && toDateKey(e.clock_in_time) === todayKey);
      if (!open) {
        setActive(null);
        setProjectRows([]);
        setActiveProjectEntryId("");
        return;
      }
      setActive({ timesheetEntryId: open._id, clockedIn: fmtTime(open.clock_in_time) });

      const [pRes, projects] = await Promise.all([api.hr.getProjectAttendance(open._id), loadProjects().catch(() => [])]);
      const names = new Map(projects.map((p) => [p.id, p.name]));
      const rows: any[] = (pRes as any)?.response?.results ?? [];
      const sorted = [...rows]
        .filter((r) => r.start_time)
        .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
      setActiveProjectEntryId(sorted.find((r) => !r.end_time)?._id ?? "");
      setProjectRows(
        sorted.map((r) => {
          const pid = typeof r.hr_project === "string" ? r.hr_project : r.hr_project?._id ?? "";
          return {
            id: r._id,
            name: names.get(pid) ?? pid,
            startTime: fmtTime(r.start_time),
            endTime: r.end_time ? fmtTime(r.end_time) : "",
          };
        }),
      );
    } catch {
      // keep what's on screen
    } finally {
      setLoading(false);
    }
  }, [staffId]);

  const endDay = useCallback(async () => {
    if (!active) return;
    await api.hr.clockOut({ timesheet_entry_id: active.timesheetEntryId, clock_out_time: new Date().toISOString() });
    await load();
  }, [active, load]);

  // Resolves true on success, false on failure, so the caller decides how to show the error.
  const endDayWithoutClockIn = useCallback(async (): Promise<boolean> => {
    if (!staffId || endingWithoutClockIn) return false;
    setEndingWithoutClockIn(true);
    const now = new Date();
    try {
      await api.hr.clockOutWithoutClockIn({ staff_id: staffId, clock_out_time: now.toISOString() });
      setDayEndedWithoutClockInAt(fmtTime(now.toISOString()));
      return true;
    } catch {
      return false;
    } finally {
      setEndingWithoutClockIn(false);
    }
  }, [staffId, endingWithoutClockIn]);

  return {
    loading,
    active,
    projectRows,
    activeProjectEntryId,
    load,
    endDay,
    dayEndedWithoutClockInAt,
    endingWithoutClockIn,
    endDayWithoutClockIn,
  };
}
