# SecTube

A personal desktop app for Windows and Linux, in the style of HackerTube, that shows only what you choose to follow:

- **Videos** from the YouTube channels you add, newest first.
- **Articles and reports** from the sites, blogs and Medium writers/tags you add.

No login, no Google account, no API key. Everything is stored on your computer.
<img width="1920" height="1040" alt="image" src="https://github.com/user-attachments/assets/76073e07-382f-43d0-8e8c-0e3df86d4c7c" />

<img width="1920" height="1038" alt="image" src="https://github.com/user-attachments/assets/c2d72e06-b5b2-46a7-9381-be46a13c7f24" />


## Features

- Paste any YouTube channel link (`@handle`, `/channel/UC…`, `/c/name`, `/user/name`, or even a video link). Add many at once, one per line.
- Paste any site for articles: Medium profiles, tags and publications, Substack, Blogger, GitHub releases, or any site with an RSS/Atom feed. The feed is found automatically.
- **Categories:** create your own categories (for example *Malware analysis*, *CTF*, *Conference talks*). Every channel and article source belongs to one category, and its videos and articles appear only in that category. Each category has its own Videos and Articles tabs and a count of new items in the sidebar.
- **See more:** lists show 20 items at a time. "See more" shows 20 more, and when the stored videos run out it fetches older ones from YouTube (beyond the 15 that YouTube's feed gives), keeping everything in true date order.
- **Search all of YouTube:** type in the search bar and press Enter. Results come from all of YouTube and show each video's real upload date, with channels you can add in one click, plus an "In my library" tab that searches only your own channels and articles.
- **Expandable categories:** click the arrow next to a category in the sidebar to show or hide its channels and sites.
- **Picture in picture:** the player's "Picture in picture" button moves the video to a small window that stays on top of other apps. Drag it anywhere, resize it, or click ⤢ to continue in SecTube where you left off.
- **New-video dots:** a dot next to a channel in the sidebar means it posted videos you haven't seen. It clears when you open that channel or watch the new videos.
- **Search history:** click the search bar to see your recent searches; remove one with ×, or clear all.
- **Reorder categories:** hover a category in the sidebar (or open Sources) and use the ↑ ↓ arrows.
- **Export and import categories:** Settings → Your data → Categories and links saves all categories with their channel and article links to one file, and imports it on any computer.
- **Medium members:** sign in to Medium once inside the reader window and member-only articles open in SecTube.
- **Articles from almost any site:** besides RSS feeds, SecTube reads pages that list articles but have no feed (like `complystrike.com/resources`), opens JavaScript-built sites such as GitHub Pages portfolios in a hidden window to find their writeups, follows GitHub profiles (`github.com/<user>`) and repos, and finds feeds behind beehiiv, Substack and Medium post links. Pasting one article from such a site follows the whole site and keeps that article too.
- **Saved article links:** links that can't be followed, such as LinkedIn articles, are saved as single articles (title and summary fetched once, like a link preview). LinkedIn offers no feeds and doesn't allow automated collection, so SecTube doesn't watch LinkedIn profiles for new posts.
- Videos play inside the app (privacy-enhanced `youtube-nocookie.com` player), with an "Open on YouTube" fallback.
- Filters: today / this week / this month, sort by newest, oldest or most viewed, filter by channel or source, full-text search (press `/`).
- **"Older than your last visit" divider** and *New* badges, so you see at a glance what arrived since you last opened the app.
- Saved (watch/read later), Liked, and History lists. Watched videos are dimmed.
- Optional **topic filter**: only show items matching your keywords (preset for cybersecurity).
- Hide YouTube Shorts, auto-refresh (15 min to 3 h), desktop notifications for new videos.
- Keeps older items beyond YouTube's 15-video feed limit, so your library grows over time.
- **Your links as text files:** one `.txt` file per category inside the app's folder, readable and editable.
- **Nothing saved outside the app's folder** (apart from the Start menu or app-menu entry).
- Dark and light themes. Export/import your sources as a JSON backup.

---

## Installation guide

You need **Node.js 20 or newer** to build the app once. After that you only use the installer it produces.

### Step 1: Install Node.js

**Windows:** download the LTS installer from https://nodejs.org and run it (keep the defaults).

**Linux (Ubuntu/Debian/Mint):**

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**Fedora:** `sudo dnf install nodejs` · **Arch:** `sudo pacman -S nodejs npm`

Check it worked: `node -v` should print `v20` or higher.

### Step 2: Unzip the project and install dependencies

Unzip `sectube.zip`, open a terminal (on Windows: PowerShell) inside the `sectube` folder, and run:

```bash
npm install
npm start        # optional: try it right away
```

**About the warnings `npm install` prints:** lines like `npm warn deprecated …` and a few "moderate" vulnerabilities are normal. They come from the build tool (electron-builder), which only runs on your PC while building the installer and is not part of the finished app. The app itself has no known vulnerabilities (check with `npm audit --omit=dev`). Don't run `npm audit fix --force`, because it can upgrade packages to incompatible versions and break the build.

### Step 3 (Windows): build and install

```bash
npm run dist:win
```

In the `dist` folder you get:

- **`SecTube-Setup-1.3.4.exe`** (recommended). Run it and keep the suggested folder, `C:\Users\<you>\AppData\Local\Programs\SecTube`. It adds **SecTube** to the Start menu and the desktop.
- `SecTube-Portable-1.3.4.exe` runs without installing and keeps its `data` and `links` folders next to the .exe. It has no Start menu entry.

SmartScreen may warn about an unknown publisher because the app is not code-signed. Click **More info → Run anyway**.

**Find it and pin it:** press the Windows key, type `SecTube`, open it. Right-click its icon on the taskbar → **Pin to taskbar**.

> Don't install into `C:\Program Files`. Normal programs can't write there, and SecTube keeps its data in its own folder. If you do, it shows a message asking you to move it.

### Step 3 (Linux): build and install

```bash
npm run dist:linux
```

In the `dist` folder you get `SecTube-1.3.4.AppImage` and `SecTube-1.3.4.tar.gz`. Use either one.

**AppImage (simplest).** SecTube keeps its `data` and `links` folders next to the AppImage, so give it a folder of its own:

```bash
mkdir -p ~/Applications/SecTube
cp dist/SecTube-1.3.4.AppImage ~/Applications/SecTube/
chmod +x ~/Applications/SecTube/SecTube-1.3.4.AppImage
~/Applications/SecTube/SecTube-1.3.4.AppImage
```

If it complains about FUSE, run `sudo apt install libfuse2` (on Ubuntu 24.04: `sudo apt install libfuse2t64`).

**tar.gz.** Unpack it anywhere inside your home folder and run `sectube` in that folder:

```bash
mkdir -p ~/Applications && tar -xzf dist/SecTube-1.3.4.tar.gz -C ~/Applications
~/Applications/SecTube-1.3.4/sectube
```

**Find it and pin it:** the first launch adds SecTube to your app menu. Open the menu, type `SecTube`, launch it, then right-click its icon in the dock or taskbar → **Pin to dash / Add to favorites / Pin to panel** (the wording depends on your desktop). If you move the AppImage or folder later, start it once from the new place and the menu entry updates.

> **Ubuntu 24.04 and newer:** if SecTube closes right away with a message about the "sandbox", start it once with `--no-sandbox` (the menu entry remembers it):
> `~/Applications/SecTube/SecTube-1.3.4.AppImage --no-sandbox`.
> For the tar.gz, you can instead keep the sandbox by running once:
> `sudo chown root:root ~/Applications/SecTube-1.3.4/chrome-sandbox && sudo chmod 4755 ~/Applications/SecTube-1.3.4/chrome-sandbox`.

> Build each installer on its own system: Windows builds on Windows, Linux builds on Linux.

### Alternative: let GitHub build both for you

1. Create a GitHub repository and push this folder to it.
2. Open the **Actions** tab, choose **Build installers**, click **Run workflow**.
3. When it finishes, download the Windows and Linux installers from the run's **Artifacts**.

### Updating to a new version

- **Windows:** run the new `SecTube-Setup` over the old one. Your `data` and `links` folders are kept. Uninstalling also keeps them; delete the folder yourself if you want them gone.
- **Linux:** replace the AppImage (or the program files of the tar.gz folder) and keep the `data` and `links` folders.

---

## Using SecTube

1. **Sources → Categories:** type a name and click **Create category** (optional, but recommended).
2. **Sources → YouTube channels:** choose a category in **Add to category**, paste channel links one per line, click **Add channels**.
3. **Sources → Article sources:** choose a category, paste sites, e.g. `medium.com/tag/cybersecurity`, `medium.com/@someone`, `krebsonsecurity.com`, click **Add sources**.
4. Click a category in the sidebar to see only its videos and articles. **Home** and **Articles** show everything, sorted by date.
5. To move a source to another category, change the category menu next to it in **Sources**. Renaming a category: click its name in **Sources** and type. Deleting a category keeps its sources, just without a category.
6. Want each item in exactly one place? In **Settings**, turn off **Show every category on Home and Articles**. Home and Articles then show only sources without a category.
7. Click a channel or source in the sidebar to see only that one.
8. Hover a video to save it or like it. Click to play.

Keyboard: `/` search YouTube, `Esc` close the player, `F5` or `Ctrl+R` check for new items.

## Where your data is stored

Everything SecTube saves lives in the folder the app runs from:

```
SecTube folder/
├── links/                       your links, one text file per category
│   ├── Malware analysis.txt
│   ├── CTF.txt
│   └── Uncategorized.txt        links without a category
└── data/                        library, stored videos and articles, browser cache
```

| How you run it | SecTube folder |
|---|---|
| Windows installer | `C:\Users\<you>\AppData\Local\Programs\SecTube` |
| Windows portable | the folder that contains the portable .exe |
| Linux AppImage | the folder that contains the AppImage |
| Linux tar.gz | the unpacked folder |
| `npm start` | the project folder |

Settings → **Your data** shows the exact paths and opens them.

Outside this folder, only your operating system's own app-menu entries are created: the installer's Start menu and desktop shortcuts on Windows, and `~/.local/share/applications/sectube.desktop` on Linux. The icon those entries use lives inside the `data` folder.

### The link files

Each file starts with `# Category: <name>` and lists the YouTube channels and article sources of that category, one link per line. Text after ` #` is just a note (SecTube writes the channel or site name there).

You can edit the files yourself:

- **Add a link:** write it on a new line.
- **Remove a source:** delete its line.
- **Move a source:** move its line to another category's file.
- **New category:** create a new `.txt` file. The file name, or its `# Category:` line, becomes the category name.
- **Delete a category:** delete its file.

Make changes while SecTube is closed, or click **Sources → Reload link files** after saving. A link that can't be added (no internet, wrong address) stays in the file with a `# not added yet` note and is retried on the next start.

## Troubleshooting

- **"Could not reach www.youtube.com"**: check your internet connection, VPN or firewall.
- **"See more" or search says it could not reach YouTube**: check your connection. If it keeps failing while YouTube works in your browser, YouTube may have changed its pages; the regular feed (newest 15 per channel) keeps working either way.
- **A video shows "Video unavailable" in the player**: the uploader disabled embedding. Click **Open on YouTube**.
- **"No RSS or Atom feed found"**: the site does not publish a feed at a standard address. Look for an RSS icon on the site and paste that link.
- **"SecTube cannot save its data"**: it is installed in a folder it can't write to (such as `C:\Program Files` or `/opt`). Reinstall or move it to a folder inside your user folder.
- **SecTube doesn't show up in the Linux menu**: start it once directly, then log out and back in if your desktop doesn't refresh the menu on its own.
- **A channel shows a red "!"**: open Sources to see the error. YouTube's feed service is occasionally down for a few minutes; SecTube automatically tries a backup feed address.

## Project layout

```
main.js            Electron main process: window, storage in the app folder, link files, menu entry
preload.js         Safe bridge between the UI and main process
src/feeds.js       YouTube + RSS/Atom resolution and parsing
renderer/          The interface (HTML, CSS, JS, no framework)
test/              Parser tests (npm test)
build/             App icon (icon.png, icon.ico, make_icon.py) and the Windows installer script
```
