import { createFileRoute } from "@tanstack/react-router";
async function worker(request: Request) {
  const { handleDbdWorker } = await import("@/lib/financials/dbd-worker-handler.server");
  return handleDbdWorker(request);
}
export const Route = createFileRoute("/api/public/dbd-queue-worker")({
  server: {
    handlers: {
      POST: ({ request }) => worker(request),
      GET: ({ request }) => worker(request),
      HEAD: ({ request }) => worker(request),
      PUT: ({ request }) => worker(request),
      PATCH: ({ request }) => worker(request),
      DELETE: ({ request }) => worker(request),
      OPTIONS: ({ request }) => worker(request),
    },
  },
});
