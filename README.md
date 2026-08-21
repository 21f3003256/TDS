# release-gate

Deterministic policy service for `POST /release-gate`.

## Files

- `worker.js` — Cloudflare Worker handling `POST /release-gate`, plus the
  exported `validate()` policy function.
- `wrangler.toml` — Cloudflare Workers deploy config.
- `test/release-gate.test.js` — unit tests covering every violation code,
  each independently and in combination.
- `.github/workflows/release-gate.yml` — CI workflow, runs on push to `main`.

## Setup steps (do these yourself)

1. **Create a public GitHub repo** and push all files in this bundle
   (including the `.github/workflows/release-gate.yml` file — keep that
   exact path).
2. Confirm the workflow name in the file is exactly `TDS GA7 Release Gate`
   and the step name is exactly
   `TDS identity: 21f3003256@ds.study.iitm.ac.in` — both are required
   verbatim by the grader. Do not rename them.
3. Push to `main`. The workflow will run automatically and must go green.
4. **Deploy the Worker**:
   ```
   npm install -g wrangler
   wrangler login
   wrangler deploy
   ```
   This gives you a `https://release-gate.<your-subdomain>.workers.dev` URL.
   Confirm `POST https://<that-url>/release-gate` with a JSON body returns
   `{"decision": "...", "violations": [...]}`.
5. Submit:
   - `serviceUrl`: the deployed Worker URL (root, e.g.
     `https://release-gate.<subdomain>.workers.dev`)
   - `workflowUrl`: the **workflow page** URL, i.e.
     `https://github.com/<OWNER>/<REPO>/actions/workflows/release-gate.yml`
     (note: `actions`, not `action`, in the path — that's the correct
     GitHub URL segment).

## Policy summary

See `worker.js` for the authoritative logic; `test/release-gate.test.js`
exercises every rule and several combined-failure payloads and can be run
locally with `node test/release-gate.test.js`.
