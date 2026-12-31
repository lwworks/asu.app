import { Header } from "@/components/layout/header";
import { Main } from "@/components/layout/main";
import { MAIN_TABS } from "@/components/layout/main-tabs";
import { NewOperation } from "@/components/operation/new";
import { OperationsOverview } from "@/components/operation/overview";

export const Route = createFileRoute({
  component: Index,
});

function Index() {
  return (
    <>
      <Header tabs={MAIN_TABS} stackOnMobile />
      <Main className="max-lg:h-auto">
        <div className="flex flex-col gap-6 p-4 lg:h-full lg:flex-row lg:gap-8 lg:p-8">
          <NewOperation className="w-full lg:w-128 lg:shrink-0" />
          <OperationsOverview className="h-96 min-w-0 lg:h-full lg:flex-1" />
        </div>
      </Main>
    </>
  );
}
