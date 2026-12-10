# Agri Buddy

Agri Buddy gives a grower a second offer to compare before selling a harvest. A farmer in Bayambang can post a crop, compare a dated farmgate benchmark, and agree on pickup directly with a buyer. The same market lets growers find equipment and discuss farm capital.

[Visit the landing page](https://phil-agribuddy.web.app/) · [Open the web market](https://phil-agribuddy.web.app/app/) · [Previous Android pilot](https://phil-agribuddy.web.app/download) · [GitHub Pages](https://gabmac222.github.io/phil-agribuddy/)

[Read the ten-slide pitch](https://phil-agribuddy.web.app/media/farmbook-pitch.pdf) · [Read the feature review](FEATURE-REVIEW.md)

## Scan on your phone

| Open the web app | Download the Android pilot |
| --- | --- |
| [<img src="qr/agri-buddy-web.png" width="160" alt="Web app QR code">](https://phil-agribuddy.web.app/app/) | [<img src="qr/agri-buddy-android.png" width="160" alt="Android APK QR code">](https://phil-agribuddy.web.app/download) |

## App owners

1. ENGR. SEAN GABRIEL A. MACAPAGAL
2. MR. JOHN VINCENT A. MISA
3. MR. ARVIN LOUISE C. BIASBAS

## Developed by

- JOHN VINCENT MISA
- ARVIN LOUISE BIASBAS

Agri Buddy is a mobile marketplace for Filipino farmers, buyers, suppliers, and investors. The browser app and Android APK use the same screens. Both can publish listings, compare dated farmgate prices, and negotiate in private conversations.

## Try the app

Build **AgriBuddy.apk** locally and install it on Android 8.0 or later. The website’s Android download links to the previous pilot. With Android platform tools and a USB-connected test device, run `adb install -r AgriBuddy.apk`. Android may ask you to allow installation from the app that opened the APK.

In **Market → Retail Place**, look for tingi items by product, stall, or pickup point. Use **Chat / Tawad** to arrange a purchase. Farmers and sellers can choose **Post retail item**, enter the stall, pickup point, stock and unit price, then review and publish. [Open Retail Place](https://phil-agribuddy.web.app/app/#retail)

On the **Details** step of any post, choose **Add photo** and pick a JPEG, PNG or WebP. You can replace or remove it before publishing. Agri Buddy shares one JPEG per listing, up to 640 pixels on its longest side and 48 KiB. On a market or retail listing, tap **View photo** to download it. In device-only practice, photos stay on that device.

Shared listings can include one uploaded MP4 or WebM clip up to 750 KiB. Choose **Upload a video** on the **Details** step and review the filename before posting. For a larger video, enter a YouTube, Vimeo, or direct HTTPS video link. The app loads uploaded clips when a member opens the player.

**Make a deal on Agri Buddy** is a 30-second market walkthrough available from the app and the landing page. Portrait and landscape cuts include English narration and captions. The video was recorded with two registered accounts on the local Firebase emulator. [Watch the app demo](https://phil-agribuddy.web.app/app/#film)

Choose **Sign in → Register** to post, message members, and negotiate deals across devices. Enter a display name, municipality, role, email and password, then open the verification link in your email. **Forgot password?** sends a recovery link. A guest who registers keeps the same market identity. Use the role pill at the top to choose Farmer, Logistics / Transporter, Buyer, Seller, Investor, or Observer / Student. **Profile & market connection** sets the name and municipality other members see. **My listings** lets you mark an offer unavailable or make it available again.

**Observer / Student** gives visitors a read-only view of the market and community, with access to prices, advisories, and tutorials.

To try a real exchange, use the APK on one device and a separate browser profile or another phone for the buyer. Choose **Shared Agri Buddy market** on both. Post a crop from the first device, open that listing on the second, and tap **Chat / Tawad**. Replies arrive in the seller’s **Chat** tab. Switching roles on one installation keeps the same account. Registered members can sign back in after clearing storage. A guest must register before clearing storage to retain access to their account.

The shared market starts empty and displays listings published by registered members. In Tawaran, open **Deal terms** to send an offer with quantity, total price, and pickup, delivery, or other terms. The other member can accept or decline. The sender can withdraw a pending offer. An accepted deal keeps the agreed terms in the conversation. Members arrange payment and fulfillment directly.

### Check official prices

Open **Market → Prices**. Choose **Farmgate** to see prices received by growers, or **Retail** to see prices paid by shoppers. Search by product, place or agency. Each result shows its peso price per kilogram, area, observation date or month, and original source. A listing with a comparable farmgate report opens the calculation behind its price badge. Older observations remain available in the directory. [Open Agri Buddy Prices](https://phil-agribuddy.web.app/app/#prices)

The pilot reads PSA OpenSTAT’s monthly farmgate tables for dry palay, tomato, long purple eggplant, red Creole onion, ube and live hogs. It covers national figures, Ilocos Region, Central Luzon, and Pangasinan when reported. The DA Ilocos regional price index supplies selected retail prices. Sources publish on their own schedules and may skip a commodity or area. [PSA farmgate tables](https://openstat.psa.gov.ph/PXWeb/pxweb/en/DB/DB__2M__NFG/) · [DA Ilocos Daily Price Index](https://ilocos.da.gov.ph/?page_id=10634)

The public GitHub Pages workflow checks both sources at **7:17 a.m. and 7:17 p.m. Philippine time** and can also be run manually. The app downloads one small public feed, and the APK includes a snapshot for offline use. If a source fails, the feed keeps its previously verified prices and shows the last successful check. The report date tells you when the price was observed. GitHub can delay scheduled runs or pause them after 60 days without repository activity. [Public price feed](https://gabmac222.github.io/phil-agribuddy/api/v1/prices.json) · [Refresh workflow and run history](https://github.com/Gabmac222/phil-agribuddy/actions/workflows/pages.yml) · [GitHub schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

When published observations change, the scheduled workflow archives the new snapshot in the repository for future offline builds. The file history records changes in price, reporting date and coverage. [Archived snapshots](https://github.com/Gabmac222/phil-agribuddy/commits/main/farmbook/price-snapshot.js)

For a local refresh, install Node.js 22 or later and Poppler (`pdftotext`), then run `npm run prices:refresh`. Run `npm run prices:test` for the parser and refresh tests. These commands use public sources without Firebase writes or AI calls.

### Post a buying request

Choose **Buyer → Post buying request** and enter “need bigas yung 60 per kilo.” Tap **Fill in request**. Agri Buddy fills in Bigas and ₱60/kg. Add the quantity and pickup municipality, review the request, then publish. Farmers can tap **Find crop buyers** to see it and open **Chat / Tawad**. Sellers can find requests for inputs and machines. Investors can find capital requests or post a funding offer with an amount, term and total interest rate.

Quick fill works on the phone using a bundled Taglish crop dictionary. Connected clients can refresh the dictionary from the [GitHub Pages crop API](https://gabmac222.github.io/phil-agribuddy/api/v1/crops.json). A public GET returns version 1 and a list of crop names and aliases. The typed request stays on the device during parsing. This feature requires no model account, secret key, or inference budget.

### Arrange and track farm hauling

Farmers can choose **Request hauling** from the market. In **Logistics / Transporter** mode, choose **Offer hauling**, **Find hauling requests**, or **Track deliveries**. Hauling listings show a pickup municipality and destination.

After a hauling deal is accepted in Tawaran, the transporter can record **Scheduled → Picked up → In transit → Delivered**. Both members see the latest milestone in the conversation. For a farmer's hauling request, the responder uses **Logistics / Transporter** mode to record progress. These are manual updates in the shared market.

### Check member rank or request Farm Pro

Open **Your account** for your member rank and the requirements for the next tier. **Rank & ratings** on a listing shows the owner's rank. Levels are Seedling, Community Grower (at least three ratings averaging 4.0), and Harvest Leader (at least ten ratings averaging 4.5). Ratings come from registered buyers with an accepted deal and count once per buyer.

Registered farmers can request **Farm Pro** in **Your account**. The optional plan provides a private summary of available and unavailable listings. The request is free. Before enabling access, agree on pricing and payment arrangements outside the app. An administrator can activate a request by setting `status` to `active` on the farmer's private `farmbookProPlans/{uid}` document. Basic marketplace features are free.

### Check a deal before replying

Open **Tulong sa deal** on a listing. For a buyer requesting 100 kg of bigas at ₱60/kg, the guide shows ₱6,000 at the posted rate. For livestock priced per kilogram but listed by head count, it keeps the posted facts separate until the weight is known. Funding offers show the posted amount and term. When contacting another member, tap a question, edit it in Tawaran, and press Send when ready.

Agri Buddy’s AI trading aide helps both parties clarify terms in plain Taglish. It selects two questions from a reviewed set for each of 15 trading situations. A grower responding to a buyer might ask about the required grade or whether a partial delivery works. All peso calculations use the listing on the phone. The model receives only the public guide catalog. Listing details, messages, and account information stay out of the model request.

The web app and APK include the ranked guide for offline use. On first opening the guide while connected, the app can fetch the [public guide snapshot](https://gabmac222.github.io/phil-agribuddy/api/v1/trade-guide.json) from GitHub Pages. Opening a listing or asking a question incurs no model charge.

With DeepSeek R1 installed in Ollama on a maintainer’s computer, these commands regenerate and test the shared rankings.

```sh
node scripts/generate-trade-guide.mjs --provider ollama --model deepseek-r1:8b
node --test scripts/trade-guide.test.cjs scripts/generate-trade-guide.test.mjs
```

Agri Buddy 0.4.1 bundles rankings from **DeepSeek V4.1 Flash**. The hosted maintainer command reads the private `DEEPSEEK_API_KEY` and uses the official `deepseek-flash` model ID. By default, `node scripts/generate-trade-guide.mjs --provider deepseek` requires sufficient grant-only credit. For an explicitly funded refresh, append `--max-cost-usd 0.01`. The generator checks its input and output budget before making one completion request. It validates the entire ranking before replacing `farmbook/trade-snapshot.js`. Generation is a manual release step. The APK, Firebase site and GitHub Pages make no hosted model calls. [DeepSeek API pricing](https://api-docs.deepseek.com/quick_start/pricing/)

## Shared Firebase project

The APK and web client are configured for Firebase project ID **phil-agribuddy**. Its Firestore database is in Singapore (`asia-southeast1`). The configured Firebase Authentication providers support both guest and email/password sign-in. A private, owner-readable profile holds the registered member’s display name, municipality and role. Listings and conversations identify their owner by Firebase UID. Members can read shared listings. Only the listing owner can change availability, and only the two conversation participants can read or send messages in their thread. The rule source is in `backend/firestore.rules`. The root `firebase.json` references the Firestore rules and configures both sign-in providers. The local `farmbook/backend-config.js` contains the Firebase web client configuration used for this build. If moving the project through Git, restore that ignored file from Firebase Console → Project settings → Your apps, assigning the web configuration object to `window.FarmbookFirebaseConfig`. The local config can set `enabled: false` to keep device mode available while Firebase rules and providers are awaiting deployment.

### Listing photos on the free plan

Shared photos use a Firestore document under the listing at `farmbookListings/{id}/photos/preview`. The app saves the listing and photo together. Browsing the feed loads listing details only. Opening a photo requests its separate document, and the app keeps up to 16 opened photos in memory for reuse.

The project runs with billing disabled. Photos share Firestore’s free allowance with listings, profiles and chats. The free database includes 1 GiB of stored data, 50,000 document reads per day and 20,000 writes per day. Reaching a quota can interrupt the affected operations. Firebase requires its Blaze billing plan for Cloud Storage buckets. [Firestore quotas](https://firebase.google.com/docs/firestore/quotas) · [Cloud Storage billing requirements](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)

## Iterate in a browser

From the workspace root run:

```sh
npm start
```

Open **http://127.0.0.1:4173**. Edit files in `farmbook/` and refresh. The preview uses Node.js and serves only that directory. Set `FARMBOOK_PORT` to use another port.

Under **Profile & market connection**, choose **This device only** for offline demonstrations. Posts, draft forms, bookmarks, and practice chats stay in browser or app storage. Returning to the shared market keeps local practice posts separate.

## Use the local Firebase test market

With Firebase CLI and a compatible Java runtime installed, start Auth and Firestore from a separate terminal:

```sh
cd backend
npm ci
npm run emulators
```

Select **Local Firebase test market** in the app settings. To connect an Android test device over USB, enable USB debugging and forward the two loopback ports:

```sh
adb reverse tcp:9099 tcp:9099
adb reverse tcp:8080 tcp:8080
```

The browser and the connected APK can then test against the same local data. To run the database permission tests, stop the running emulators and run `npm test` inside `backend/`. After editing `backend/src/shared.js`, run `npm run build` there to refresh the bundled Firebase client.

## Rebuild the Android package

Open `android/` in Android Studio, or configure the Android SDK with platform 36 and a compatible Gradle JDK and run:

```sh
cd android
./gradlew :app:lintPilot :app:assemblePilot
```

The APK is written to `android/app/build/outputs/apk/pilot/app-pilot.apk`. Gradle packages `farmbook/` directly, so rebuilding picks up web changes. The non-debuggable pilot APK uses the prototype signing certificate for in-place sideload updates. Retain the same signing key when distributing subsequent builds.

## Edit the ad

The current market ad uses the `AgriBuddyLandscape` and `AgriBuddyPortrait` Remotion compositions in `farmbook-ad/`. The in-app media is bundled under `farmbook/assets/guide-media/`. Historical compositions remain available for the pitch. Run `npm ci` there, then `npm run studio` to preview. Use `npm run render` for the original ad or `npm run render:features` for both HD cuts of **Kanino mo ibebenta?**. You can also render each with `render:features:landscape` or `render:features:portrait`. From the workspace root, `node scripts/encode-feature-streams.mjs` uses FFmpeg to create the smaller 720p MP4s that the site serves. The HD masters, Filipino captions and English subtitles are attached to the [0.7.1 release](https://github.com/Gabmac222/phil-agribuddy/releases/tag/v0.7.1).

## Build the public site

The landing page lives in `landing/`. The publish step includes the pitch PDF, ad, QR codes, and Agri Buddy assets. With the local web client configuration present, run `npm run build:site`. The result in `dist-site/` is the Firebase Hosting site, with the market at `/app/` and the stable Android release redirect at `/download`. The Firebase target is `hosting:phil-agribuddy`. Firebase Spark Hosting does not serve APK files. The `/download` endpoint redirects to the previous GitHub release. Build the current APK locally for `phil-agribuddy`.

On pushes to `main`, GitHub Actions builds the landing page for GitHub Pages with `node scripts/build-site.mjs --github-pages`. Its app links open the Firebase-hosted market so a returning member sees the same Firebase market from either landing page. The Pages build also serves the read-only crop API at `api/v1/crops.json`.
