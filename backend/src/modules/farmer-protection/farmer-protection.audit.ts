import { AgentActivityLog } from "../../database/models/index.js";

export async function writeAgentActivity(input: {
  agent_user_id?: string | null;
  farmer_user_id?: string | null;
  cooperative_id?: string | null;
  action: string;
  description?: string | null;
  metadata?: Record<string, unknown> | null;
  resource_type?: string | null;
  resource_id?: string | null;
  approval_required?: boolean;
  approval_id?: string | null;
  approval_status?: string | null;
  action_result?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  correlation_id?: string | null;
}) {
  try {
    await AgentActivityLog.create({
      agent_user_id: input.agent_user_id ?? null,
      farmer_user_id: input.farmer_user_id ?? null,
      cooperative_id: input.cooperative_id ?? null,
      action: input.action,
      description: input.description ?? null,
      metadata: input.metadata ?? null,
      resource_type: input.resource_type ?? null,
      resource_id: input.resource_id ?? null,
      approval_required: input.approval_required ?? false,
      approval_id: input.approval_id ?? null,
      approval_status: input.approval_status ?? null,
      action_result: input.action_result ?? null,
      ip_address: input.ip_address ?? null,
      user_agent: input.user_agent ?? null,
      correlation_id: input.correlation_id ?? null,
      created_at: new Date(),
    } as any);
  } catch (e) {
    console.warn("Failed to write agent activity", e);
  }
}
