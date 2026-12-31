import {
  MONITORING_RULE_KEYS,
  ROUNDING_STEPS,
  validRuleValue,
  type RuleReceipt,
} from "@asu/shared";

export function validReceipt(value: RuleReceipt | null): value is RuleReceipt {
  return (
    !!value &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    Number.isSafeInteger(value.revision) &&
    value.revision >= 0 &&
    !!value.rules &&
    ROUNDING_STEPS.includes(value.rules.roundingStep) &&
    Object.keys(value.rules).length === MONITORING_RULE_KEYS.length &&
    MONITORING_RULE_KEYS.every((key) => validRuleValue(key, value.rules[key]))
  );
}

export type StartRules = { receipt: RuleReceipt; cached: boolean };
type Entry = { generation: string; receipt: RuleReceipt | null };

// Keep a denial marker so a slow request from another tab cannot restore access.
export function ruleCache(key: string) {
  const empty: Entry = { generation: "", receipt: null };
  let memory = empty;
  let unsaved = false;
  function read(): Entry {
    try {
      const entry = JSON.parse(localStorage.getItem(key) ?? "null");
      if (!entry && unsaved) return memory;
      if (typeof entry?.generation !== "string") return empty;
      const receipt = validReceipt(entry.receipt) ? entry.receipt : null;
      if (
        unsaved &&
        memory.generation === entry.generation &&
        memory.receipt &&
        receipt &&
        memory.receipt.revision > receipt.revision
      ) {
        return memory;
      }
      unsaved = false;
      memory = { generation: entry.generation, receipt };
      return memory;
    } catch {
      return memory;
    }
  }

  function save(entry: Entry) {
    memory = entry;
    try {
      localStorage.setItem(key, JSON.stringify(entry));
      unsaved = false;
    } catch {
      unsaved = true;
      // If storage is full, never leave an older receipt for another tab.
      try {
        localStorage.removeItem(key);
      } catch {
        /* Storage is disabled. */
      }
    }
  }

  function cached(): StartRules | null {
    const { receipt } = read();
    return receipt && { receipt, cached: true };
  }

  async function refresh(
    fetchRules: () => Promise<RuleReceipt | null | undefined>
  ): Promise<StartRules | null> {
    const { generation } = read();
    const fresh = await fetchRules().catch(() => undefined);
    // Serialize only the read/compare/write across tabs. Never lock during network I/O.
    const reconcile = () => {
      const current = read();
      if (generation !== current.generation) return null;
      if (fresh === null) {
        save({ generation: crypto.randomUUID(), receipt: null });
        return null;
      }
      if (
        !fresh ||
        (current.receipt && current.receipt.revision > fresh.revision)
      ) {
        return cached();
      }
      save({ generation, receipt: fresh });
      return { receipt: fresh, cached: false };
    };
    return globalThis.navigator?.locks
      ? navigator.locks.request(key, reconcile)
      : reconcile();
  }

  return { cached, refresh };
}
