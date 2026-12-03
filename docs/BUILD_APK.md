# How to get the APK

The APK cannot be built inside Claude's workspace (no Android tools there). GitHub builds it for you for free.

## Steps (easiest on a computer)

1. Create a free account at github.com and make a new **private** repository, for example `quran-cloud`.
2. Unzip `quran-cloud-phase1.zip`. Upload everything inside the `quran-cloud` folder to the repository. The folder `.github` must be included. It is a hidden folder, so turn on "show hidden files" if you do not see it.
3. In the repository open the **Actions** tab, choose **Build Android APK**, then press **Run workflow**.
4. Wait about 10 to 20 minutes. When the run shows a green check, open it and download **qurancloud-apk** at the bottom of the page. It is a zip containing the `.apk` file.
5. Copy the `.apk` to your phone and open it. Android will ask you to allow installing from this source. Allow it for that one install.

## If the run fails

Open the failed run, copy the red error text, and send it to Claude. The build setup has not been run on GitHub yet, so a first-run fix is possible.

## Notes

- This APK is signed with the standard Android debug key. It installs on your phone. It cannot be uploaded to Google Play. A release key for Play comes in Phase 9.
- The current build has: tabs, themes, four languages, the reciter names, and **My Cloud** where you add your own PDFs and MP3s (see docs/ADDING_YOUR_FILES.md). Login, the built-in Quran text and the cloud sync come in later phases.
- **Updating the app.** Each GitHub run raises the app's version number automatically and signs with the same key, so a newer APK installs over the old one and keeps your library. Do not uninstall first: that deletes the files you added. This key is the public Android debug key, so it is fine for your own phone but not for Google Play. Phase 9 adds a private key.
- Alternative: Expo's cloud build. In `apps/mobile` run `npx eas-cli login` and then `npx eas-cli build -p android --profile preview`. This needs a free Expo account and a computer with Node.js.
