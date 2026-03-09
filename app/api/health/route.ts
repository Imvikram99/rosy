import { NextResponse } from "next/server";

import { runHealthChecks } from "@/health/health-service";
import { withRequestContext } from "@/lib/request-context";

export async function GET(request: Request): Promise<NextResponse> {
  return withRequestContext(request, "GET /api/health", async () => {
    const report = await runHealthChecks();
    const statusCode = report.status === "down" ? 503 : 200;

    return NextResponse.json(report, {
      status: statusCode,
    });
  });
}
