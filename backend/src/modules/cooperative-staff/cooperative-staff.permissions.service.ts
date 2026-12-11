import { getAuthenticatedStaff, getOwnedApprovedCoop } from "./cooperative-staff.service.js";
import { hasPermission, type Permission } from "./cooperative-staff.permissions.js";

function err(message: string, code: string, status = 403): Error {
  return Object.assign(new Error(message), { code, status });
}

export async function assertCoopPermission(userId: string, cooperativeId: string, permission: Permission) {
  // owner allowed
  try {
    await getOwnedApprovedCoop(cooperativeId, userId);
    return { owner: true as const };
  } catch {
    // not owner
  }
  const staff = await getAuthenticatedStaff(cooperativeId, userId);
  if (!staff || staff.status !== "active") throw err("You do not have access to this cooperative.", "FORBIDDEN", 403);
  if (!hasPermission(staff.staff_role, ((staff as any).custom_permissions as string[] | null) ?? null, permission)) {
    throw err("You do not have permission to perform this action.", "FORBIDDEN", 403);
  }
  return { owner: false as const, staff };
}
