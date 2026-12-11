import type { Operation } from "@/livestore/schema/operation";
import { RadioTowerIcon } from "lucide-react";

/**
 * Current radio group (Rufgruppe) of an operation, shown in the header.
 * Edited in the operation details.
 */
export const OperationRadioGroup = ({
  operation,
}: {
  operation: Operation;
}) => {
  if (!operation.radioGroup) return null;
  return (
    <div className="mr-4 flex items-center gap-2 text-sm" title="Rufgruppe">
      <RadioTowerIcon className="size-4 text-highlight" />
      <span className="max-w-40 truncate font-semibold text-foreground">
        {operation.radioGroup}
      </span>
    </div>
  );
};
