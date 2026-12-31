# ASR Atlas | అల్లూరి ప్రగతి పటం

Local pilot built from the supplied partial brief. Use Node 24 and Chrome. Run npm ci and npm run dev for an isolated demo at http://127.0.0.1:4173. All demo metrics, timelines, terrain, locations and work records are illustrative test fixtures. A single marker represents a sample project per illustrative site. The demo has no connection to the operational database. Do not load official information into the demo.

## Restricted local pilot

Run npm run build. Provision each local account in PowerShell using a separate password of at least 12 characters. Repeating the command replaces that account. Restart after changes to clear sessions.

```powershell
$env:ATLAS_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host -AsSecureString 'Password')).Password
node server.mjs user operator "Data Administrator"
Remove-Item Env:ATLAS_PASSWORD
npm start
```

Open http://127.0.0.1:4174. Additional roles are District Administrator, Engineering Assistant, AE / AEE and DEE / EE. Sessions last up to eight hours. Use a trusted dedicated browser for field testing. Offline access stores assignments and photos in browser storage. Sign out online after syncing. Unsynced records remain on the device until acknowledged.

## Data conventions

Data admin accepts CSV with headers, XLSX first sheet or GeoJSON FeatureCollection. Supply a source reference. Each record requires id (unique text across kinds), name, mandal and kind. Supported kinds are Project, Village, Asset, Road, Boundary and Incident. Project status must be Proposed, Sanctioned, Ongoing, Delayed, Completed, On Hold or Cancelled.

Use optional columns department, category, year, grant, panchayat, officer, contractor, village (linked Village ID), assigned (engineer login), budget, released, spent, pending (amounts in rupees), progress (0–100), issue, inspection (ISO timestamp), awaiting (true/false). Omit unknown values. Use verified=true only for approved WGS84 lat and lng or verified GeoJSON. Omit unverified positions to retain records under Location Missing. Set motorable explicitly for roads and villages where known. Distances use straight-line nearest points on authorised motorable road lines. Basemap tiles are contextual and excluded from offline caching. Initial map viewport uses [Paderu](https://en.wikipedia.org/wiki/Paderu). Follow the [tile policy](https://operations.osmfoundation.org/policies/tiles/) before hosting.

## Review and optional advisory

Engineers submit weekly photos from the live camera. The 30 m warning is advisory. AE / AEE accepts progress explicitly. Correct records feedback and requires a new submission. A photo cannot change status or authorise payment. After documented authorisation only, configure server environment VISION_AUTHORIZED=yes, VISION_MODEL, VISION_TOKEN and VISION_URL for an approved HTTPS chat completions endpoint supporting image inputs and structured JSON. Comparison transmits both images on reviewer request. Without this, use manual review. Keep secrets outside the project.

## Verification and limitations

Run npm test for isolated API tests. With the demo running, npm run browser checks desktop and mobile in installed Chrome and writes screenshots. npm run build builds dist. Node SQLite was used because Python was unavailable and no external database was provisioned. This is a loopback pilot. Before public deployment obtain the handbook, verify schemas and authorisations, provision PostGIS, private storage and row policies, migrate local sessions and records, secure device caches, add independent security review, backups, TLS and load tests. Set HTTPS=1 behind a trusted TLS proxy. Large images currently travel inside JSON. Large imports and district-scale image archives need pagination and separate object storage. Full Telugu coverage, clustering, detailed departmental reporting, per-record conflict reconciliation, image quality validation independent of the model and physical Android offline/camera/GPS tests remain outstanding. No AI service or district data was used for testing.
