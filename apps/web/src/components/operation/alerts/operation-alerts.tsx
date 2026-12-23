import {
  isAudioUnlocked,
  playAlertTone,
  subscribeAudioState,
  unlockAudio,
} from "@/alerts/sound";
import type { ActiveAlert } from "@/alerts/types";
import { useOperationAlerts } from "@/alerts/use-operation-alerts";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/context/auth";
import { useCurrentTime } from "@/context/current-time";
import { cn } from "@/lib/cn";
import { monitoringRules$ } from "@/livestore/queries/org-settings";
import { uiSettings$ } from "@/livestore/queries/ui-settings";
import { events } from "@/livestore/schema";
import type { Operation } from "@/livestore/schema/operation";
import { useStore } from "@livestore/react";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckIcon,
  ShieldAlertIcon,
  VolumeXIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

const focusSquadPressureInput = (squadId: string) => {
  const input = document.getElementById(`pressure-${squadId}`);
  input?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  input?.focus({ preventScroll: true });
};

const useAlertSound = (alerts: ActiveAlert[]) => {
  const lastPlayed = useRef(new Map<string, number>());
  const { currentTime } = useCurrentTime();
  const { store } = useStore();
  const enabled = store.useQuery(uiSettings$).alertSound !== false;
  // How often an unmuted alert repeats its tone (all alerts alike).
  const repeatMs = store.useQuery(monitoringRules$).toneRepeatSeconds * 1000;

  useEffect(() => {
    if (!enabled) return;
    const now = Date.now();
    const due = alerts.filter((alert) => {
      if (alert.muted) return false;
      const last = lastPlayed.current.get(alert.key);
      return last === undefined || now - last >= repeatMs;
    });
    if (due.length === 0) return;
    for (const alert of due) lastPlayed.current.set(alert.key, now);
    playAlertTone();
  }, [alerts, currentTime, enabled, repeatMs]);

  // Forget keys that are gone or acknowledged, so they sound immediately
  // once they become unmuted again.
  useEffect(() => {
    const audible = new Set(alerts.filter((a) => !a.muted).map((a) => a.key));
    for (const key of lastPlayed.current.keys()) {
      if (!audible.has(key)) lastPlayed.current.delete(key);
    }
  }, [alerts]);
};

const useAlertTitle = (alerts: ActiveAlert[]) => {
  const unmuted = alerts.filter((alert) => !alert.muted).length;
  useEffect(() => {
    if (unmuted === 0) return;
    const original = document.title;
    document.title = `(${unmuted}) ⚠ ${original}`;
    return () => {
      document.title = original;
    };
  }, [unmuted]);
};

/** Card geometry of the header stack (px). */
const CARD_HEIGHT = 44;
const CARD_GAP = 8;
const PEEK = 10;
const SCALE_STEP = 0.05;
/** Cards visible behind the top card while collapsed. */
const MAX_PEEKING = 2;

/**
 * Alerts as a card stack in the header. The most urgent alert is on top;
 * hovering (mouse) or tapping (touch) fans the stack out downwards.
 */
export const OperationAlerts = ({ operation }: { operation: Operation }) => {
  const operationAlerts = useOperationAlerts(operation.id);
  const { store } = useStore();
  const soundEnabled = store.useQuery(uiSettings$).alertSound !== false;
  const audioUnlocked = useSyncExternalStore(subscribeAudioState, isAudioUnlocked);
  useAlertSound(operationAlerts);
  useAlertTitle(operationAlerts);

  // Insert the audio hint after unacknowledged critical alerts.
  const alerts = useMemo(() => {
    if (!soundEnabled || audioUnlocked) return operationAlerts;
    const hint: ActiveAlert = {
      key: "audio-locked",
      type: "audio-locked",
      severity: "warning",
      operationId: operation.id,
      text: "Warnton gesperrt, zum Aktivieren tippen.",
      acknowledgedAt: null,
      muted: false,
    };
    const index = operationAlerts.findIndex(
      (alert) => alert.muted || alert.severity !== "critical"
    );
    const at = index === -1 ? operationAlerts.length : index;
    return [...operationAlerts.slice(0, at), hint, ...operationAlerts.slice(at)];
  }, [operationAlerts, soundEnabled, audioUnlocked, operation.id]);

  if (operation.completedAt || alerts.length === 0) return null;

  return <AlertStack alerts={alerts} operation={operation} />;
};

const AlertStack = ({
  alerts,
  operation,
}: {
  alerts: ActiveAlert[];
  operation: Operation;
}) => {
  const [expanded, setExpanded] = useState(false);
  const stackRef = useRef<HTMLDivElement>(null);
  const count = alerts.length;
  const expandedHeight = count * CARD_HEIGHT + (count - 1) * CARD_GAP;
  // Height the collapsed stack occupies including the peeking cards.
  const peeking = Math.min(count - 1, MAX_PEEKING);
  const collapsedHeight =
    peeking * PEEK + CARD_HEIGHT * (1 - peeking * SCALE_STEP);

  // Touch: collapse again when tapping anywhere outside the stack.
  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!stackRef.current?.contains(event.target as Node)) setExpanded(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [expanded]);

  useEffect(() => {
    if (count <= 1) setExpanded(false);
  }, [count]);

  return (
    <div
      ref={stackRef}
      className="relative z-40 w-[min(23rem,30vw)] translate-y-2"
      // Only the top card counts for layout. The translate centers it across
      // the whole header (top row + tab row); the cards behind peek out below.
      style={{ height: CARD_HEIGHT }}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && count > 1) setExpanded(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setExpanded(false);
      }}
    >
      {/* keeps the hover alive across the gaps between fanned-out cards */}
      <div
        className="absolute inset-x-0 top-0"
        style={{ height: expanded ? expandedHeight : collapsedHeight }}
      />
      <AnimatePresence initial={false}>
        {alerts.map((alert, index) => (
          <motion.div
            key={alert.key}
            className="absolute inset-x-0 top-0 origin-top"
            style={{ zIndex: count - index, height: CARD_HEIGHT }}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={
              expanded
                ? { opacity: 1, y: index * (CARD_HEIGHT + CARD_GAP), scale: 1 }
                : {
                    opacity: index <= MAX_PEEKING ? 1 : 0,
                    y: Math.min(index, MAX_PEEKING) * PEEK,
                    scale: 1 - Math.min(index, MAX_PEEKING) * SCALE_STEP,
                  }
            }
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 520, damping: 40 }}
          >
            <AlertCard
              alert={alert}
              operation={operation}
              interactive={expanded || index === 0}
              stackCount={!expanded && index === 0 && count > 1 ? count : 0}
              onToggle={() => count > 1 && setExpanded((value) => !value)}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

const AlertCard = ({
  alert,
  operation,
  interactive,
  stackCount,
  onToggle,
}: {
  alert: ActiveAlert;
  operation: Operation;
  interactive: boolean;
  stackCount: number;
  onToggle: () => void;
}) => {
  const { store } = useStore();
  const { user } = useAuth();
  const { currentTime } = useCurrentTime();
  const navigate = useNavigate();
  const critical = alert.severity === "critical";
  const active = !alert.muted;
  const Icon =
    alert.type === "safety-team-missing"
      ? ShieldAlertIcon
      : alert.type === "audio-locked"
        ? VolumeXIcon
        : AlertTriangleIcon;

  const acknowledge = () => {
    store.commit(
      events.alertAcknowledged({
        id: crypto.randomUUID(),
        operationId: operation.id,
        alertKey: alert.key,
        alertType: alert.type,
        squadId: alert.squadId,
        title: alert.text,
        acknowledgedAt: currentTime,
        userId: user?.id,
        userName: user?.name,
      })
    );
  };

  const goTo = async () => {
    const squadId = alert.squadId;
    await navigate({
      to: "/einsatz/$operationSlug/ueberwachung",
      params: { operationSlug: operation.slug },
    });
    if (squadId) requestAnimationFrame(() => focusSquadPressureInput(squadId));
  };

  const action =
    alert.type === "audio-locked"
      ? { label: "Ton aktivieren", run: () => void unlockAudio() }
      : {
          label: !alert.squadId
            ? "Zu den Trupps"
            : alert.type === "pressure-check-overdue"
              ? "Druck eintragen"
              : "Zum Trupp",
          run: () => void goTo(),
        };
  const canAcknowledge = active && alert.type !== "audio-locked";

  return (
    <div
      role="alert"
      onClick={onToggle}
      className={cn(
        "relative h-full rounded-lg border bg-card shadow-xl flex items-center gap-2 pl-3 pr-1.5 cursor-default select-none",
        !interactive && "pointer-events-none",
        active && (critical ? "border-destructive/70" : "border-highlight")
      )}
    >
      {active && critical && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-[inherit] ring-2 ring-destructive animate-[pulse_1.2s_ease-in-out_infinite]"
        />
      )}
      <Icon
        className={cn(
          "size-4 shrink-0",
          !active
            ? "text-muted-foreground"
            : critical
              ? "text-destructive"
              : "text-highlight"
        )}
      />
      <p
        className={cn(
          "flex-1 min-w-0 text-[13px] leading-tight line-clamp-2",
          active ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {alert.text}
      </p>
      <div className="flex gap-1 shrink-0" onClick={(event) => event.stopPropagation()}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              aria-label={action.label}
              className="size-8"
              onClick={action.run}
            >
              <ArrowRightIcon className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{action.label}</p>
          </TooltipContent>
        </Tooltip>
        {canAcknowledge && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                variant="outline"
                aria-label="Quittieren"
                className="size-8"
                onClick={acknowledge}
              >
                <CheckIcon className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Quittieren</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      {stackCount > 1 && (
        <div className="absolute -top-0.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-foreground text-background text-[10px] font-semibold flex items-center justify-center shadow">
          {stackCount}
        </div>
      )}
    </div>
  );
};
