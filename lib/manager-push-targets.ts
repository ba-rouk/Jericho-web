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
  return [...new Set(managers.filter((manager) => manager.alerts_enabled).map((manager) => manager.userId).filter(Boolean))];
}
