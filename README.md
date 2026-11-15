# Risk Radar — Global Meteorology & Multi-Hazard Telemetry
**Revision 1.0** · © QukLab.Studio · By CLaw

Risk Radar is a real-time situational awareness application visualizing global meteorology, air quality indices, and live multi-hazard alerts (USGS earthquakes, GDACS humanitarian alerts, NASA EONET wildfires, Open-Meteo atmospheric telemetry).

---

## Option A: Free Public Website Link via GitHub & Netlify (Zero CMD / Zero Node.js Needed!)

You can publish Risk Radar to a free `https://` website link entirely inside your web browser without installing Node.js or opening Command Prompt on your PC.

### Step 1 — Upload Your Files to GitHub (in Browser)
1. Extract your downloaded `.zip` file on your PC (**Right-click → Extract All...** → e.g. `C:\RiskRadar`). *(Important: Do **not** upload `node_modules` if you ran it locally earlier — upload only the extracted project files.)*
2. Sign in to [https://github.com/](https://github.com/) and click the **`+`** icon (top-right) → **New repository**.
3. Give it a name (e.g., `risk-radar`), leave it Public (or Private for Netlify), and click **Create repository**.
4. On the next screen, click **`uploading an existing file`**, drag and drop all files/folders from inside your extracted `RiskRadar` folder into the browser window, and click **Commit changes**.
   *(Tip: You can also click the GitHub export icon directly inside Google AI Studio's top bar to push to GitHub in one click!)*

### Step 2A — Get a Free Netlify Link (`*.netlify.app`) — Recommended
1. Go to [https://app.netlify.com/](https://app.netlify.com/) and sign up / log in with your **GitHub** account.
2. Click **Add new site** → **Import an existing project** → **GitHub**.
3. Select your **`risk-radar`** repository and click **Deploy** (all build settings and serverless live-feed functions are already pre-configured in `netlify.toml` and `.npmrc`!).
4. In ~1–2 minutes, Netlify gives you a live link such as `https://your-site-name.netlify.app`.

### Step 2B — Or Get a Free GitHub Pages Link (`*.github.io`)
1. Open your repository on GitHub → click **Settings** (top tab) → click **Pages** (left sidebar).
2. Under **Build and deployment → Source**, change *Deploy from a branch* to **`GitHub Actions`**.
3. Go to the **Actions** tab, select **Deploy Risk Radar to GitHub Pages**, and click **Run workflow** (it also runs automatically on every future push).
4. Once green (~1–2 minutes), your live link appears as `https://<your-username>.github.io/<repo-name>/`.

### Step 3 — Authorize Your New Website Domain in Firebase (30 Seconds)
So Google Sign-In works on your new public link:
1. Open [Firebase Authentication Settings](https://console.firebase.google.com/project/outstanding-form-l6lcq/authentication/settings).
2. Under **Authorized domains**, click **Add domain**.
3. Paste just the domain name — e.g. `your-site-name.netlify.app` or `<your-username>.github.io` (without `https://` or slashes) — and click **Add**.

---

## Option B: Run Locally on Your Windows 11 PC

### 1. Extract the Downloaded `.zip` File
1. Right-click the downloaded `.zip` file in File Explorer and click **`Extract All...`** (do **not** click *Open*).
2. Set the destination folder to **`C:\RiskRadar`** and click **Extract**.

### 2. Launch Locally
- **One-Click Launcher:** Install **Node.js LTS** from [https://nodejs.org/](https://nodejs.org/), open `C:\RiskRadar`, and double-click **`start.bat`**. (If SmartScreen appears, click **More info → Run anyway**). Also ensure `localhost` is added under Firebase **Authorized domains**.
- **Or via PowerShell:**
  ```powershell
  cd C:\RiskRadar
  npm.cmd install --legacy-peer-deps
  npm.cmd run dev
  ```
  Then open [http://localhost:3000](http://localhost:3000).

---

## Contact & Credits

- **Developer:** CLaw
- **Studio / Copyright:** QukLab.Studio
- **Email:** [quklab.studio@gmail.com](mailto:quklab.studio@gmail.com)
- **Version:** Revision 1.0
- **Credits & Acknowledgements:** Special credits to Google and all contributors of open mapping and public scientific data (MapLibre GL JS, Deck.gl, OpenFreeMap, OpenStreetMap contributors, USGS Earthquake Hazards Program, GDACS, NASA EONET, and Open-Meteo).
