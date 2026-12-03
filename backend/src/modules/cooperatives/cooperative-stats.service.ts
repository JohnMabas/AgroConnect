import { QueryTypes } from "sequelize";
import { CooperativeProfile, sequelize } from "../../database/models/index.js";

export interface CooperativeStats {
  total_members: number;
  active_members: number;
  pending_members: number;
  suspended_members: number;
  active_agents: number;
  pending_agent_applications: number;
  active_farmer_agent_assignments: number;
  active_listings: number;
  completed_orders: number;
  /** Completed, paid order value from member farmers, grouped by currency. */
  member_order_value: Array<{ currency: string; amount: number }>;
}

/**
 * Aggregate dashboard statistics for the cooperative owned by the
 * requesting user. Every query is scoped to that cooperative's id, so one
 * cooperative can never read another cooperative's numbers.
 */
export async function getMyCooperativeStats(
  userId: string,
): Promise<CooperativeStats> {
  const coop = await CooperativeProfile.findOne({
    where: { registered_by_user_id: userId },
    attributes: ["id", "verification_status"],
  });
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), {
      code: "NOT_FOUND",
    });
  }
  const cooperativeId = coop.id;

  const [members] = (await sequelize.query(
    `SELECT
       COUNT(*)::int AS total_members,
       COUNT(CASE WHEN status = 'active' THEN 1 END)::int AS active_members,
       COUNT(CASE WHEN status = 'pending' THEN 1 END)::int AS pending_members,
       COUNT(CASE WHEN status = 'suspended' THEN 1 END)::int AS suspended_members
     FROM cooperative_memberships
     WHERE cooperative_id = :cooperativeId`,
    { replacements: { cooperativeId }, type: QueryTypes.SELECT },
  )) as Array<Record<string, string | number | null>>;

  const [agents] = (await sequelize.query(
    `SELECT
       (SELECT COUNT(*)::int FROM cooperative_agent_assignments
         WHERE cooperative_id = :cooperativeId AND status = 'active') AS active_agents,
       (SELECT COUNT(*)::int FROM agent_applications
         WHERE cooperative_id = :cooperativeId AND status = 'PENDING') AS pending_agent_applications,
       (SELECT COUNT(*)::int FROM farmer_agent_relationships far
         WHERE far.cooperative_id = :cooperativeId
           AND far.status = 'active') AS active_farmer_agent_assignments,
       (SELECT COUNT(*)::int FROM produce_listings pl
         WHERE pl.status = 'published' AND pl.farmer_user_id IN (
           SELECT farmer_user_id FROM cooperative_memberships
           WHERE cooperative_id = :cooperativeId AND status = 'active'
         )) AS active_listings,
       (SELECT COUNT(*)::int FROM orders o
         WHERE o.status = 'completed'
           AND o.payment_status IN ('paid', 'partially_refunded')
           AND o.farmer_id IN (
             SELECT farmer_user_id FROM cooperative_memberships
             WHERE cooperative_id = :cooperativeId AND status = 'active'
           )) AS completed_orders`,
    { replacements: { cooperativeId }, type: QueryTypes.SELECT },
  )) as Array<Record<string, string | number | null>>;

  const valueRows = (await sequelize.query(
    `SELECT
       o.currency,
       COALESCE(SUM(o.total_amount), 0)::float AS amount
     FROM orders o
     WHERE o.status = 'completed'
       AND o.payment_status IN ('paid', 'partially_refunded')
       AND o.farmer_id IN (
         SELECT farmer_user_id FROM cooperative_memberships
         WHERE cooperative_id = :cooperativeId AND status = 'active'
       )
     GROUP BY o.currency`,
    { replacements: { cooperativeId }, type: QueryTypes.SELECT },
  )) as Array<{ currency: string; amount: string | number }>;

  const round = (value: number) => Math.round(value * 100) / 100;

  return {
    total_members: Number(members?.total_members ?? 0),
    active_members: Number(members?.active_members ?? 0),
    pending_members: Number(members?.pending_members ?? 0),
    suspended_members: Number(members?.suspended_members ?? 0),
    active_agents: Number(agents?.active_agents ?? 0),
    pending_agent_applications: Number(agents?.pending_agent_applications ?? 0),
    active_farmer_agent_assignments: Number(
      agents?.active_farmer_agent_assignments ?? 0,
    ),
    active_listings: Number(agents?.active_listings ?? 0),
    completed_orders: Number(agents?.completed_orders ?? 0),
    member_order_value: valueRows.map((entry) => ({
      currency: String(entry.currency),
      amount: round(Number(entry.amount ?? 0)),
    })),
  };
}
