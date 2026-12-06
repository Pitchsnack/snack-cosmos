import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** No bearer key, request body, headers or scraping response is ever written to logs. */
export async function handleDbdWorker(request: Request) {
  const denied = await authenticateCronRequest(request);
  if (denied || request.method !== "POST") {
    console.warn("[register-worker] Refused unauthorised or unsupported request");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("dbd_call_logs")
      .insert({ status_code: denied?.status ?? 405, error_text: "Worker request refused" });
    return denied ?? new Response("Method not allowed", { status: 405 });
  }
  // The managed scheduler sends an empty object; arbitrary jobs/pages cannot be chosen by callers.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return refusedBody();
  }
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length)
    return refusedBody();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { runDbdQueuePage } = await import("./dbd-background-queue.server");
  return Response.json(
    await runDbdQueuePage(
      supabaseAdmin as unknown as import("./dbd-background-queue.server").QueueClient,
    ),
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}

async function refusedBody() {
  console.warn("[register-worker] Refused invalid scheduler request");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("dbd_call_logs")
    .insert({ status_code: 400, error_text: "Invalid worker request refused" });
  return new Response("Invalid request", { status: 400 });
}
