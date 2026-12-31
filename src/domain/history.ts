import {
  putEntry,
  removeEntry,
  type Activity,
  type Entry,
  type Profile,
} from "./model.ts";

// Old profiles contain no creation timestamps. Preserve the original business dates.
export function historyOf(p: Profile): Activity[] {
  return (
    p.history ??
    [...p.transactions, ...p.obligations].map((entry) => ({
      action: "existing",
      at: null,
      entry,
    }))
  );
}

export function saveMovement(p: Profile, entry: Entry): Profile {
  const list = "due" in entry ? p.obligations : p.transactions;
  const before = list.find((item) => item.id === entry.id);
  let action: Activity["action"] = before ? "edited" : "created";
  if (
    before &&
    "due" in before &&
    "due" in entry &&
    before.settled !== entry.settled
  ) {
    action = entry.settled ? "settled" : "reversed";
  }
  const event: Activity = { action, entry, at: new Date().toISOString() };
  return { ...putEntry(p, entry), history: [event, ...historyOf(p)] };
}
export function deleteMovement(p: Profile, entry: Entry): Profile {
  // Permanent deletion must also remove the person's details from backups.
  const history = historyOf(p).filter(
    (e) => e.action === "deleted" || e.entry.id !== entry.id,
  );
  return {
    ...removeEntry(p, entry.id),
    history: [
      { action: "deleted", at: new Date().toISOString(), kind: entry.kind },
      ...history,
    ],
  };
}
function reinsert<T extends Entry>(current: T[], before: T[], entry: T) {
  const index = before.findIndex((v) => v.id === entry.id);
  return [...current.slice(0, index), entry, ...current.slice(index)];
}
export function restoreMovement(
  p: Profile,
  before: Profile,
  entry: Entry,
): Profile {
  const original = historyOf(before).filter(
    (e) => e.action !== "deleted" && e.entry.id === entry.id,
  );
  const restored: Activity = {
    action: "restored",
    at: new Date().toISOString(),
    entry,
  };
  return {
    ...p,
    history: [restored, ...historyOf(p), ...original].sort((a, b) =>
      (b.at ?? "").localeCompare(a.at ?? ""),
    ),
    ...("due" in entry
      ? { obligations: reinsert(p.obligations, before.obligations, entry) }
      : { transactions: reinsert(p.transactions, before.transactions, entry) }),
  };
}
