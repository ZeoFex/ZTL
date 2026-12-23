import type { Instrumentation } from "next";

/** Every server error (pages, API routes, server actions) goes to the ZeoFex Workspace as an incident. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportIncident, errorReport, isPaymentPath } = await import("./lib/monitoring/zeofex-monitor");
  const path = request.path.split("?")[0];
  await reportIncident(
    errorReport(err, {
      url: path,
      category: isPaymentPath(path) ? "PAYMENT" : "GENERAL",
      data: { method: request.method, route: context.routePath, type: context.routeType, digest: (err as { digest?: string }).digest },
    }),
  );
};
