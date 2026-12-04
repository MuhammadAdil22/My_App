# Adding your own Quran PDF, books and MP3 files

The app already has a built-in Quran (Read tab) and Saudi reciters (Listen tab). This page is about adding **your own** files on top of that.

You can add files whenever you like. You do not need a new APK or a new build.

## How to add

1. Copy the files onto your phone first (Downloads, a WhatsApp save, a USB copy, Google Drive "Download", anything the phone's file chooser can see).
2. Open the app, then the **My Cloud** tab.
3. Choose the section:
   - **Quran PDFs**: your Quran with translation. Pick the language of the translation (Pashto is the default) before pressing the add button.
   - **Books**: any other PDF (Islamic books, tafsir, notes).
   - **Audio**: your MP3 recordings.
4. Press the add button, pick one or many files, and wait for the summary. Files that cannot be added are listed with the reason.

## What the app does with your files

- Your original file stays exactly as it was. The app keeps its own copy and never edits, converts or compresses it. The file on your phone's Downloads is not touched or deleted.
- Only real PDFs and real MP3s are accepted (checked by their content, not just the name). Limits: 500 MB per PDF, 200 MB per MP3.
- The same file added twice is refused, so your list stays clean.
- You can rename a title (and set a reciter for audio) and delete an item from its row.
- PDFs open inside the app. It remembers your last page. Audio remembers where you stopped and is set up to keep playing with the screen off, with lock-screen and notification controls (not yet confirmed on a real phone).

## Important limits right now

- **Files live only on this phone.** There is no cloud backup or sync yet (that is Phase 7). If you uninstall the app, clear its storage or lose the phone, these files are gone. Keep your originals.
- Searching inside a PDF's text is not built yet.
- Reading progress is saved per phone, not shared between phones.
- **Updating the app:** install the newer APK over the old one. Do not uninstall first, because that deletes your library. Updates built from this GitHub project use the same signing key and a higher version number, so Android accepts them. I verified this setup on the build files, not on a real phone.
- Phone-only checks that I cannot do here: opening a very large PDF, background playback with the screen off, and lock-screen controls. Please report what you see.
