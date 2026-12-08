import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useOrg } from "@/context/org";
import { listInvites, listMembers } from "@/lib/api";
import { cn } from "@/lib/cn";
import { tables } from "@/livestore/schema";
import { queryDb } from "@livestore/livestore";
import { useStore } from "@livestore/react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  CircleCheckIcon,
  CircleIcon,
  LoaderCircleIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

const forceCount$ = queryDb(
  tables.forces.count().where({ archivedAt: null }),
  { label: "first-steps-force-count" }
);
const operationCount$ = queryDb(tables.operations.count(), {
  label: "first-steps-operation-count",
});

type StoredState = { dismissed?: boolean; membersDone?: boolean };

const storageKey = (orgId: string) => `asu-first-steps:${orgId}`;

function readStored(orgId: string): StoredState {
  try {
    return JSON.parse(localStorage.getItem(storageKey(orgId)) ?? "{}");
  } catch {
    return {};
  }
}

function useStoredState(orgId: string) {
  const [state, setState] = useState<StoredState>(() => readStored(orgId));

  useEffect(() => {
    setState(readStored(orgId));
  }, [orgId]);

  const update = useCallback(
    (patch: StoredState) => {
      setState((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem(storageKey(orgId), JSON.stringify(next));
        } catch {
          // Storage unavailable (private mode) — keep it for this session.
        }
        return next;
      });
    },
    [orgId]
  );

  return [state, update] as const;
}

/**
 * "Has anyone else been invited?" — only asked while the checklist is
 * visible and the step isn't known to be done yet (result is persisted).
 */
function useMembersStep(
  orgId: string,
  enabled: boolean,
  onDone: () => void
): "loading" | "open" | "done" {
  const [status, setStatus] = useState<"loading" | "open" | "done">("loading");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        const members = await listMembers(orgId);
        let done = members.length > 1;
        if (!done) done = (await listInvites(orgId)).length > 0;
        if (cancelled) return;
        setStatus(done ? "done" : "open");
        if (done) onDone();
      } catch {
        // Not critical: show the step as open, the link still works.
        if (!cancelled) setStatus("open");
      }
    })();
    return () => {
      cancelled = true;
    };
    // `onDone` is intentionally not a dependency (stable enough, avoids refetch).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, enabled]);

  return status;
}

export function FirstStepsChecklist({ className }: { className?: string }) {
  const { currentOrg } = useOrg();
  const orgId = currentOrg?.orgId ?? "";
  const isAdmin = currentOrg?.role === "admin";
  const { store } = useStore();
  const forceCount = store.useQuery(forceCount$) as number;
  const operationCount = store.useQuery(operationCount$) as number;
  const [stored, updateStored] = useStoredState(orgId);

  const active = !!currentOrg && isAdmin && !stored.dismissed;
  const membersStatus = useMembersStep(
    orgId,
    active && !stored.membersDone,
    () => updateStored({ membersDone: true })
  );

  if (!currentOrg || !active) return null;

  const steps: Step[] = [
    {
      id: "logo",
      title: "Wappen hochladen",
      description: "Damit alle sofort sehen, in welcher Organisation sie sind.",
      done: !!currentOrg.logoUrl,
      action: { type: "link", to: "/einstellungen", hash: "wappen" },
    },
    {
      id: "forces",
      title: "Personal anlegen",
      description: "Erfasse deine Einsatzkräfte oder importiere eine Liste.",
      done: forceCount > 0,
      action: { type: "link", to: "/personal" },
    },
    {
      id: "members",
      title: "Mitglieder einladen",
      description: "Hol weitere Führungskräfte in deine Organisation.",
      done: stored.membersDone || membersStatus === "done",
      pending: !stored.membersDone && membersStatus === "loading",
      action: { type: "link", to: "/einstellungen/einladen" },
    },
    {
      id: "operation",
      title: "Ersten Einsatz anlegen",
      description: "Starte links einen Einsatz – gern auch zur Übung.",
      done: operationCount > 0,
      action: { type: "focus", elementId: "description" },
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <Card
      className={cn("@container shrink-0 gap-0 overflow-hidden py-0", className)}
      aria-labelledby="first-steps-title"
      role="region"
    >
      <div className="flex items-center gap-4 border-b bg-white/4 py-4 pr-3 pl-6">
        <div className="min-w-0 flex-1">
          <h2
            id="first-steps-title"
            className="text-lg leading-tight font-semibold text-foreground"
          >
            Erste Schritte
          </h2>
          <p className="truncate text-sm text-muted-foreground">
            Richte {currentOrg.name} in wenigen Minuten ein.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-sm text-foreground tabular-nums">
            {doneCount} von {steps.length}
          </span>
          <div
            role="progressbar"
            aria-label="Fortschritt der ersten Schritte"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={doneCount}
            aria-valuetext={`${doneCount} von ${steps.length} erledigt`}
            className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-muted @md:block"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${(doneCount / steps.length) * 100}%` }}
            />
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="shrink-0 text-muted-foreground"
          aria-label="Erste Schritte ausblenden"
          title="Ausblenden"
          onClick={() => updateStored({ dismissed: true })}
        >
          <XIcon />
        </Button>
      </div>
      <ol className="grid grid-cols-1 gap-px bg-border @md:grid-cols-2 @5xl:grid-cols-4">
        {steps.map((step, index) => (
          <li key={step.id} className="bg-card">
            <StepItem step={step} index={index} />
          </li>
        ))}
      </ol>
    </Card>
  );
}

type Step = {
  id: string;
  title: string;
  description: string;
  done: boolean;
  pending?: boolean;
  action:
    | {
        type: "link";
        to: "/einstellungen" | "/einstellungen/einladen" | "/personal";
        hash?: string;
      }
    | { type: "focus"; elementId: string };
};

function StepItem({ step, index }: { step: Step; index: number }) {
  const icon = step.done ? (
    <CircleCheckIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
  ) : step.pending ? (
    <LoaderCircleIcon
      className="size-5 shrink-0 animate-spin text-muted-foreground"
      aria-hidden="true"
    />
  ) : (
    <CircleIcon
      className="size-5 shrink-0 text-muted-foreground/60"
      aria-hidden="true"
    />
  );

  const body: ReactNode = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block text-sm font-medium",
            step.done
              ? "text-muted-foreground line-through decoration-muted-foreground/50"
              : "text-foreground"
          )}
        >
          <span className="sr-only">
            Schritt {index + 1}
            {step.done ? " (erledigt)" : ""}:{" "}
          </span>
          {step.title}
        </span>
        <span className="block text-xs text-muted-foreground">
          {step.description}
        </span>
      </span>
      {!step.done && (
        <ArrowRightIcon
          className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          aria-hidden="true"
        />
      )}
    </>
  );

  const itemClass =
    "group flex h-full w-full items-start gap-3 px-6 py-4 text-left outline-none transition-colors focus-visible:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";

  if (step.done) {
    return <div className={itemClass}>{body}</div>;
  }

  if (step.action.type === "focus") {
    const { elementId } = step.action;
    return (
      <button
        type="button"
        className={cn(itemClass, "cursor-pointer hover:bg-accent/50")}
        onClick={() => {
          const el = document.getElementById(elementId);
          if (!el) return;
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          el.focus({ preventScroll: true });
        }}
      >
        {body}
      </button>
    );
  }

  return (
    <Link
      to={step.action.to}
      hash={step.action.hash}
      className={cn(itemClass, "hover:bg-accent/50")}
    >
      {body}
    </Link>
  );
}
