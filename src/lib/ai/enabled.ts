import "server-only";

export function isAIEnabled(): boolean {
  const configured = process.env.AI_ENABLED;

  if (configured !== undefined) {
    return configured.trim().toLowerCase() === "true";
  }

  return (
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test"
  );
}
