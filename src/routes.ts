import type { Permission } from "./types";

export const ROUTES = [
  "dashboard",
  "calendar",
  "employees",
  "leave",
  "roster",
  "attendance",
  "weeklyoffs",
  "records",
  "reports",
  "settings",
  "audit",
] as const;

export type RouteId = (typeof ROUTES)[number];

export const ROUTE_PERMISSION: Record<RouteId, Permission | null> = {
  dashboard: null,
  calendar: null,
  employees: "employees.view",
  leave: "leave.view",
  roster: "roster.manage",
  attendance: "attendance.manage",
  weeklyoffs: "roster.manage",
  records: "records.view",
  reports: "reports.view",
  settings: "settings.manage",
  audit: "audit.view",
};

export function isRouteId(value: string): value is RouteId {
  return (ROUTES as readonly string[]).includes(value);
}
