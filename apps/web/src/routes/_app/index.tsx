import { Header } from "@/components/layout/header";
import { Main } from "@/components/layout/main";
import { FirstStepsChecklist } from "@/components/onboarding/first-steps";
import { NewOperation } from "@/components/operation/new";
import { OperationsOverview } from "@/components/operation/overview";

export const Route = createFileRoute({
  component: Index,
});

function Index() {
  return (
    <>
      <Header
        tabs={[
          { label: "Einsätze", href: "/" },
          { label: "Personal", href: "/personal" },
          { label: "Einstellungen", href: "/einstellungen" },
        ]}
      />
      <Main>
        <div className="h-full flex gap-8 p-8 items-stretch">
          <NewOperation className="h-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-8">
            <FirstStepsChecklist />
            <OperationsOverview className="min-h-0 w-full flex-1" />
          </div>
        </div>
      </Main>
    </>
  );
}
