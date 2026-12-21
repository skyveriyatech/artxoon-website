import type { AppRole } from "../db/pool.js";

/**
 * RBAC Permissions Matrix (Section 6.2 of Technical Specification).
 */
export type PermissionAction =
  | "view_records"
  | "view_cost_prices"
  | "edit_records"
  | "issue_docs"
  | "manage_settings"
  | "billing_export_delete";

export function canPerform(
  role: AppRole,
  action: PermissionAction,
  operatorCanIssue = false
): boolean {
  switch (action) {
    case "view_records":
      return true;
    case "view_cost_prices":
      return role !== "viewer";
    case "edit_records":
      return role === "owner" || role === "admin" || role === "staff" || role === "operator";
    case "issue_docs":
      if (role === "owner" || role === "admin" || role === "staff") return true;
      if (role === "operator") return operatorCanIssue;
      return false;
    case "manage_settings":
      return role === "owner" || role === "admin" || role === "operator";
    case "billing_export_delete":
      return role === "owner";
  }
}

/**
 * Strip cost_paise from artwork rows when caller is a Viewer (Section 3.1 & 6.2).
 */
export function sanitizeArtworkForRole<T extends { cost_paise?: unknown }>(
  artwork: T,
  role: AppRole
): T {
  if (!canPerform(role, "view_cost_prices")) {
    const copy = { ...artwork };
    delete copy.cost_paise;
    return copy;
  }
  return artwork;
}
