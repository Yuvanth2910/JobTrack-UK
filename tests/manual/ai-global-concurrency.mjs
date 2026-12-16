import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!url || !secret) {
  throw new Error("Missing Supabase configuration");
}

const supabase = createClient(url, secret, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

const users = [];
const usageDate = new Date().toISOString().slice(0, 10);

let passed = 0;

function pass(message) {
  passed++;
  console.log(`PASS ${passed}: ${message}`);
}

async function run() {
  console.log("\n=== GLOBAL AI CONCURRENCY TEST ===\n");

  // Create five temporary test users.

  for (let i = 0; i < 5; i++) {
    const { data, error } =
      await supabase.auth.admin.createUser({
        email:
          `ai-global-test-${randomUUID()}@example.com`,
        password: randomUUID() + "Aa1!",
        email_confirm: true,
      });

    if (error || !data.user) {
      throw new Error(
        `Test user creation failed: ${error?.code ?? "unknown"}`
      );
    }

    users.push(data.user.id);
  }

  pass("Five temporary test users created");

  // Each user submits 15 requests.
  // Total: 75 requests across five users.

  const startedAt = Date.now();

  const requests = users.flatMap((userId) =>
    Array.from({ length: 15 }, () =>
      supabase.rpc("reserve_ai_request", {
        p_user_id: userId,
      })
    )
  );

  const responses = await Promise.allSettled(requests);

  const duration = Date.now() - startedAt;

  assert.equal(responses.length, 75);

  assert.equal(
    responses.every(
      (response) =>
        response.status === "fulfilled" &&
        !response.value.error
    ),
    true
  );

  pass("All 75 database requests completed");

  const results = responses.map(
    (response) => response.value.data?.[0]
  );

  assert.equal(
    results.every(
      (result) =>
        result &&
        typeof result.allowed === "boolean"
    ),
    true
  );

  pass("All response structures valid");

  const allowed = results.filter(
    (result) => result.allowed === true
  );

  const denied = results.filter(
    (result) => result.allowed === false
  );

  console.log("\nTotal requests:", results.length);
  console.log("Accepted:", allowed.length);
  console.log("Rejected:", denied.length);
  console.log("Duration:", duration, "ms\n");

  assert.equal(allowed.length, 50);

  pass("Exactly 50 global requests accepted");

  assert.equal(denied.length, 25);

  pass("Exactly 25 excess requests rejected");

  assert.equal(
    denied.every(
      (result) => result.reason === "GLOBAL_LIMIT"
    ),
    true
  );

  pass("All rejection reasons are GLOBAL_LIMIT");

  const { data: usage, error: usageError } =
    await supabase
      .from("ai_usage")
      .select("user_id, request_count")
      .in("user_id", users)
      .eq("usage_date", usageDate);

  assert.equal(usageError, null);

  const totalUsage = usage.reduce(
    (total, row) => total + row.request_count,
    0
  );

  assert.equal(totalUsage, 50);

  pass("Combined individual counters equal 50");

  assert.equal(
    usage.every(
      (row) => row.request_count <= 15
    ),
    true
  );

  pass("No individual counter exceeds submitted requests");

  const finalResponses = await Promise.all(
    users.map((userId) =>
      supabase.rpc("reserve_ai_request", {
        p_user_id: userId,
      })
    )
  );

  assert.equal(
    finalResponses.every(
      (response) =>
        !response.error &&
        response.data?.[0]?.allowed === false &&
        response.data?.[0]?.reason === "GLOBAL_LIMIT"
    ),
    true
  );

  pass("All further requests remain blocked");
}

try {
  await run();
} catch (error) {
  console.error(
    "FAIL:",
    error instanceof Error
      ? error.message
      : "Unexpected test error"
  );

  process.exitCode = 1;
} finally {
  let removed = 0;

  for (const userId of users) {
    try {
      const { error } =
        await supabase.auth.admin.deleteUser(userId);

      if (error) {
        process.exitCode = 1;
        console.error("FAIL: Test user cleanup failed");
      } else {
        removed++;
      }
    } catch {
      process.exitCode = 1;
      console.error("FAIL: Test user cleanup failed");
    }
  }

  console.log(
    `Temporary users removed: ${removed}/${users.length}`
  );

  console.log(
    `\nGLOBAL CONCURRENCY TESTS: ${passed}/9 PASSED`
  );
}
