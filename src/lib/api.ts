import * as SecureStore from "expo-secure-store";
import { BASE } from "./config";

export const TOKEN_KEY = "jia_token";
export const USER_ID_KEY = "jia_user_id";

export class SessionExpiredError extends Error {
  constructor() {
    super("Session expired");
  }
}

async function authHeaders(isFormData: boolean): Promise<Record<string, string>> {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  const headers: Record<string, string> = {};
  // Omit Content-Type for FormData — fetch sets the multipart boundary itself,
  // same reasoning as the web client's `request()` (src/services/api.ts).
  if (!isFormData) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function parse(res: Response): Promise<any> {
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON response
  }
  if (data?.error_class === "Unauthorized" || data?.translation?.includes("Invalid or expired token")) {
    throw new SessionExpiredError();
  }
  if (!res.ok) {
    throw new Error(data?.message || data?.reason || `Request failed (${res.status})`);
  }
  return data;
}

async function post<T = any>(path: string, body?: unknown): Promise<T> {
  const isFormData = body instanceof FormData;
  const res = await fetch(`${BASE}/wf${path}`, {
    method: "POST",
    headers: await authHeaders(isFormData),
    body: isFormData ? (body as FormData) : body ? JSON.stringify(body) : undefined,
  });
  return parse(res);
}

// `path` includes its own query string, same as the web client.
async function get<T = any>(path: string): Promise<T> {
  const res = await fetch(`${BASE}/wf${path}`, { headers: await authHeaders(false) });
  return parse(res);
}

export const api = {
  auth: {
    login: (email: string, password: string) => post("/login", { email, password }),
    changePassword: (payload: { currentPassword: string; newPassword: string }) =>
      post<void>("/change-password", payload),
  },
  user: {
    me: () => get("/get_current_user"),
    employeeId: (userId: string) => get(`/get_employee_id?user_id=${userId}`),
    update: (payload: Record<string, unknown>) => post<any>("/update-profile", payload),
  },
  hr: {
    getAllProjects: () => get("/get_all_hr_projects"),
    getTodayTimesheet: (staffId: string) => get(`/get_staff_timesheet?staff_id=${staffId}`),
    getProjectAttendance: (timesheetEntryId: string) =>
      get(`/get_project_attendance?timesheet_entry_id=${timesheetEntryId}`),
    clockIn: (payload: {
      staff_id: string;
      location_type: string;
      latitude?: number;
      longitude?: number;
      clock_in_time: string;
      hr_project_id?: string;
    }) => post<{ response: { timesheet_entry_id: string } }>("/clock_in", payload),
    clockOut: (payload: { timesheet_entry_id: string; clock_out_time: string }) =>
      post("/clock_out", payload),
    /** Employee forgot to clock in: creates an entry with only a clock-out time for HR to complete. */
    clockOutWithoutClockIn: (payload: { staff_id: string; clock_out_time: string; latitude?: number; longitude?: number }) =>
      post<{ response: { timesheet_entry_id: string } }>("/clock_out_without_clock_in", payload),
    /** HR/admin corrects clock-in/out times; Bubble records a TimesheetAudit row. Empty string = unchanged. */
    updateTimesheetEntry: (payload: { entry_id: string; clock_in_time: string; clock_out_time: string; reason?: string }) =>
      post<void>("/update_timesheet_entry", payload),
    getTimesheetAudit: (entryId: string) =>
      get<{ response: { results: any[]; remaining: number } }>(`/get_timesheet_audit?entry_id=${entryId}`),
    recordProjectAttendance: (payload: {
      timesheet_entry_id: string;
      staff_id: string;
      hr_project_id: string;
      work_type: string;
      start_time: string;
    }) => post<{ response: { entry_id: string } }>("/record_project_attendance", payload),
    endProjectAttendance: (payload: { entry_id: string; end_time: string }) =>
      post("/end_project_attendance", payload),
    getStaffTimesheet: (staffId: string, month: number, year: number) => {
      const from = `${year}-${String(month).padStart(2, "0")}-01`;
      const next = new Date(year, month, 1);
      const to = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
      return get(`/get_staff_timesheet?staff_id=${staffId}&from_date=${from}&to_date=${to}`);
    },
    getLeaveEntitlements: (staffId: string) => get(`/get_leave_entitlements?staff_id=${staffId}`),
    getLeaveHistory: (staffId: string, cursor = 0, limit = 100) =>
      get(`/get_leave_history?staff_id=${staffId}&cursor=${cursor}&limit=${limit}`),
    getStaffLeaveRequests: (staffId: string, cursor = 0, limit = 100) =>
      get(`/get_staff_leave_requests?staff_id=${staffId}&cursor=${cursor}&limit=${limit}`),
    submitLeaveRequest: (payload: Record<string, any>) => post("/submit_leave_request", payload),
    getStaffPettyCashClaims: (staffId: string, cursor = 0, limit = 100) =>
      get(`/get_staff_petty_cash_claims?staff_id=${staffId}&cursor=${cursor}&limit=${limit}`),
    submitPettyCashClaim: (payload: Record<string, any>) => post("/submit_petty_cash_claim", payload),
    updatePettyCashClaim: (claimId: string, payload: Record<string, any>) =>
      post("/update_petty_cash_claim", { claim_id: claimId, ...payload }),
    /** Employee deletes their own claim; Bubble only allows it while status is pending. */
    deletePettyCashClaim: (claimId: string) => post<void>("/delete_petty_cash_claim", { claim_id: claimId }),
    getAllSuppliers: () => get("/get_all_suppliers"),

    // HR management (hr role) — same endpoints as the web app's src/services/api.ts `hr` namespace.
    listStaff: () => get<{ response: { results: any[] } }>("/get_all_staff"),
    createStaff: (staff: Record<string, any>) => post<{ response: { results: { _id: string } } }>("/create_staff", staff),
    updateStaff: (staff: Record<string, any>) => post<void>("/update_staff", staff),
    getSalaryHistory: (staffId: string) => get<{ response: { results: any[] } }>(`/get_salary_history?staff_id=${staffId}`),
    saveSalaryRecords: (staffId: string, records: Record<string, any>[]) =>
      post<void>("/save_salary_records", { staff_id: staffId, records }),
    createLeaveEntitlements: (staffId: string, entitlements: Record<string, number>) =>
      post<void>("/create_leave_entitlements", { staff_id: staffId, ...entitlements }),
    getAllLeaveEntitlements: () => get<{ response: { results: any[] } }>("/get_all_leave_entitlements"),
    updateLeaveEntitlements: (staffId: string, entitlements: Record<string, number>) =>
      post<void>("/update_leave_entitlements", { staff_id: staffId, ...entitlements }),
    getAllLeaveRequests: (status?: string, cursor = 0, limit = 100) =>
      get<{ response: { results: any[]; remaining: number } }>(`/get_all_leave_requests?cursor=${cursor}&limit=${limit}${status ? `&status=${status}` : ""}`),
    approveLeaveRequest: (requestId: string) => post<void>("/approve_leave_request", { request_id: requestId }),
    rejectLeaveRequest: (requestId: string, rejectionReason?: string) =>
      post<void>("/reject_leave_request", { request_id: requestId, rejection_reason: rejectionReason }),
    cancelLeaveRequest: (requestId: string) => post<void>("/cancel_leave_request", { request_id: requestId }),
    updateLeaveRequestDays: (requestId: string, days: number) =>
      post<void>("/update_leave_request_days", { request_id: requestId, days_requested: days }),
    /** POST /wf/update_leave_request — staff editing their own request, only while it's still pending */
    updateLeaveRequest: (requestId: string, payload: Record<string, any>) =>
      post<void>("/update_leave_request", { request_id: requestId, ...payload }),
    createProject: (payload: Record<string, any>) => post<{ response: { results: { _id: string } } }>("/create_hr_project", payload),
    updateProject: (projectId: string, payload: Record<string, any>) =>
      post<void>("/update_hr_project", { project_id: projectId, ...payload }),
    deleteProject: (projectId: string) => post<void>("/delete_hr_project", { project_id: projectId }),
    getTimesheet: (fromDate: string, toDate: string) =>
      get<{ response: { results: any[] } }>(`/get_timesheet?from_date=${fromDate}&to_date=${toDate}`),
    getAllPettyCashClaims: (status?: string, cursor = 0, limit = 100) =>
      get<{ response: { results: any[]; remaining: number } }>(`/get_all_petty_cash_claims?cursor=${cursor}&limit=${limit}${status ? `&status=${status}` : ""}`),
    approvePettyCashClaim: (claimId: string) => post<void>("/approve_petty_cash_claim", { claim_id: claimId }),
    rejectPettyCashClaim: (claimId: string, reason?: string) =>
      post<void>("/reject_petty_cash_claim", { claim_id: claimId, rejection_reason: reason }),
    /** Accounts: record that an approved claim has been paid out (paidAt is YYYY-MM-DD). */
    markPettyCashClaimPaid: (claimId: string, paidAt: string) =>
      post<void>("/mark_petty_cash_claim_paid", { claim_id: claimId, payment_status: "paid", paid_at: paidAt }),
    getOfficeLocation: () => get<{ response: { address?: string; lat?: number; lng?: number; radius_meters?: number } }>("/get_office_location"),
    updateOfficeLocation: (payload: { address: string; lat: number; lng: number; radius_meters: number }) =>
      post<void>("/update_office_location", payload),
  },
  // Back-office order/user/chat views (admin/salesperson/vendor dashboards) —
  // same endpoints as the web app's src/services/api.ts `admin` namespace.
  admin: {
    listOrders: () => get<{ response: { results: any[] } }>("/get_all_projects"),
    listAssignedOrders: () => get<{ response: { results: any[] } }>("/get_assigned_orders"),
    listFabricationOrders: () => get<{ response: { results: any[] } }>("/get_paid_projects"),
    updateOrderStatus: (orderId: string, status: string, extraData?: Record<string, string>) =>
      post<void>("/update-order-status", { order_id: orderId, status, ...extraData }),
    listUsers: (cursor = 0, limit = 100) =>
      get<{ response: { results: any[]; remaining: number } }>(`/get_all_users?cursor=${cursor}&limit=${limit}`),
    assignUserRole: (userId: string, role: string) =>
      post<void>("/assign-user-role", { user_id: userId, role }),
    assignOrder: (orderId: string, salespersonId: string) =>
      post<void>("/assign-order", { order_id: orderId, salesperson_id: salespersonId }),
    unassignOrder: (orderId: string, salespersonId: string) =>
      post<void>("/unassign-order", { order_id: orderId, salesperson_id: salespersonId }),
    getOrderSalespersons: (orderId: string) =>
      get<{ response: { results: any[] } }>(`/get_order_salespersons?order_id=${orderId}`),
    resendInvoice: (orderId: string, email: string) =>
      post<void>("/resend-invoice", { order_id: orderId, email }),
    updateOrderImages: (orderId: string, images: string[]) =>
      post<void>("/update-order-images", { order_id: orderId, images: images.join(",") }),
    logActivity: (orderId: string, status: string, actorName: string, actorEmail: string, summary: string) =>
      post<void>("/log_order_activity", { order_id: orderId, status, actor_name: actorName, actor_email: actorEmail, summary }),
    getActivityLog: (orderId: string) =>
      get<{ response: { results: any[] } }>(`/get_order_activity?order_id=${orderId}`),
    listConversations: () =>
      get<{ response: { results: any[] } }>(`/message?sort_field=${encodeURIComponent("Created Date")}&descending=true`),
    sendMessage: (customerId: string, message: string, senderRole: string) =>
      post<void>("/send-message", { customer_id: customerId, message, sender_role: senderRole }),
  },
  payments: {
    submit: (payload: Record<string, any>) => post<{ response: { request_id: string } }>("/submit_payment_request", payload),
    update: (payload: Record<string, any>) => post<void>("/update_payment_request", payload),
    listMine: (staffId: string) => get<{ response: { results: any[] } }>(`/get_my_payment_requests?staff_id=${staffId}`),
    // Accounts role only, below:
    listAll: () => get<{ response: { results: any[] } }>("/get_all_payment_requests"),
    listRecords: (requestId: string) => get<{ response: { results: any[] } }>(`/get_payment_records?request_id=${requestId}`),
    recordPayment: (payload: { request_id: string; amount: number; payment_date: string; paid_from?: string; reference?: string; slip_url?: string }) =>
      post<void>("/record_payment", payload),
    setXeroEntered: (requestId: string, entered: boolean) =>
      post<void>("/set_payment_xero", { request_id: requestId, xero_entered: entered ? "yes" : "no" }),
    setEstPaymentDate: (requestId: string, estPaymentDate: string) =>
      post<void>("/set_est_payment_date", { request_id: requestId, est_payment_date: estPaymentDate }),
  },
  // Customer storefront — every endpoint here mirrors the web app's
  // src/services/api.ts exactly (same workflow names, same payload shapes),
  // since both apps share one Bubble backend.
  shop: {
    projects: {
      /** POST /wf/create_project (multipart — FormData) */
      create: (payload: FormData) => post<{ response: { project_id: string } }>("/create_project", payload),
      /** POST /wf/update_project (multipart — FormData, project_id appended) */
      update: (projectId: string, payload: FormData) => {
        payload.append("project_id", projectId);
        return post("/update_project", payload);
      },
      getUserProject: () => get<{ response: any }>("/get_user_project"),
      // Paid/completed projects — same Bubble row id as what getUserProject returned
      // pre-payment (the web app confirms this: api.cart.list(order._id) reuses the
      // order's own _id as the project id). getUserProject has no paid/status field
      // of its own and the web app never checks one, so this is the only reliable way
      // to tell whether the "current" project it returns has already been paid for.
      getPaidProjects: () => get<{ response: { results: any[] } }>("/get_paid_projects"),
      getKitchenDetails: (projectId: string) =>
        get<{ response?: { results?: any } }>(`/get-kitchen-details?project_id=${projectId}`),
      saveKitchenDetails: (payload: {
        project_id: string;
        appliances: string[];
        gas_type: string;
        fridge_brand?: string;
        fridge_model?: string;
      }) => post<void>("/save-kitchen-details", payload),
      // Builds a FormData, not JSON — same as the web app's api.projects.submitCheckout,
      // which coerces every field with String(value) (so booleans become "true"/"false").
      submitCheckout: (projectId: string, form: Record<string, unknown>) => {
        const fd = new FormData();
        fd.append("project_id", projectId);
        Object.entries(form).forEach(([key, value]) => fd.append(key, String(value)));
        return post<{ response?: { results?: { _id: string } } }>("/submit_checkout", fd);
      },
    },
    rooms: {
      create: (payload: { area: string; project: string }) =>
        post<{ room_id: string }>("/create_room", payload),
      listByProject: (project: string) => get<{ response: any }>(`/get_user_rooms_by_project?project=${project}`),
      rename: (roomId: string, name: string) => post<void>("/rename_room", { roomId, name }),
      delete: (roomId: string) => post<void>("/delete-room", { room_id: roomId }),
    },
    series: {
      getCategory: () => get<{ response: any }>("/get_carpentry_category"),
      getKitchenCategory: () => get<{ response: any }>("/get_kitchen_category"),
      getType: (category: string) => get<{ response: any }>(`/get_carpentry_type?category=${category}`),
      getKitchenType: (category: string) => get<{ response: any }>(`/get_kitchen_type?category=${category}`),
      // All wardrobe types across every category — used to resolve an order
      // line item's type for its sketch/render images (see useOrderItems).
      list: () => get<{ response: { results: any[] } }>("/get_all_carpentry_type"),
    },
    // Configurator data (ProductDetailsScreen) — same endpoints as the web app's
    // ProductDetailsPage.tsx, same response shapes.
    portfolio: {
      laminateColor: () => get<{ response: any }>("/get_carpentry_external_colors"),
    },
    products: {
      getHandleDesign: () => get<{ response: any }>("/get_handle_design"),
      getAluminiumFinishing: () => get<{ response: any }>("/get_aluminium_door_finishing"),
      // Single type lookup by id — distinct from series.getType/getKitchenType above,
      // which list all types for a category. Wardrobe only; kitchen looks its type up
      // client-side from a getKitchenType(seriesId) list instead (that endpoint 404s
      // for kitchen type ids), same workaround as the web app.
      getTypeById: (typeId: string) => get<{ response: any }>(`/get_type_by_id?id=${typeId}`),
      getKitchenProducts: (typeId: string) => get<{ response: any }>(`/get_kitchen_products?type=${typeId}`),
      getProducts: (typeId: string) => get<{ response: any }>(`/get_a_carpentry_prroduct?type=${typeId}`),
      // Every wardrobe product (all types) in one list — used to resolve an
      // order line item's pricing/config record (see useOrderItems).
      listAll: () => get<{ response: { results: any[] } }>("/get_all_carpentry_prroducts"),
    },
    cart: {
      add: (payload: {
        aluminium_frame_color: string;
        blum_runner_upgrade: string;
        cost: number;
        door_type: string;
        drawer_lock: string;
        external_color: string;
        handle_color: string;
        handle_design: string;
        internal_color: string;
        item: string;
        led_light: string;
        numlock: number | string;
        project_cart: string;
        remarks: string;
        room: string;
        side_panel: string;
        selected_aluminium_door_type: string;
        type: string;
        discount_rate: number;
      }) => post<{ response?: { cart_item_id: string } }>("/add_to_cart", payload),
      addKitchen: (payload: {
        blum_runner_upgrade: string;
        cost: number;
        external_color: string;
        internal_color: string;
        item: string;
        project_cart: string;
        remarks: string;
        room: string;
        kitchen_casement_door_opening: string;
      }) => post<{ response?: { cart_item_id: string } }>("/add_kitchen_item_to_cart", payload),
      list: (projectId: string) => get<{ response: { results: any[] } }>(`/get_cart_items?project=${projectId}`),
      remove: (cartItemId: string) => post<void>("/remove-from-cart", { cart_item_id: cartItemId }),
    },
    // HitPay hosted checkout — same /wf/make-payment workflow the web app uses.
    // The web app interpolates amount/email/redirectUrl unencoded into the query
    // string; here they're encodeURIComponent'd, which is strictly safer and
    // changes nothing for values that don't contain reserved characters.
    payment: {
      createPayment: (
        amount: number,
        email: string,
        reference: string,
        redirectUrl: string,
        paymentMethod?: "card" | "paynow",
      ) => {
        const methodParam = paymentMethod ? `&payment_method=${paymentMethod}` : "";
        return get<{ response: { result: any } }>(
          `/make-payment?amount=${amount}&email=${encodeURIComponent(email)}&reference=${encodeURIComponent(reference)}&redirect_url=${encodeURIComponent(redirectUrl)}${methodParam}`,
        );
      },
    },
  },
};

// Pages through a Bubble list endpoint until `remaining` runs out.
export async function fetchAllBubblePages<T>(
  fetchPage: (cursor: number) => Promise<any>,
): Promise<T[]> {
  const all: T[] = [];
  let cursor = 0;
  for (let page = 0; page < 100; page++) {
    const res = await fetchPage(cursor);
    const rows: T[] = res?.response?.results ?? [];
    all.push(...rows);
    const remaining = res?.response?.remaining ?? 0;
    if (remaining <= 0 || rows.length === 0) break;
    cursor += rows.length;
  }
  return all;
}
