import { useOrg } from "@/context/org";
import { isApiError, redeemInvite } from "@/lib/api";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { toast } from "sonner";

/**
 * Accepts an invite and opens the org: redeem → refresh orgs → switch →
 * refresh pending invites → toast → navigate to `/`.
 *
 * If the user already is a member (409 `already_member`), it just switches.
 * Any other `ApiError` is re-thrown for the caller to display.
 * Needs an `OrgProvider` above.
 */
export function useAcceptInvite() {
  const { switchOrg, refreshPendingInvites } = useOrg();
  const navigate = useNavigate();

  return useCallback(
    async (code: string, orgName: string) => {
      let orgId: string;
      let alreadyMember = false;
      try {
        ({ orgId } = await redeemInvite(code));
      } catch (err) {
        if (isApiError(err) && err.code === "already_member" && err.data.orgId) {
          orgId = err.data.orgId;
          alreadyMember = true;
        } else {
          throw err;
        }
      }

      // switchOrg re-fetches the org list when the org is new to it.
      await switchOrg(orgId);
      void refreshPendingInvites();
      if (alreadyMember) {
        toast.info(`Du bist bereits Nutzer von „${orgName}“.`);
      } else {
        toast.success(`Willkommen bei „${orgName}“!`);
      }
      await navigate({ to: "/einsaetze" });
    },
    [switchOrg, refreshPendingInvites, navigate]
  );
}
