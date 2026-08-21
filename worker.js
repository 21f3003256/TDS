// release-gate Cloudflare Worker
// POST /release-gate -> { decision: "promote"|"block", violations: [...] }

const SHA_RE = /^[0-9a-f]{40}$/;

function validate(body) {
  const violations = [];

  const target = body && body.target;
  const event = body && body.event;
  const ref = body && body.ref;
  const workflow = (body && body.workflow) || {};
  const image = (body && body.image) || {};
  const perms = workflow.permissions || {};

  // --- Permissions: exactly least-privilege, no extra keys ---
  const permKeys = Object.keys(perms);
  const permsOk =
    permKeys.length === 3 &&
    perms.contents === "read" &&
    perms.packages === "write" &&
    perms["id-token"] === "none";
  if (!permsOk) violations.push("EXCESS_PERMISSION");

  // --- PR trigger safety ---
  if (workflow.trigger === "pull_request_target") {
    violations.push("UNSAFE_PR_TRIGGER");
  }

  // --- Test completeness (applies regardless of trigger) ---
  if (
    workflow.testsPassed !== true ||
    workflow.matrixComplete !== true ||
    workflow.failFast !== false
  ) {
    violations.push("TESTS_INCOMPLETE");
  }

  // --- Action pinning ---
  const actions = Array.isArray(workflow.actions) ? workflow.actions : [];
  const hasMutable = actions.some((a) => {
    if (!a) return true;
    if (a.owner === "actions") return false; // first-party: tag allowed
    return !SHA_RE.test(String(a.ref || ""));
  });
  if (hasMutable) violations.push("MUTABLE_ACTION");

  // --- Image hardening ---
  if (image.multiStage !== true) violations.push("SINGLE_STAGE_IMAGE");
  if (image.runsAsRoot !== false) violations.push("ROOT_RUNTIME");
  if (!(image.secretMode === "none" || image.secretMode === "buildkit")) {
    violations.push("SECRET_IN_LAYER");
  }
  if (image.criticalVulnerabilities !== 0) violations.push("CRITICAL_CVE");
  if (image.digestPinned !== true) violations.push("UNPINNED_IMAGE");

  // --- Production-only requirements ---
  if (target === "production") {
    if (!(event === "push" && ref === "refs/heads/main")) {
      violations.push("INVALID_PRODUCTION_REF");
    }
    if (workflow.environmentApproval !== true) {
      violations.push("APPROVAL_REQUIRED");
    }
  }

  return violations;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname !== "/release-gate") {
      return new Response("Not Found", { status: 404 });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return new Response(
        JSON.stringify({ decision: "block", violations: ["INVALID_REQUEST"] }),
        { status: 400, headers: { "content-type": "application/json" } }
      );
    }

    const violations = validate(body);
    const decision = violations.length === 0 ? "promote" : "block";

    return new Response(JSON.stringify({ decision, violations }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  },
};

// Exported for the local test harness (Workers runtime ignores this export)
export { validate };
