[![MP4Grabber: save the video a page is playing. The panel lists the video with its qualities and a Save button.](../docs/assets/og.png)](https://aakashpadhiyar.github.io/mp4grabber/)

# MP4Grabber

MP4Grabber is a browser extension that lists the video and audio a page loads. You pick a quality and get one file.

**[Add to Chrome or Brave](https://chromewebstore.google.com/detail/mp4grabber/fgfmmioaejnfemdpchdbddpiclmpppdi)** (Chrome 116 or newer)

**[Add to Firefox](https://addons.mozilla.org/en-US/firefox/addon/mp4grabber/)** (Firefox 142 or newer)

Free, no account, no tracking. The [website](https://aakashpadhiyar.github.io/mp4grabber/) has a working replica of the panel you can try.

## How to use it

1. **Add it** from the Chrome Web Store or Mozilla's add-on page.
2. **Allow it** to see the sites you visit. Chrome and Brave ask when you add it. In Firefox the panel has a button for this.
3. **Play something**, open the panel, pick a quality and press Save.

## What happens when you press Save

1. **The video arrives in pieces.** A stream is a playlist and many small files. MP4Grabber reads the playlist and shows one entry, with its qualities and audio languages inside.
2. **Several parts come at once.** It starts with 4 connections and adds more while that makes the download faster, up to 12 unless you change it. A part that fails is asked for again.
3. **Encrypted parts are opened.** AES-128 streams are decrypted on your own computer.
4. **Audio and video become one MP4.** The two tracks are joined without re-encoding, so nothing loses quality.

Downloads keep going after you close the panel.

## What it saves, and what it leaves alone

| Saved | |
| --- | --- |
| HLS | Streams listed by an `.m3u8` playlist, AES-128 encrypted ones too |
| DASH | Streams listed by an `.mpd` manifest with a single period |
| Video files | MP4, WebM, MKV, MOV, M4V and other direct files |
| Audio files | MP3, M4A, OGG, Opus, FLAC, WAV |

| Not saved | |
| --- | --- |
| DRM | Netflix and other protected services. MP4Grabber detects the protection and stops |
| Live streams | Use Copy ffmpeg command to record one |
| Multi-period DASH | Copy the ffmpeg command for these as well |
| YouTube | Never in the Chrome and Brave version, usually not listed in Firefox |

## Privacy

MP4Grabber has no server, no analytics and collects no data. It contacts only the sites your media comes from. The [website](https://aakashpadhiyar.github.io/mp4grabber/#permissions) explains every permission, and the [privacy policy](https://aakashpadhiyar.github.io/mp4grabber/privacy.html) has the details.

## About this repository

It holds the [website](../docs). The extension itself is MIT licensed.

Save only what you are allowed to. Several sites, YouTube among them, forbid downloading in their terms.

Made by [Aakash Padhiyar](https://aakashpadhiyar.github.io/).
