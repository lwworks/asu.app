import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useOrg } from "@/context/org";
import { listInvites, listMembers } from "@/lib/api";
import { cn } from "@/lib/cn";
import { tables } from "@/livestore/schema";
import { queryDb } from "@livestore/livestore";
import { useStore } from "@livestore/react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  ChevronUpIcon,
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

type StoredState = {
  dismissed?: boolean;
  collapsed?: boolean;
  membersDone?: boolean;
};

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

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Don't cover the screen during an operation.
  const hiddenOnPage = pathname.startsWith("/einsatz/");
  const active = !!currentOrg && isAdmin && !stored.dismissed && !hiddenOnPage;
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
      action: { type: "link", to: "/einstellungen/organisation", hash: "wappen" },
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
      title: "Nutzer einladen",
      description: "Hol weitere Führungskräfte in deine Organisation.",
      done: stored.membersDone || membersStatus === "done",
      pending: !stored.membersDone && membersStatus === "loading",
      action: { type: "link", to: "/einstellungen/einladen" },
    },
    {
      id: "operation",
      title: "Ersten Einsatz anlegen",
      description: "Starte einen Einsatz – gern auch zur Übung.",
      done: operationCount > 0,
      action: { type: "focus", elementId: "description" },
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  const collapsed = !!stored.collapsed;
  const progress = (doneCount / steps.length) * 100;

  return (
    <Card
      className={cn(
        "fixed right-4 bottom-4 left-4 z-40 shadow-2xl",
        pathname === "/einsaetze"
          ? "max-lg:static max-lg:mx-4 max-lg:mb-4 lg:left-auto lg:w-88"
          : "sm:left-auto sm:w-88",
        className
      )}
      aria-labelledby="first-steps-title"
      role="region"
    >
      <div className="flex items-center gap-1 pr-2">
        <button
          type="button"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
          aria-expanded={!collapsed}
          aria-controls="first-steps-list"
          onClick={() => updateStored({ collapsed: !collapsed })}
        >
          <ProgressRing value={progress} />
          <span className="min-w-0 flex-1">
            <span
              id="first-steps-title"
              className="block text-sm leading-tight font-semibold text-foreground"
            >
              Erste Schritte
            </span>
            <span className="block text-xs text-muted-foreground tabular-nums">
              {doneCount} von {steps.length} erledigt
            </span>
          </span>
          <ChevronUpIcon
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              collapsed ? "" : "rotate-180"
            )}
            aria-hidden="true"
          />
          <span className="sr-only">
            {collapsed ? "Ausklappen" : "Einklappen"}
          </span>
        </button>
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
      {!collapsed && (
        <ol
          id="first-steps-list"
          className="flex max-h-[60dvh] flex-col gap-px -mx-px -mb-px overflow-y-auto rounded-xl border bg-border"
        >
          {steps.map((step, index) => (
            <li key={step.id} className="bg-card">
              <StepItem step={step} index={index} />
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 24 24" className="size-7 shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="12" cy="12" r={r} fill="none" strokeWidth="3" className="stroke-muted" />
      <circle
        cx="12"
        cy="12"
        r={r}
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        className="stroke-highlight transition-[stroke-dashoffset] duration-500"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value / 100)}
      />
    </svg>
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
        to: "/einstellungen/organisation" | "/einstellungen/einladen" | "/personal";
        hash?: string;
      }
    | { type: "focus"; elementId: string };
};

function StepItem({ step, index }: { step: Step; index: number }) {
  const navigate = useNavigate();
  const icon = step.done ? (
    <CircleCheckIcon className="size-5 shrink-0 text-highlight" aria-hidden="true" />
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
    "group flex h-full w-full items-start gap-3 px-4 py-3 text-left outline-none transition-colors focus-visible:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50";

  if (step.done) {
    return <div className={itemClass}>{body}</div>;
  }

  if (step.action.type === "focus") {
    const { elementId } = step.action;
    return (
      <button
        type="button"
        className={cn(itemClass, "cursor-pointer hover:bg-accent/50")}
        onClick={async () => {
          const focus = () => {
            const el = document.getElementById(elementId);
            if (!el) return false;
            el.scrollIntoView({ block: "center", behavior: "smooth" });
            el.focus({ preventScroll: true });
            return true;
          };
          if (focus()) return;
          // The field lives on the dashboard — go there first.
          await navigate({ to: "/einsaetze" });
          let tries = 0;
          const retry = () => {
            if (!focus() && tries++ < 30) requestAnimationFrame(retry);
          };
          retry();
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
