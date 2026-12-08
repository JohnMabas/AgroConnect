import { z } from "zod";

// ─── Consent sub-schema (reused in registration and standalone) ────────────────

export const consentSchema = z.object({
  consent_method: z.enum(["signature", "verbal", "thumbprint", "witnessed", "other"], {
    errorMap: () => ({
      message:
        "consent_method must be one of: signature, verbal, thumbprint, witnessed, other.",
    }),
  }),
  consent_date: z
    .string({ required_error: "consent_date is required." })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "consent_date must be a date in YYYY-MM-DD format.")
    .refine((d) => new Date(d) <= new Date(), {
      message: "consent_date cannot be in the future.",
    }),
  language_used: z.string().max(30).optional(),
  consent_terms_version: z.string().max(50).optional(),
  witness_name: z.string().max(200).optional(),
  witness_contact: z.string().max(100).optional(),
  evidence_notes: z.string().max(2000).optional(),
});

export type ConsentInput = z.infer<typeof consentSchema>;

// ─── Farmer registration ──────────────────────────────────────────────────────

export const registerCooperativeFarmerSchema = z.object({
  // Personal information
  full_name: z
    .string({ required_error: "full_name is required." })
    .min(2, "full_name must be at least 2 characters.")
    .max(200, "full_name must be at most 200 characters."),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
  date_of_birth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date_of_birth must be in YYYY-MM-DD format.")
    .optional(),
  approx_age: z
    .number()
    .int()
    .min(1)
    .max(120)
    .optional(),
  phone_number: z.string().max(30).optional(),
  email: z.string().email("Invalid email address.").optional(),
  preferred_language: z.string().max(30).default("en"),

  // Location
  country: z.string().max(100).optional(),
  state_or_region: z.string().max(150).optional(),
  local_government_area: z.string().max(150).optional(),
  village: z.string().max(150).optional(),
  ward: z.string().max(150).optional(),
  address: z.string().max(500).optional(),

  // Farm information
  farm_name: z.string().max(200).optional(),
  farm_location: z.string().max(500).optional(),
  farm_size: z.number().positive().optional(),
  farm_size_unit: z
    .enum(["hectares", "acres", "plots", "square_meters", "other"])
    .optional(),
  primary_produce: z.array(z.string().max(100)).max(20).optional(),
  farming_experience_years: z.number().int().min(0).max(100).optional(),
  farming_description: z.string().max(2000).optional(),
  main_activities: z.array(z.string().max(100)).max(20).optional(),

  // Cooperative staff notes
  internal_notes: z.string().max(2000).optional(),

  // Consent (optional at registration; can be recorded separately)
  consent: consentSchema.optional(),
});

export type RegisterCooperativeFarmerInput = z.infer<
  typeof registerCooperativeFarmerSchema
>;

// ─── Farmer update ────────────────────────────────────────────────────────────

export const updateCooperativeFarmerSchema = z.object({
  full_name: z.string().min(2).max(200).optional(),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
  date_of_birth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date_of_birth must be in YYYY-MM-DD format.")
    .optional(),
  approx_age: z.number().int().min(1).max(120).optional(),
  phone_number: z.string().max(30).optional(),
  email: z.string().email("Invalid email address.").optional(),
  preferred_language: z.string().max(30).optional(),
  country: z.string().max(100).optional(),
  state_or_region: z.string().max(150).optional(),
  local_government_area: z.string().max(150).optional(),
  village: z.string().max(150).optional(),
  ward: z.string().max(150).optional(),
  address: z.string().max(500).optional(),
  farm_name: z.string().max(200).optional(),
  farm_location: z.string().max(500).optional(),
  farm_size: z.number().positive().optional(),
  farm_size_unit: z
    .enum(["hectares", "acres", "plots", "square_meters", "other"])
    .optional(),
  primary_produce: z.array(z.string().max(100)).max(20).optional(),
  farming_experience_years: z.number().int().min(0).max(100).optional(),
  farming_description: z.string().max(2000).optional(),
  main_activities: z.array(z.string().max(100)).max(20).optional(),
  internal_notes: z.string().max(2000).optional(),
});

export type UpdateCooperativeFarmerInput = z.infer<
  typeof updateCooperativeFarmerSchema
>;

// ─── Membership status update ─────────────────────────────────────────────────

export const updateFarmerStatusSchema = z.object({
  status: z.enum(["active", "inactive", "suspended", "withdrawn"], {
    errorMap: () => ({
      message:
        "status must be one of: active, inactive, suspended, withdrawn.",
    }),
  }),
  reason: z.string().max(1000).optional(),
});

export type UpdateFarmerStatusInput = z.infer<typeof updateFarmerStatusSchema>;

// ─── Standalone consent recording ─────────────────────────────────────────────

export const recordConsentSchema = consentSchema;
export type RecordConsentInput = z.infer<typeof recordConsentSchema>;

// ─── Consent withdrawal ───────────────────────────────────────────────────────

export const withdrawConsentSchema = z.object({
  reason: z
    .string({ required_error: "A reason is required when withdrawing consent." })
    .min(10, "Withdrawal reason must be at least 10 characters.")
    .max(1000),
});

export type WithdrawConsentInput = z.infer<typeof withdrawConsentSchema>;

// ─── List query ───────────────────────────────────────────────────────────────

export const listCooperativeFarmersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  status: z
    .enum(["pending_consent", "active", "inactive", "suspended", "withdrawn"])
    .optional(),
  state_or_region: z.string().max(150).optional(),
  local_government_area: z.string().max(150).optional(),
});

export type ListCooperativeFarmersQuery = z.infer<
  typeof listCooperativeFarmersSchema
>;
