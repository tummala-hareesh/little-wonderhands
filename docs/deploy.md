# 🚀 Deploy

**Merge a pull request into `main`. That's it.** The tests run, and only if they pass does the site go live.

```mermaid
flowchart LR
  PR["🔀 Pull request"] --> T1["✅ Tests"] --> M["🟣 Merge to main"] --> T2["✅ Tests again"]
  T2 --> P["🌐 GitHub Pages"]
  T2 --> V["▲ Vercel"]
```

| | GitHub Pages | Vercel |
|---|---|---|
| **Status** | ✅ Backup copy at [tummala-hareesh.github.io/little-wonderhands](https://tummala-hareesh.github.io/little-wonderhands/) | ✅ **Main address:** [little-wonderhands.vercel.app](https://little-wonderhands.vercel.app/) |
| **Deployed by** | `pages-build` and `deploy` jobs | `vercel` job, which asks Vercel to build `main` |
| **Settings** | `.github/workflows/test.yml` | `vercel.json` |

Both publish exactly the same files: the ones `tools/build-site.sh` picks. Pull requests never deploy.

## ▲ How Vercel was set up (done 2026-12-23)

Only needed again if the project or its hook is ever deleted. `vercel.json` must be on `main`.

1. **Import the repository.** In Vercel: *Add New → Project*, then pick `little-wonderhands`. Leave the build settings alone:
   `vercel.json` has them.
2. **Create a Deploy Hook.** In the project: *Settings → Git → Deploy Hooks*. Name it `github-actions`, branch `main`. Copy the
   address.
3. **Give it to GitHub.** Run this and paste the address when asked:
   ```bash
   gh secret set VERCEL_DEPLOY_HOOK_URL --repo tummala-hareesh/little-wonderhands
   ```
4. **Try it.** On GitHub: *Actions → Tests → Run workflow* on `main`. The `vercel` job should say `PENDING`, and a new
   deployment should appear in Vercel.

> 🔑 Treat the address like a password: anyone who has it can start a deploy. If it leaks, delete the hook in Vercel and make
> a new one.

Without the secret from step 3, the `vercel` job skips itself and stays green.

## 🤔 Why a Deploy Hook?

The site is over 250 MB, nearly all voice clips. Uploading it from GitHub would break Vercel's
[100 MB limit](https://vercel.com/docs/limits#static-file-uploads) for the free plan. With a
[Deploy Hook](https://vercel.com/docs/deploy-hooks), Vercel fetches the code itself, so that limit doesn't apply.
Vercel's own automatic deploys are off in `vercel.json`, so nothing skips the tests.

## 🔒 Keep our promises

Leave **Web Analytics** and **Speed Insights** off in Vercel. We promise families no tracking.

## 🩹 If something goes wrong

| You see | Do this |
|---|---|
| `vercel` job: "not set up yet" | Do step 3 |
| `vercel` job: "did not accept the deploy" | The hook was deleted or pasted wrong. Repeat steps 2 and 3 |
| Job is green but nothing new in Vercel | In Vercel, check the hook's branch is `main`, and look at the project's Git settings |
| The new version is bad | Vercel: *Deployments → ⋯ → Instant Rollback*. Then revert the pull request, which also fixes GitHub Pages |
| Pages deploy failed | Start a fresh run with *Run workflow*. Don't re-run the failed job |
