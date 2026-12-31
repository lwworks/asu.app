import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCurrentTime } from "@/context/current-time";
import { cn } from "@/lib/utils";
import { forces$ } from "@/livestore/queries/force/forces";
import { organizations$ } from "@/livestore/queries/organization/organizations";
import { operationRules$ } from "@/livestore/queries/operation";
import { events } from "@/livestore/schema";
import type { SquadMember } from "@/livestore/schema/operation/squad-member";
import { useStore } from "@livestore/react";
import {
  AlertTriangleIcon,
  CheckIcon,
  MinusIcon,
  PlusIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

export const MemberForm = ({
  operationId,
  squadId,
  members,
  memberToEdit,
  setMemberToEdit,
  onCloseClick,
  className,
}: {
  operationId: string;
  squadId: string;
  members: SquadMember[];
  memberToEdit?: SquadMember | null;
  setMemberToEdit: (member: SquadMember | null) => void;
  onCloseClick: () => void;
  className?: string;
}) => {
  const { store } = useStore();
  const { currentTime } = useCurrentTime();
  const { defaultStartPressure, minStartPressure } =
    store.useQuery(operationRules$(operationId));
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string>("");
  const [organization, setOrganization] = useState("");
  const [organizationError, setOrganizationError] = useState<string>("");
  const [startPressure, setStartPressure] = useState(defaultStartPressure);
  const [equipmentId, setEquipmentId] = useState("");
  const [isLeader, setIsLeader] = useState(false);
  const showCloseButton = members.length > 1;

  const availableMembers = store.query(forces$());
  const availableOrganizations = store.query(organizations$());

  useEffect(() => {
    if (memberToEdit) {
      setName(memberToEdit.name);
      setOrganization(memberToEdit.organization ?? "");
      setStartPressure(memberToEdit.startPressure);
      setEquipmentId(memberToEdit.equipmentId ?? "");
      setIsLeader(memberToEdit.isLeader);
    }
  }, [memberToEdit]);

  useEffect(() => {
    const newMember = availableMembers.find((m) => m.name === name);
    setOrganization(newMember?.organization ?? "");
    if (name !== "") setNameError("");
    if (newMember?.organization) setOrganizationError("");
  }, [name]);

  useEffect(() => {
    if (organization !== "") setOrganizationError("");
  }, [organization]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name) {
      setNameError("Truppmitglied auswählen.");
      if (!organization) setOrganizationError("Organisation auswählen.");
      return;
    }
    if (!organization) {
      setOrganizationError("Organisation auswählen.");
      return;
    }
    if (memberToEdit) {
      const editedFields: string[] = [];
      if (name !== memberToEdit.name) editedFields.push(`Name: ${name}`);
      if (organization !== memberToEdit.organization)
        editedFields.push(`Organisation: ${organization}`);
      if (startPressure !== memberToEdit.startPressure)
        editedFields.push(`Startdruck: ${startPressure}`);
      if (equipmentId !== memberToEdit.equipmentId)
        editedFields.push(`Gerät: ${equipmentId}`);
      if (isLeader !== memberToEdit.isLeader)
        editedFields.push(`Truppführer/in: ${isLeader ? "Ja" : "Nein"}`);

      if (editedFields.length > 0) {
        store.commit(
          events.squadLogCreatedWithText({
            id: crypto.randomUUID(),
            squadId,
            text: `${memberToEdit.name} bearbeitet: ${editedFields.join(", ")}`,
            timestamp: currentTime,
          })
        );
        store.commit(
          events.squadMemberUpdated({
            id: memberToEdit.id,
            name,
            organization,
            startPressure,
            equipmentId,
            isLeader,
          })
        );
      }
      setMemberToEdit(null);
    } else {
      store.commit(
        events.squadMemberCreated({
          id: crypto.randomUUID(),
          squadId,
          name,
          organization,
          startPressure,
          equipmentId,
          isLeader,
        })
      );
      store.commit(
        events.squadLogCreatedWithTextAndPressure({
          id: crypto.randomUUID(),
          squadId,
          text: `${
            isLeader ? "Truppführer/in" : "Truppmitglied"
          } ${name} (${organization})${
            equipmentId ? ` mit Gerät ${equipmentId}` : ""
          } hinzugefügt.`,
          pressure: startPressure,
          timestamp: currentTime,
        })
      );
    }

    (event.target as HTMLFormElement).reset();
    setName("");
    setOrganization("");
    setStartPressure(defaultStartPressure);
    setEquipmentId("");
    setIsLeader(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn("p-6 pt-1 pb-5 bg-foreground/4 border-b flex-none", className)}
    >
      <FieldGroup className="gap-2">
        <div className="flex items-center justify-between">
          <FieldLegend variant="label" className="m-0 font-normal">
            Truppmitglied {memberToEdit ? "bearbeiten" : "hinzufügen"}
          </FieldLegend>
          {showCloseButton ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="-mr-2.5 hover:bg-transparent!"
              onClick={onCloseClick}
            >
              <XIcon className="size-4" />
            </Button>
          ) : (
            <div className="h-9" />
          )}
        </div>
        <Field>
          <FieldLabel htmlFor="name" className="sr-only">
            Name
          </FieldLabel>
          <Combobox
            options={availableMembers
              .filter(
                (member) =>
                  !members.map((member) => member.name).includes(member.name)
              )
              .map((member) => ({
                id: member.id,
                label: member.name,
                sublabel: member.organization ?? undefined,
              }))}
            value={name}
            setValue={setName}
            placeholder="Truppmitglied auswählen..."
            error={nameError}
          />
          {nameError ? (
            <FieldError className="-mt-2 text-xs">{nameError}</FieldError>
          ) : null}
        </Field>
        <Field>
          <FieldLabel htmlFor="name" className="sr-only">
            Organisation
          </FieldLabel>
          <Combobox
            options={[...new Set(availableOrganizations)].map(
              (organization) => ({
                id: organization as string,
                label: organization as string,
              })
            )}
            value={organization}
            setValue={setOrganization}
            placeholder="Organisation auswählen..."
            error={organizationError}
          />
          {organizationError ? (
            <FieldError className="-mt-2 text-xs">
              {organizationError}
            </FieldError>
          ) : null}
        </Field>
        <FieldGroup className="grid grid-cols-2 gap-2!">
          <Field className="gap-1">
            <FieldLabel
              htmlFor="startPressure"
              className="font-normal text-muted-foreground"
            >
              Startdruck
            </FieldLabel>
            <ButtonGroup className="relative">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setStartPressure(startPressure - 10)}
              >
                <MinusIcon />
              </Button>
              <Input
                name="startPressure"
                id="startPressure"
                type="number"
                placeholder="Startdruck"
                className={cn(
                  "text-center font-mono text-base",
                  startPressure < minStartPressure && "text-destructive text-left"
                )}
                required
                value={startPressure}
                onChange={(e) => setStartPressure(Number(e.target.value))}
              />
              {startPressure < minStartPressure && (
                <Tooltip>
                  <TooltipTrigger className="absolute inset-y-0 w-9 right-9 flex items-center justify-center">
                    <AlertTriangleIcon className="size-4 text-destructive" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Druck zu niedrig.</p>
                  </TooltipContent>
                </Tooltip>
              )}
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setStartPressure(startPressure + 10)}
              >
                <PlusIcon />
              </Button>
            </ButtonGroup>
          </Field>
          <Field className="gap-1">
            <FieldLabel
              htmlFor="equipmentId"
              className="font-normal text-muted-foreground"
            >
              Gerätenummer
            </FieldLabel>
            <Input
              name="equipmentId"
              id="equipmentId"
              type="number"
              placeholder="0"
              value={equipmentId}
              onChange={(e) => setEquipmentId(e.target.value)}
            />
          </Field>
        </FieldGroup>
        <div className="grid grid-cols-2 gap-2 mt-1">
          <Field className="flex flex-row items-center gap-0">
            <Checkbox
              name="isLeader"
              id="isLeader"
              className="h-5 w-5! flex-none cursor-pointer"
              checked={isLeader}
              onCheckedChange={(checked: boolean) => setIsLeader(checked)}
            />
            <FieldLabel
              htmlFor="isLeader"
              className="font-normal text-muted-foreground pl-2 cursor-pointer"
            >
              Truppführer/in
            </FieldLabel>
          </Field>
          {memberToEdit ? (
            <Button type="submit" variant="secondary">
              <CheckIcon className="size-4" />
              <span>Speichern</span>
            </Button>
          ) : (
            <Button type="submit" variant="secondary">
              <PlusIcon className="size-4" />
              <span>Hinzufügen</span>
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  );
};
