import { validate } from "../worker.js";

let passed = 0;
let failed = 0;

function sameSet(a, b) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function check(name, payload, expected) {
  const result = validate(payload);
  if (sameSet(result, expected)) {
    passed++;
    console.log(`PASS  ${name}`);
  } else {
    failed++;
    console.error(
      `FAIL  ${name}\n      expected: [${expected.join(", ")}]\n      got:      [${result.join(", ")}]`
    );
  }
}

const SHA = "a".repeat(40);

function basePreview(overrides = {}) {
  return {
    target: "preview",
    event: "pull_request",
    ref: "refs/heads/feature-x",
    workflow: {
      trigger: "pull_request",
      permissions: { contents: "read", packages: "write", "id-token": "none" },
      testsPassed: true,
      matrixComplete: true,
      failFast: false,
      actions: [
        { owner: "actions", name: "checkout", ref: "v4" },
        { owner: "someorg", name: "someaction", ref: SHA },
      ],
      ...overrides.workflow,
    },
    image: {
      multiStage: true,
      runsAsRoot: false,
      secretMode: "buildkit",
      criticalVulnerabilities: 0,
      digestPinned: true,
      ...overrides.image,
    },
    ...overrides.top,
  };
}

function baseProduction(overrides = {}) {
  const p = basePreview({
    ...overrides,
    top: { event: "push", ref: "refs/heads/main", ...overrides.top },
    workflow: { trigger: "push", environmentApproval: true, ...overrides.workflow },
  });
  p.target = "production";
  return p;
}

// --- Fully safe cases ---
check("safe preview -> promote", basePreview(), []);
check("safe production -> promote", baseProduction(), []);

// --- EXCESS_PERMISSION ---
check(
  "extra scope present",
  basePreview({ workflow: { permissions: { contents: "read", packages: "write", "id-token": "none", actions: "write" } } }),
  ["EXCESS_PERMISSION"]
);
check(
  "wrong value for contents",
  basePreview({ workflow: { permissions: { contents: "write", packages: "write", "id-token": "none" } } }),
  ["EXCESS_PERMISSION"]
);
check(
  "missing scope",
  basePreview({ workflow: { permissions: { contents: "read", packages: "write" } } }),
  ["EXCESS_PERMISSION"]
);

// --- UNSAFE_PR_TRIGGER ---
check(
  "pull_request_target trigger",
  basePreview({ workflow: { trigger: "pull_request_target" } }),
  ["UNSAFE_PR_TRIGGER"]
);

// --- TESTS_INCOMPLETE ---
check("tests not passed", basePreview({ workflow: { testsPassed: false } }), ["TESTS_INCOMPLETE"]);
check("matrix incomplete", basePreview({ workflow: { matrixComplete: false } }), ["TESTS_INCOMPLETE"]);
check("failFast true", basePreview({ workflow: { failFast: true } }), ["TESTS_INCOMPLETE"]);

// --- MUTABLE_ACTION ---
check(
  "third-party action on a tag, not SHA",
  basePreview({ workflow: { actions: [{ owner: "actions", name: "checkout", ref: "v4" }, { owner: "someorg", name: "someaction", ref: "v1.2.3" }] } }),
  ["MUTABLE_ACTION"]
);
check(
  "third-party action with uppercase SHA is rejected",
  basePreview({ workflow: { actions: [{ owner: "someorg", name: "someaction", ref: SHA.toUpperCase() }] } }),
  ["MUTABLE_ACTION"]
);
check(
  "actions-owned action on a tag is fine",
  basePreview({ workflow: { actions: [{ owner: "actions", name: "setup-node", ref: "v4" }] } }),
  []
);

// --- Image violations ---
check("single stage image", basePreview({ image: { multiStage: false } }), ["SINGLE_STAGE_IMAGE"]);
check("runs as root", basePreview({ image: { runsAsRoot: true } }), ["ROOT_RUNTIME"]);
check("secret via ARG", basePreview({ image: { secretMode: "arg" } }), ["SECRET_IN_LAYER"]);
check("secret via COPY", basePreview({ image: { secretMode: "copy" } }), ["SECRET_IN_LAYER"]);
check("secretMode none is fine", basePreview({ image: { secretMode: "none" } }), []);
check("critical CVEs present", basePreview({ image: { criticalVulnerabilities: 2 } }), ["CRITICAL_CVE"]);
check("not digest pinned", basePreview({ image: { digestPinned: false } }), ["UNPINNED_IMAGE"]);

// --- Production-only ---
check(
  "production without push to main",
  baseProduction({ top: { event: "pull_request", ref: "refs/heads/feature-x" } }),
  ["INVALID_PRODUCTION_REF"]
);
check(
  "production push but wrong branch",
  baseProduction({ top: { ref: "refs/heads/release" } }),
  ["INVALID_PRODUCTION_REF"]
);
check(
  "production missing environmentApproval",
  baseProduction({ workflow: { environmentApproval: false } }),
  ["APPROVAL_REQUIRED"]
);
check(
  "production missing environmentApproval field entirely",
  (() => {
    const p = baseProduction();
    delete p.workflow.environmentApproval;
    return p;
  })(),
  ["APPROVAL_REQUIRED"]
);

// --- Combined multi-failure case ---
check(
  "multiple simultaneous violations",
  basePreview({
    workflow: {
      permissions: { contents: "write", packages: "write", "id-token": "none" },
      trigger: "pull_request_target",
      testsPassed: false,
      actions: [{ owner: "someorg", name: "someaction", ref: "main" }],
    },
    image: { multiStage: false, runsAsRoot: true, secretMode: "arg", criticalVulnerabilities: 1, digestPinned: false },
  }),
  [
    "EXCESS_PERMISSION",
    "UNSAFE_PR_TRIGGER",
    "TESTS_INCOMPLETE",
    "MUTABLE_ACTION",
    "SINGLE_STAGE_IMAGE",
    "ROOT_RUNTIME",
    "SECRET_IN_LAYER",
    "CRITICAL_CVE",
    "UNPINNED_IMAGE",
  ]
);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
