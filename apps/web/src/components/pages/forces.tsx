import { ImportForces } from "@/components/forces/import";
import { ForcesTable } from "@/components/forces/table";
import { Header } from "@/components/layout/header";
import { Main } from "@/components/layout/main";
import { MAIN_TABS } from "@/components/layout/main-tabs";
import { useOrg } from "@/context/org";

export const ForcesPage = () => {
  const { currentOrg } = useOrg();
  const isAdmin = currentOrg?.role === "admin";
  return (
    <>
      <Header
        tabs={MAIN_TABS}
      />
      <Main className="p-8 flex items-stretch gap-8">
        <ForcesTable isAdmin={isAdmin} />
        {isAdmin && (
          <div className="w-128 shrink-0">
            <ImportForces />
          </div>
        )}
      </Main>
    </>
  );
};
