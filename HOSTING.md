# Putting Data Path online (free)

Right now the app only runs on your laptop (`npm run dev`). Putting it online gives it a
web address, so you can open it on your **phone** too. It stays free, has no login, and
your progress still lives only in the browser you use.

> **Good to know:** every browser and website address keeps its own progress.
> Your laptop progress does **not** jump to your phone by itself.
> Use **Settings → 💾 Backup**: *Save backup* on one device, send the file to the other
> device (email it to yourself, WhatsApp, Google Drive…), then *Load backup* there.

You only need **one** of the options below. **Option A is the easiest.**

---

## Option A — Netlify Drop (easiest, about 5 minutes)

### 1. Build the app (on your laptop)

Open a terminal in the project folder and run:

```powershell
npm run build
```

This makes a folder called **`dist`** (about 15 MB). That folder *is* the whole website.

### 2. Upload it

1. Go to **https://app.netlify.com/drop** in your browser.
2. Drag the **`dist`** folder (the folder itself, not the files inside) onto the page.
3. Wait for the upload. Netlify shows a link like `https://something-random-123.netlify.app`.

### 3. Keep it (make a free account)

A site dropped without an account may not stay online for good. To keep it and be able to
update it later:

1. Click **"Claim"** / **"Sign up"** on the page Netlify shows after the upload.
2. Sign up for free yourself (GitHub, Google or email). The free plan is enough.
   Netlify says dropped projects can stay on the free plan as long as you like.
3. Optional: **Site configuration → Change site name** to get a nicer address,
   like `yourname-data-path.netlify.app` (if the name is free).

### 4. Open it on your phone

1. Open the link on your phone.
2. Add it to your home screen so it feels like an app:
   - **iPhone (Safari):** Share button → *Add to Home Screen*.
   - **Android (Chrome):** ⋮ menu → *Add to Home screen*.

### Updating later

After I change lessons or code, rebuild and upload again:

1. Run `npm run build`.
2. In Netlify, open your site → **Deploys** → drag the new `dist` folder onto the
   *"Drag and drop your site output folder here"* box.

The address stays the same. Your progress on the phone stays too, because it's saved
in the phone's browser, not on Netlify.

---

## Option B — Netlify connected to GitHub (automatic updates)

This is only worth it if you put the project on GitHub anyway.

1. Put the project in a GitHub repository (see Option C, steps 1–2).
2. In Netlify: **Add new site → Import an existing project → GitHub** → pick the repo.
3. Netlify reads `netlify.toml` from the project, so you don't need to fill in any
   settings: the build command is `npm run build` and the publish folder is `dist`.
4. Every time you push to GitHub, Netlify rebuilds the site by itself.

---

## Option C — GitHub Pages

Your site will be at `https://<your-github-name>.github.io/<repo-name>/`.
The project already contains the build script for this (`.github/workflows/deploy.yml`).

1. Make a free GitHub account yourself at https://github.com if you don't have one.
2. Create a **new repository** (e.g. `data-path`). It can be public or private
   (private Pages needs a paid plan, so choose **public** for free hosting).
3. Upload the project to it. With Git installed, in the project folder:

   ```powershell
   git init
   git add .
   git commit -m "Data Path"
   git branch -M main
   git remote add origin https://github.com/<your-github-name>/data-path.git
   git push -u origin main
   ```

   (`node_modules`, `dist` and `public/pyodide` are skipped on purpose; GitHub rebuilds them.)
4. On GitHub, open the repo → **Settings → Pages** → under *Build and deployment*,
   set **Source: GitHub Actions**.
5. Open the **Actions** tab → *"Deploy to GitHub Pages"* → **Run workflow**, and wait for it
   to turn green (2–3 minutes). The link appears there and under Settings → Pages.

Run it again whenever you want to update the site. (It runs only by hand, because the
main site is on Netlify. To deploy on every push instead, add `push: branches: [main]`
under `on:` in `deploy.yml`.)

---

## Questions you might have

**Does it cost anything?** No. Netlify's free plan and GitHub Pages are both free for a
small personal site like this.

**Is my progress uploaded anywhere?** No. There is no server and no database.
Progress is saved in your browser (`localStorage`). Only you can see it.

**Can other people open my link?** Yes, anyone with the link can open the app (Netlify and
GitHub Pages links are public). That's harmless: they only see the lessons, never your
progress, because that lives in *your* browser.

**Why is the first Python / pandas / ML exercise slow?** The first time, the browser
downloads Python (about 13 MB, from your own site) and, for pandas and ML lessons, the data
tools (pandas, numpy, scikit-learn) from the official Pyodide site `cdn.jsdelivr.net`. After
that, the browser keeps them, so the next time is quick.

**Does it work offline?** Only partly: things your browser already downloaded usually
keep working, but this isn't guaranteed. Proper offline mode can be added later if you want it.

**I cleared my browser data and my progress is gone!** Clearing site data deletes it.
That's why the 💾 Backup button exists: save a backup now and then.
