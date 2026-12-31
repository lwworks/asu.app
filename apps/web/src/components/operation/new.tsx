import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth";
import { useCurrentTime } from "@/context/current-time";
import { cn } from "@/lib/cn";
import {
  defaultRadioGroup$,
  monitoringRules$,
} from "@/livestore/queries/org-settings";
import { events, tables } from "@/livestore/schema";
import { useStore } from "@livestore/react";
import { useNavigate } from "@tanstack/react-router";
import { format, isValid, parse } from "date-fns";
import { useState, type FormEvent } from "react";
import slugify from "slugify";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "../ui/field";
import { Input } from "../ui/input";
import { LocationInput, type LocationValue } from "./location-input";

export const NewOperation = ({ className }: { className?: string }) => {
  const { currentTime } = useCurrentTime();
  const { user } = useAuth();
  const [withFirstSquad, setWithFirstSquad] = useState<boolean>(false);
  const [location, setLocation] = useState<LocationValue>({ text: "" });
  const { store } = useStore();
  const defaultRadioGroup = store.useQuery(defaultRadioGroup$);
  const navigate = useNavigate();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.target as HTMLFormElement);
    // The log keeps the actual creation time; an earlier Einsatzbeginn
    // (e.g. the alarm time) is stored separately.
    const createdAt = currentTime;
    const startDate = (formData.get("start-date") as string).trim();
    const parsedStart =
      startDate && parse(startDate, "dd.MM.yyyy HH:mm", currentTime);
    const startedAt =
      parsedStart && isValid(parsedStart) && parsedStart <= currentTime
        ? parsedStart
        : undefined;
    const description = (formData.get("description") as string).trim();
    const radioGroup = (formData.get("radio-group") as string).trim();
    const baseSlug = slugify(
      `${format(startedAt ?? createdAt, "yyyyMMdd-HHmm")}-${description}`,
      { lower: true, strict: true }
    );
    // The slug is the URL and never changes. Operations started without a
    // description in the same minute would otherwise share one.
    let slug = baseSlug;
    for (let n = 2; store.query(tables.operations.where({ slug })).length; n++) {
      slug = `${baseSlug}-${n}`;
    }
    const operationId = crypto.randomUUID();
    const squadId = crypto.randomUUID();

    store.commit(
      events.operationCreated({
        id: operationId,
        monitoringRules: store.query(monitoringRules$),
        description,
        slug,
        createdAt,
        startedAt,
        recordKeeper: user?.name ?? "",
        recordKeeperId: user?.id,
        radioGroup: radioGroup || undefined,
        location: location.text.trim() || undefined,
        locationLat: location.lat,
        locationLng: location.lng,
      })
    );
    if (location.text.trim()) {
      store.commit(
        events.operationNoteCreated({
          id: crypto.randomUUID(),
          operationId,
          text: `Einsatzort: ${location.text.trim()}`,
          timestamp: createdAt,
          kind: "location",
        })
      );
    }
    if (startedAt) {
      store.commit(
        events.operationNoteCreated({
          id: crypto.randomUUID(),
          operationId,
          text: `Einsatzbeginn: ${format(startedAt, "dd.MM.yyyy HH:mm")}`,
          timestamp: createdAt,
          kind: "start-time",
        })
      );
    }
    if (radioGroup) {
      store.commit(
        events.operationNoteCreated({
          id: crypto.randomUUID(),
          operationId,
          text: `Rufgruppe: ${radioGroup}`,
          timestamp: createdAt,
          kind: "radio-group",
        })
      );
    }
    if (withFirstSquad) {
      store.commit(
        events.squadCreated({
          id: squadId,
          name: "Trupp 1",
          operationId,
          createdAt,
          status: "active",
          safetyTeam: false,
        })
      );
      store.commit(
        events.squadStarted({
          id: squadId,
          startedAt: currentTime,
        })
      );
      store.commit(
        events.squadLogCreatedWithText({
          id: crypto.randomUUID(),
          squadId,
          text: "Einsatz gestartet",
          timestamp: currentTime,
        })
      );
    }
    navigate({
      to: "/einsatz/$operationSlug/ueberwachung",
      params: { operationSlug: slug },
    });
  };

  return (
    <Card className={cn("w-128", className)}>
      <CardHeader>
        <CardTitle>Neuer Einsatz</CardTitle>
        <CardDescription>Starte einen neuen Einsatz.</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit} className="grow flex flex-col">
        <CardContent className="grow">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="start-date">Startzeit</FieldLabel>
              <Input
                id="start-date"
                name="start-date"
                placeholder={format(currentTime, "dd.MM.yyyy HH:mm")}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="description">Bezeichnung</FieldLabel>
              <FieldDescription>
                Kurze Bezeichnung oder Beschreibung des Einsatzes.
              </FieldDescription>
              <Input
                id="description"
                name="description"
                placeholder="B3 Oerel"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="location">Einsatzort</FieldLabel>
              <LocationInput
                id="location"
                value={location}
                onChange={setLocation}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="radio-group">Rufgruppe</FieldLabel>
              <Input
                id="radio-group"
                name="radio-group"
                key={defaultRadioGroup}
                defaultValue={defaultRadioGroup}
                autoComplete="off"
              />
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter className="grid grid-cols-2 gap-2">
          <Button type="submit" className="w-full order-2">
            Einsatz starten
          </Button>
          <Button
            type="submit"
            variant="outline"
            className="w-full order-1"
            onClick={() => setWithFirstSquad(true)}
          >
            Mit Trupp starten
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
};
