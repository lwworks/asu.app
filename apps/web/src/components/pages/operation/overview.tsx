import { Main } from "@/components/layout/main";
import { OperationEventLog } from "@/components/operation/overview/event-log";
import { OperationDetails } from "@/components/operation/overview/operation-details";
import { OperationNotes } from "@/components/operation/overview/notes";
import { OperationStats } from "@/components/operation/overview/stats";
import type { Operation } from "@/livestore/schema/operation";

export const OperationOverviewPage = ({
  operation,
}: {
  operation: Operation;
}) => {
  return (
    <Main className="p-8 flex gap-8">
      <div className="flex-1 flex flex-col gap-8 min-w-0 overflow-y-auto">
        <OperationStats operation={operation} />
        <OperationNotes operationId={operation.id} />
        <OperationDetails operation={operation} />
      </div>
      <div className="w-96 shrink-0">
        <OperationEventLog operation={operation} />
      </div>
    </Main>
  );
};
