import { z } from "zod";
import { ALL_PERMISSIONS } from "./cooperative-staff.permissions.js";

const STAFF_ROLES = [
  "cooperative_admin",
  "farmer_registration_officer",
  "produce_inventory_officer",
  "sales_marketplace_officer",
  "finance_officer",
  "delivery_officer",
] as const;

export const inviteStaffSchema = z
  .object({
    full_name: z
      .string()
      .min(1, "Full name is required.")
      .max(200, "Full name must be at most 200 characters."),
    email: z
      .string()
      .email("Invalid email address.")
      .max(254)
      .optional()
      .nullable(),
    phone_number: z
      .string()
      .min(7, "Phone number is too short.")
      .max(32)
      .optional()
      .nullable(),
    staff_role: z.enum(STAFF_ROLES, {
      errorMap: () => ({ message: "Invalid staff role." }),
    }),
    message: z.string().max(1000).optional().nullable(),
  })
  .refine((d) => d.email || d.phone_number, {
    message: "At least one of email or phone_number is required.",
    path: ["email"],
  });

export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;

export const acceptInvitationSchema = z.object({
  token: z.string().min(1, "Invitation token is required."),
});

export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;

export const updateStaffSchema = z.object({
  staff_role: z
    .enum(STAFF_ROLES, { errorMap: () => ({ message: "Invalid staff role." }) })
    .optional(),
  custom_permissions: z
    .array(z.enum(ALL_PERMISSIONS, { errorMap: () => ({ message: "Invalid permission." }) }))
    .nullable()
    .optional(),
});

export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;

export const suspendStaffSchema = z.object({
  reason: z
    .string()
    .min(1, "Reason is required.")
    .max(500, "Reason must be at most 500 characters."),
});

export type SuspendStaffInput = z.infer<typeof suspendStaffSchema>;

export const deactivateStaffSchema = z.object({
  reason: z.string().max(500).optional().nullable(),
});

export type DeactivateStaffInput = z.infer<typeof deactivateStaffSchema>;

export const listStaffSchema = z.object({
  status: z
    .enum(["pending_invitation", "active", "suspended", "deactivated"])
    .optional(),
  search: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type ListStaffInput = z.infer<typeof listStaffSchema>;

export const listAuditLogsSchema = z.object({
  staff_id: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type ListAuditLogsInput = z.infer<typeof listAuditLogsSchema>;
