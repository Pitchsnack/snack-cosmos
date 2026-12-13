/** Who a My Company › + Add profile is run by, decided from the caller. */
type Rpc = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown }> };
export type CreatedRunBy = {
  run_by: "pitchsnack" | "none";
  prepared_by: string;
  prepared_at: string;
} | null;

/** Pure rule: Control Admin → Managed by PitchSnack; other Admin → Prepared by PitchSnack; others → null (column default 'owner'). */
export function runByForCreator(
  role: string | null | undefined,
  control: boolean,
  userId: string,
  now = new Date(),
): CreatedRunBy {
  if (role !== "admin") return null;
  return {
    run_by: control ? "pitchsnack" : "none",
    prepared_by: userId,
    prepared_at: now.toISOString(),
  };
}

/** Control is read through the caller's own session. */
export async function createdRunBy(
  callerSb: unknown,
  userId: string,
  role: string | null | undefined,
): Promise<CreatedRunBy> {
  if (role !== "admin") return null;
  const { data } = await (callerSb as Rpc).rpc("is_control", { _user_id: userId });
  return runByForCreator(role, !!data, userId);
}
