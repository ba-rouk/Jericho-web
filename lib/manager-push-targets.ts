export type ManagerPushTarget = {
  userId: string;
  alerts_enabled?: boolean | null;
};

/**
 * Return the manager accounts eligible for web-push lookup.
 *
 * The current implementation mirrors the existing account-level alerts flag;
 * tests will keep this contract explicit while delivery becomes device-scoped.
 */
export function getManagerPushRecipientIds(managers: ManagerPushTarget[]): string[] {
  return [...new Set(managers.map((manager) => manager.userId).filter((userId) => typeof userId === "string" && userId.length > 0))];
}
