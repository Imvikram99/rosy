import { getFailureDashboard } from "../src/recovery/recovery-service";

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
  const limit = parsePositiveInteger(readArg("--limit"));

  const report = await getFailureDashboard({
    workspaceId,
    limit,
  });

  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
