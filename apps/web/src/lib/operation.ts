import type { Operation } from "@/livestore/schema/operation";

/** Fallback for operations started without a description. */
export const UNNAMED_OPERATION = "Ohne Bezeichnung";

export const operationName = (operation: Pick<Operation, "description">) =>
  operation.description.trim() || UNNAMED_OPERATION;

/**
 * Einsatzbeginn. May lie before `createdAt` (e.g. the alarm time); the log
 * keeps using `createdAt`, when the operation was actually created.
 */
export const operationStart = (
  operation: Pick<Operation, "createdAt" | "startedAt">
) => operation.startedAt ?? operation.createdAt;
