import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/auth";
import { useOrg } from "@/context/org";
import {
  errorMessage,
  listMembers,
  updateMemberRole,
  removeMember,
  type Member,
  type Role,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { Link } from "@tanstack/react-router";
import { UserMinusIcon, UserPlusIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { InlineConfirm } from "./inline-confirm";
import { OpenInvites } from "./open-invites";
import { LeaveOrg } from "./leave-org";
import { LoadError } from "./load-error";
import { ROLE_LABELS, formatDate, useRequest } from "./shared";

/** Shared column template so header and rows line up on ≥ sm screens. */
const COLUMNS =
  "sm:grid sm:grid-cols-[minmax(0,1fr)_8.5rem_6rem_2rem] sm:items-center sm:gap-4";

export function MembersCard({
  orgId,
  orgName,
  isAdmin,
}: {
  orgId: string;
  orgName: string;
  isAdmin: boolean;
}) {
  const { user } = useAuth();
  const members = useRequest(`members:${orgId}`, () => listMembers(orgId));

  const adminCount =
    members.status === "success"
      ? members.data.filter((m) => m.role === "admin").length
      : 0;

  return (
    <Card className="py-0 w-full gap-0">
      <CardHeader className="border-b pt-6 bg-white/4">
        <CardTitle className="text-2xl">Mitglieder</CardTitle>
        <CardDescription>
          {isAdmin
            ? "Lege fest, wer Zugriff auf diese Organisation hat."
            : "Alle Personen mit Zugriff auf diese Organisation. Mitglieder verwalten können nur Admins."}
        </CardDescription>
        {isAdmin && (
          <CardAction>
            <Button asChild>
              <Link to="/einstellungen/einladen">
                <UserPlusIcon />
                <span className="sm:hidden">Einladen</span>
                <span className="hidden sm:inline">Mitglieder einladen</span>
              </Link>
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="py-2">
        {members.status === "loading" && <MembersSkeleton />}
        {members.status === "error" && (
          <LoadError
            className="my-4"
            message={members.error.message}
            onRetry={members.reload}
          />
        )}
        {members.status === "success" && (
          <MembersList
            orgId={orgId}
            members={members.data}
            selfId={user?.id}
            isAdmin={isAdmin}
            adminCount={adminCount}
            onChange={members.setData}
          />
        )}
      </CardContent>

      {isAdmin && (
        <section
          aria-labelledby="open-invites-title"
          className="border-t px-6 pt-5 pb-2"
        >
          <OpenInvites orgId={orgId} />
        </section>
      )}

      <CardFooter className="border-t py-4">
        <LeaveOrg
          orgId={orgId}
          orgName={orgName}
          selfId={user?.id}
          members={members.status === "success" ? members.data : null}
        />
      </CardFooter>
    </Card>
  );
}

function MembersSkeleton() {
  return (
    <div aria-busy="true" aria-label="Mitglieder werden geladen" className="divide-y">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4 py-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="hidden sm:block h-8 w-34" />
          <Skeleton className="hidden sm:block h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

function MembersList({
  orgId,
  members,
  selfId,
  isAdmin,
  adminCount,
  onChange,
}: {
  orgId: string;
  members: Member[];
  selfId: string | undefined;
  isAdmin: boolean;
  adminCount: number;
  onChange: (update: (prev: Member[]) => Member[]) => void;
}) {
  const listRef = useRef<HTMLUListElement>(null);

  return (
    <div>
      <div
        aria-hidden="true"
        className={cn(
          COLUMNS,
          "hidden pt-2 pb-1 text-xs font-medium text-muted-foreground"
        )}
      >
        <span>Name</span>
        <span>Rolle</span>
        <span>Beigetreten</span>
        <span />
      </div>
      <ul
        ref={listRef}
        tabIndex={-1}
        aria-label={`${members.length} ${members.length === 1 ? "Mitglied" : "Mitglieder"}`}
        className="divide-y outline-none"
      >
        {members.map((member) => (
          <MemberRow
            key={member.userId}
            orgId={orgId}
            member={member}
            isSelf={member.userId === selfId}
            isAdmin={isAdmin}
            isLastAdmin={member.role === "admin" && adminCount <= 1}
            memberCount={members.length}
            onUpdated={(updated) =>
              onChange((list) =>
                list.map((m) => (m.userId === updated.userId ? updated : m))
              )
            }
            onRemoved={() => {
              onChange((list) =>
                list.filter((m) => m.userId !== member.userId)
              );
              listRef.current?.focus();
            }}
          />
        ))}
      </ul>
    </div>
  );
}

type Pending = null | "demote" | "remove";

function MemberRow({
  orgId,
  member,
  isSelf,
  isAdmin,
  isLastAdmin,
  memberCount,
  onUpdated,
  onRemoved,
}: {
  orgId: string;
  member: Member;
  isSelf: boolean;
  isAdmin: boolean;
  isLastAdmin: boolean;
  memberCount: number;
  onUpdated: (member: Member) => void;
  onRemoved: () => void;
}) {
  const { refreshOrgs } = useOrg();
  const [confirm, setConfirm] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const removeButtonRef = useRef<HTMLButtonElement>(null);
  const roleTriggerRef = useRef<HTMLButtonElement>(null);

  const changeRole = async (role: Role) => {
    setBusy(true);
    try {
      const updated = await updateMemberRole(orgId, member.userId, role);
      onUpdated(updated);
      setConfirm(null);
      toast.success(
        isSelf
          ? `Du bist jetzt ${ROLE_LABELS[role]}.`
          : `${member.name} ist jetzt ${ROLE_LABELS[role]}.`
      );
      // Own role changed → currentOrg.role must follow (hides admin UI).
      if (isSelf) await refreshOrgs();
    } catch (err) {
      toast.error(errorMessage(err, "Die Rolle konnte nicht geändert werden."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await removeMember(orgId, member.userId);
      toast.success(`${member.name} wurde aus der Organisation entfernt.`);
      onRemoved();
    } catch (err) {
      toast.error(errorMessage(err, "Das Mitglied konnte nicht entfernt werden."));
      setBusy(false);
    }
  };

  const onRoleSelect = (value: string) => {
    const role = value as Role;
    if (role === member.role) return;
    if (isSelf && role === "member") {
      setConfirm("demote");
      return;
    }
    void changeRole(role);
  };

  const canEdit = isAdmin;

  return (
    <li className="py-3">
      <div className={cn(COLUMNS, "flex flex-col gap-2")}>
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-sm font-medium text-foreground">
              {member.name || member.email}
            </span>
            {isSelf && (
              <Badge variant="outline" className="text-[11px] py-0">
                Du
              </Badge>
            )}
          </div>
          <div className="truncate text-sm text-muted-foreground">
            {member.email}
          </div>
        </div>

        <div className="flex items-center gap-3 sm:contents">
          <div className="w-34 sm:w-auto">
            {canEdit ? (
              <Select
                value={member.role}
                onValueChange={onRoleSelect}
                disabled={busy}
              >
                <SelectTrigger
                  ref={roleTriggerRef}
                  size="sm"
                  className="w-full"
                  aria-label={`Rolle von ${member.name || member.email}`}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="member" disabled={isLastAdmin}>
                    {ROLE_LABELS.member}
                  </SelectItem>
                  <SelectItem value="admin">{ROLE_LABELS.admin}</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <Badge variant={member.role === "admin" ? "outline" : "muted"}>
                {ROLE_LABELS[member.role]}
              </Badge>
            )}
          </div>

          <div className="flex-1 whitespace-nowrap text-sm text-muted-foreground sm:flex-none">
            <span className="sm:hidden">Seit </span>
            <time dateTime={member.joinedAt}>{formatDate(member.joinedAt)}</time>
          </div>

          <div className="flex justify-end">
            {canEdit && !isSelf && (
              <Button
                ref={removeButtonRef}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${member.name || member.email} entfernen`}
                title="Aus der Organisation entfernen"
                aria-expanded={confirm === "remove"}
                disabled={busy && confirm !== "remove"}
                onClick={() =>
                  setConfirm((c) => (c === "remove" ? null : "remove"))
                }
              >
                <UserMinusIcon />
              </Button>
            )}
          </div>
        </div>
      </div>

      {canEdit && isLastAdmin && isSelf && memberCount > 1 && (
        <p className="mt-2 text-xs text-muted-foreground">
          Du bist der einzige Admin. Ernenne ein anderes Mitglied zum Admin,
          bevor du deine Rolle änderst.
        </p>
      )}

      {confirm === "remove" && (
        <InlineConfirm
          className="mt-3"
          message={
            <>
              <strong className="font-medium text-foreground">
                {member.name || member.email}
              </strong>{" "}
              verliert sofort den Zugriff auf alle Einsätze und das Personal
              dieser Organisation.
            </>
          }
          confirmLabel="Entfernen"
          loadingText="Wird entfernt…"
          loading={busy}
          onConfirm={remove}
          onCancel={() => {
            setConfirm(null);
            removeButtonRef.current?.focus();
          }}
        />
      )}

      {confirm === "demote" && (
        <InlineConfirm
          className="mt-3"
          message="Du gibst deine Admin-Rechte ab und kannst danach weder Mitglieder noch die Organisation verwalten."
          confirmLabel="Zum Mitglied machen"
          loadingText="Wird geändert…"
          loading={busy}
          onConfirm={() => changeRole("member")}
          onCancel={() => {
            setConfirm(null);
            roleTriggerRef.current?.focus();
          }}
        />
      )}
    </li>
  );
}
