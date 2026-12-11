import type { CooperativeStaffRole } from "../../database/models/cooperative-staff.model.js";

// ─── Permission catalog ────────────────────────────────────────────────────────

export const ALL_PERMISSIONS = [
  // Staff management
  "staff.view",
  "staff.invite",
  "staff.update",
  "staff.deactivate",
  "staff.assign_roles",
  // Farmer management
  "farmers.view",
  "farmers.register",
  "farmers.update",
  "farmers.view_sensitive",
  "farmers.manage_consent",
  // Produce intake & inventory (Phase 5)
  "produce.intake.view",
  "produce.intake.create",
  "produce.intake.verify",
  "produce.intake.reject",
  "produce.intake.update",
  "produce.inventory.view",
  "produce.inventory.adjust",
  "produce.inventory.mark_damaged",
  "produce.inventory.view_history",
  "produce.quality.inspect",
  "produce.reports.view",
  // Marketplace listings (Phase 6)
  "marketplace.listings.view",
  "marketplace.listings.create",
  "marketplace.listings.update",
  "marketplace.listings.publish",
  "marketplace.listings.pause",
  "marketplace.listings.archive",
  "marketplace.inventory.allocate",
  "marketplace.farmer_contributions.view",
  "marketplace.pricing.view",
  "marketplace.pricing.update",
  "marketplace.consent.verify",
  // Sales / enquiries / orders (Phase 7)
  "marketplace.enquiries.view",
  "marketplace.enquiries.respond",
  "marketplace.offers.view",
  "marketplace.offers.manage",
  "marketplace.orders.view",
  "marketplace.orders.manage",
  // Finance (future phase)
  "finance.view",
  "finance.reports",
  "finance.adjustments",
  // Delivery (future phase)
  "delivery.view",
  "delivery.manage",
  // Reporting and audit
  "reports.view",
  "audit.view",
  // Cooperative settings
  "cooperative.settings.manage",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

// ─── Role → permissions map ────────────────────────────────────────────────────

export const ROLE_PERMISSIONS: Record<CooperativeStaffRole, Permission[]> = {
  cooperative_admin: [
    "staff.view",
    "staff.invite",
    "staff.update",
    "staff.deactivate",
    "staff.assign_roles",
    "farmers.view",
    "farmers.register",
    "farmers.update",
    "farmers.view_sensitive",
    "farmers.manage_consent",
    "produce.intake.view",
    "produce.intake.create",
    "produce.intake.verify",
    "produce.intake.reject",
    "produce.intake.update",
    "produce.inventory.view",
    "produce.inventory.adjust",
    "produce.inventory.mark_damaged",
    "produce.inventory.view_history",
    "produce.quality.inspect",
    "produce.reports.view",
    "marketplace.listings.view",
    "marketplace.listings.create",
    "marketplace.listings.update",
    "marketplace.listings.publish",
    "marketplace.listings.pause",
    "marketplace.listings.archive",
    "marketplace.inventory.allocate",
    "marketplace.farmer_contributions.view",
    "marketplace.pricing.view",
    "marketplace.pricing.update",
    "marketplace.consent.verify",
    "marketplace.enquiries.view",
    "marketplace.enquiries.respond",
    "marketplace.offers.view",
    "marketplace.offers.manage",
    "marketplace.orders.view",
    "marketplace.orders.manage",
    "finance.view",
    "finance.reports",
    "finance.adjustments",
    "delivery.view",
    "delivery.manage",
    "reports.view",
    "audit.view",
    "cooperative.settings.manage",
  ],
  farmer_registration_officer: [
    "farmers.view",
    "farmers.register",
    "farmers.update",
    "farmers.view_sensitive",
    "farmers.manage_consent",
    "reports.view",
  ],
  produce_inventory_officer: [
    "farmers.view",
    "produce.intake.view",
    "produce.intake.create",
    "produce.intake.update",
    "produce.inventory.view",
    "produce.inventory.adjust",
    "produce.inventory.mark_damaged",
    "produce.inventory.view_history",
    "produce.quality.inspect",
    "produce.reports.view",
  ],
  sales_marketplace_officer: [
    "farmers.view",
    "produce.intake.view",
    "produce.inventory.view",
    "produce.reports.view",
    "marketplace.listings.view",
    "marketplace.listings.create",
    "marketplace.listings.update",
    "marketplace.listings.publish",
    "marketplace.listings.pause",
    "marketplace.inventory.allocate",
    "marketplace.farmer_contributions.view",
    "marketplace.pricing.view",
    "marketplace.consent.verify",
    "marketplace.enquiries.view",
    "marketplace.enquiries.respond",
    "marketplace.offers.view",
    "marketplace.offers.manage",
    "marketplace.orders.view",
    "marketplace.orders.manage",
    "reports.view",
  ],
  finance_officer: [
    "farmers.view",
    "finance.view",
    "finance.reports",
    "marketplace.orders.view",
    "reports.view",
  ],
  delivery_officer: [
    "farmers.view",
    "produce.intake.view",
    "produce.inventory.view",
    "marketplace.listings.view",
    "marketplace.orders.view",
    "delivery.view",
    "delivery.manage",
    "reports.view",
  ],
};

// Permissions that protect administrator-level operations.
// A staff member cannot grant these to others unless they already have them,
// and they cannot grant them to themselves.
export const ADMIN_ONLY_PERMISSIONS: Permission[] = [
  "staff.invite",
  "staff.update",
  "staff.deactivate",
  "staff.assign_roles",
  "cooperative.settings.manage",
  "audit.view",
  "finance.adjustments",
  "produce.intake.verify",
  "produce.intake.reject",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Returns the full effective permission set for a staff member: role defaults
 * merged with any custom additions/removals stored on the staff record.
 * custom_permissions, when present, is treated as the complete override list.
 */
export function getEffectivePermissions(
  role: CooperativeStaffRole,
  customPermissions: string[] | null,
): Permission[] {
  if (customPermissions !== null && customPermissions !== undefined) {
    // Filter to only valid known permissions
    return customPermissions.filter((p): p is Permission =>
      (ALL_PERMISSIONS as readonly string[]).includes(p),
    );
  }
  return ROLE_PERMISSIONS[role] ?? [];
}

/** Returns true when the staff member has a specific permission. */
export function hasPermission(
  role: CooperativeStaffRole,
  customPermissions: string[] | null,
  permission: Permission,
): boolean {
  return getEffectivePermissions(role, customPermissions).includes(permission);
}

/** Returns true when the given string is a valid permission name. */
export function isValidPermission(p: string): p is Permission {
  return (ALL_PERMISSIONS as readonly string[]).includes(p);
}
