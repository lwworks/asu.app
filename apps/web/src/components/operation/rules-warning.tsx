export function RulesWarning() {
  return (
    <p
      role="status"
      className="bg-highlight/15 text-foreground border-l-4 border-highlight px-4 py-2 text-sm font-medium"
    >
      Die zuletzt bestätigten Überwachungsregeln sind möglicherweise veraltet.
    </p>
  );
}
