import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOrg } from "@/context/org";
import { deleteOrg, errorMessage } from "@/lib/api";
import { useNavigate } from "@tanstack/react-router";
import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const OrgDeleteDialog = ({
  orgId,
  orgName,
}: {
  orgId: string;
  orgName: string;
}) => {
  const { refreshOrgs, switchOrg, clearCurrentOrg } = useOrg();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = confirmation.trim() === orgName;

  const handleOpenChange = (next: boolean) => {
    if (loading) return;
    setOpen(next);
    if (!next) {
      setConfirmation("");
      setError(null);
    }
  };

  const handleDelete = async () => {
    if (!matches || loading) return;
    setError(null);
    setLoading(true);
    try {
      await deleteOrg(orgId);
    } catch (err) {
      setError(
        errorMessage(err, "Die Organisation konnte nicht gelöscht werden.")
      );
      setLoading(false);
      return;
    }

    const remaining = ((await refreshOrgs()) ?? []).filter(
      (o) => o.orgId !== orgId
    );
    setOpen(false);
    setConfirmation("");
    setLoading(false);
    toast.success(`„${orgName}“ wurde gelöscht.`);

    const next = remaining[0];
    if (next) {
      try {
        await switchOrg(next.orgId);
        navigate({ to: "/einsaetze" });
        return;
      } catch {
        // Fall through to the onboarding page.
      }
    }
    clearCurrentOrg();
    navigate({ to: "/willkommen" });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="destructive">
          <Trash2Icon className="size-4" />
          Organisation löschen
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Organisation löschen</DialogTitle>
          <DialogDescription>
            Diese Aktion ist endgültig. Alle Mitgliedschaften und Einladungen
            werden entfernt.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="org-delete-confirm">
            Tippe <span className="font-semibold">{orgName}</span> ein, um die
            Löschung zu bestätigen.
          </Label>
          <Input
            id="org-delete-confirm"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off"
            disabled={loading}
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={loading}>
              Abbrechen
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={!matches}
            loading={loading}
            loadingText="Wird gelöscht…"
          >
            Endgültig löschen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
