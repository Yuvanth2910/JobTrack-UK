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

const usageDate = new Date().toISOString().slice(0, 10);

let userId;
let passed = 0;

async function run() {
  console.log("\n=== AI CONCURRENT REQUEST TEST ===\n");

  const { data, error } =
    await supabase.auth.admin.createUser({
      email: `ai-concurrency-${randomUUID()}@example.com`,
      password: randomUUID() + "Aa1!",
      email_confirm: true,
    });

  if (error || !data.user) {
    throw new Error(
      `Test user creation failed: ${error?.code ?? "unknown"}`
    );
  }

  userId = data.user.id;

  console.log("PASS: Temporary test user created");

  const startedAt = Date.now();

  const responses = await Promise.all(
    Array.from({ length: 30 }, () =>
      supabase.rpc("reserve_ai_request", {
        p_user_id: userId,
      })
    )
  );

  const duration = Date.now() - startedAt;

  const errors = responses.filter(
    (response) => response.error
  );

  assert.equal(errors.length, 0);

  console.log("PASS 1: All database requests completed");
  passed++;

  const results = responses.map(
    (response) => response.data?.[0]
  );

  assert.equal(
    results.every(
      (result) =>
        result &&
        typeof result.allowed === "boolean"
    ),
    true
  );

  console.log("PASS 2: All response structures valid");
  passed++;

  const allowed = results.filter(
    (result) => result.allowed === true
  );

  const denied = results.filter(
    (result) => result.allowed === false
  );

  console.log("\nConcurrent requests:", results.length);
  console.log("Accepted requests:", allowed.length);
  console.log("Rejected requests:", denied.length);
  console.log("Duration:", duration, "ms\n");

  assert.equal(allowed.length, 20);

  console.log("PASS 3: Exactly 20 requests accepted");
  passed++;

  assert.equal(denied.length, 10);

  console.log("PASS 4: Exactly 10 requests rejected");
  passed++;

  assert.equal(
    denied.every(
      (result) => result.reason === "USER_LIMIT"
    ),
    true
  );

  console.log("PASS 5: Correct rejection reasons");
  passed++;

  const remaining = allowed
    .map((result) => result.remaining)
    .sort((a, b) => a - b);

  assert.deepEqual(
    remaining,
    Array.from({ length: 20 }, (_, i) => i)
  );

  console.log("PASS 6: No duplicate usage reservations");
  passed++;

  const { data: usage, error: usageError } =
    await supabase
      .from("ai_usage")
      .select("request_count")
      .eq("user_id", userId)
      .eq("usage_date", usageDate)
      .single();

  assert.equal(usageError, null);
  assert.equal(usage.request_count, 20);

  console.log("PASS 7: Database counter equals 20");
  passed++;

  const finalRequest = await supabase.rpc(
    "reserve_ai_request",
    {
      p_user_id: userId,
    }
  );

  assert.equal(finalRequest.error, null);
  assert.equal(finalRequest.data?.[0]?.allowed, false);
  assert.equal(
    finalRequest.data?.[0]?.reason,
    "USER_LIMIT"
  );

  console.log("PASS 8: Further requests remain blocked");
  passed++;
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
  if (userId) {
    const { error } =
      await supabase.auth.admin.deleteUser(userId);

    if (error) {
      console.error("FAIL: Temporary user cleanup failed");
      process.exitCode = 1;
    } else {
      console.log("PASS: Temporary user removed");
    }
  }

  console.log(`\nCONCURRENCY TESTS: ${passed}/8 PASSED`);
}
