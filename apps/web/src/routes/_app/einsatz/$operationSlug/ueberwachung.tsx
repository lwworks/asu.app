import { RulesWarning } from "@/components/operation/rules-warning";
import { operationName } from "@/lib/operation";
import { OperationRadioGroup } from "@/components/operation/radio-group";
import { OperationAlerts } from "@/components/operation/alerts/operation-alerts";
import { Header } from "@/components/layout/header";
import { Main } from "@/components/layout/main";
import { OperationSquads } from "@/components/operation/squads/overview";
import { operation$ } from "@/livestore/queries/operation";
import { useStore } from "@livestore/react";

export const Route = createFileRoute({
  loader: async ({ params: { operationSlug } }) => operationSlug,
  component: Squads,
});

function Squads() {
  const operationSlug = Route.useLoaderData();
  const { store } = useStore();
  const operation = store.useQuery(operation$(operationSlug));

  return (
    <>
      <Header
        breadcrumbs={[
          { label: "Einsätze", href: "/einsaetze" },
          { label: operationName(operation), href: "/einsatz/$operationSlug" },
        ]}
        tabs={[
          { label: "Einsatz", href: "/einsatz/$operationSlug" },
          { label: "Überwachung", href: "/einsatz/$operationSlug/ueberwachung" },
          { label: "Export", href: "/einsatz/$operationSlug/export" },
        ]}
        center={<OperationAlerts operation={operation} />}
      >
        <OperationRadioGroup operation={operation} />
      </Header>
      {operation.rulesPossiblyStale && <RulesWarning />}
      <Main>
        <OperationSquads
          operationId={operation.id}
          readOnly={!!operation.completedAt}
        />
      </Main>
    </>
  );
}
