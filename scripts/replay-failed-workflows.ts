import { replayFailedWorkflows } from "../src/recovery/recovery-service";

function readFlag(name: string): boolean {
  return process.argv.includes(name);
}

function readArg(name: string): string | undefined {
  const index = process.argv.indexOf(name);

  if (index < 0) {
    return undefined;
  }

  return process.argv[index + 1];
}

function parsePositiveInteger(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive integer but received: ${value}`);
  }

  return parsed;
}

async function main(): Promise<void> {
  const workspaceId = readArg("--workspace-id");
  const actorId = readArg("--actor-id") ?? "recovery-cli";
  const dryRun = readFlag("--dry-run");
  const limit = parsePositiveInteger(readArg("--limit"));

  const idsArg = readArg("--conversation-ids");
  const conversationItemIds = idsArg
    ? idsArg
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    : undefined;

  const result = await replayFailedWorkflows({
    workspaceId,
    conversationItemIds,
    limit,
    dryRun,
    actorId,
  });

  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
