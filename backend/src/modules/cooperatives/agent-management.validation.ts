import { z } from "zod";

const uuid = z.string().uuid();
const optionalText = (max: number) => z.string().trim().max(max).optional();

export const InviteCoopAgentSchema = z.object({
  full_name: z.string().trim().max(200).optional(),
  phone_number: z.string().trim().max(32).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  message: optionalText(2000),
  responsibilities: optionalText(2000),
  expires_in_days: z.coerce.number().int().min(1).max(30).default(7),
}).superRefine((v, ctx) => {
  if (!v.phone_number && !v.email) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Phone number or email is required.", path: ["email"] });
  }
});

export const AgentApplicationSchema = z.object({
  message: optionalText(2000),
});

export const ReviewApplicationSchema = z.object({
  reason: optionalText(2000),
});

export const AssignFarmerSchema = z.object({
  agent_user_id: uuid,
  farmer_user_ids: z.array(uuid).min(1).max(100),
  responsibilities: z.array(z.string().trim().min(1).max(120)).optional(),
  permissions: z.array(z.string().trim().min(1).max(80)).min(1),
  assignment_note: optionalText(2000),
  expires_at: z.coerce.date().optional(),
});

export const AssistedRegistrationSchema = z.object({
  full_name: z.string().trim().min(2).max(200),
  date_of_birth: z.string().trim().optional(),
  approx_age: z.coerce.number().int().min(0).max(120).optional(),
  gender: optionalText(20),
  phone_number: z.string().trim().max(32).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  phone_ownership: z.enum(["personal", "shared_family", "none"]).optional(),
  village: optionalText(150),
  community: optionalText(150),
  ward: optionalText(150),
  local_government_area: optionalText(150),
  state_or_region: optionalText(150),
  country: z.string().trim().max(100).default("Nigeria"),
  main_crops: z.array(z.string().trim().min(1).max(100)).optional(),
  livestock: z.array(z.string().trim().min(1).max(100)).optional(),
  farm_size: z.coerce.number().min(0).optional(),
  farm_size_unit: optionalText(50),
  farming_location: optionalText(300),
  produce_categories: z.array(z.string().trim().min(1).max(100)).optional(),
  farming_experience_years: z.coerce.number().int().min(0).max(100).optional(),
  preferred_language: optionalText(30),
  requires_assisted_support: z.boolean().default(true),
  registration_method: z.enum(["agent_assisted", "offline_sync", "in_person"]).default("agent_assisted"),
  accessibility_notes: optionalText(2000),
  consent_confirmed: z.boolean(),
  consent_statement: optionalText(2000),
}).superRefine((v, ctx) => {
  if (v.consent_confirmed !== true) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Farmer consent/confirmation is required before registration.", path: ["consent_confirmed"] });
  }
  if (!v.phone_number && !v.email && v.phone_ownership !== "none" && v.phone_ownership !== "shared_family") {
    // allow no phone/email; ownership can be inferred but better explicit
  }
});

export const ReviewAssistedRegistrationSchema = z.object({
  notes: optionalText(2000),
});
