# Bilibili Subtitle Reader

A Tampermonkey userscript for reading Bilibili AI/CC subtitles, copying segmented transcripts, exporting TXT files, and copying sanitized debug info.

中文说明见 [README.zh-CN.md](README.zh-CN.md).

## Features

- Read AI/CC subtitle tracks on supported Bilibili video pages.
- Prefer trusted current-video subtitle tracks.
- Chinese-first default track selection.
- Multi-language subtitle track display with dedupe.
- Segment transcript output for AI reading and note-taking.
- Copy segmented transcript, plain text, or timestamped text.
- Download subtitles as a TXT file.
- Light, dark, and auto theme modes.
- Chinese and English UI.
- Draggable and resizable floating panel.
- Sanitized debug info for troubleshooting.

## Installation

1. Install a userscript manager such as Tampermonkey.
2. Open `dist/bilibili-subtitle-reader.user.js`.
3. Copy the file content into a new Tampermonkey script, or install from the raw GitHub file after publishing.
4. Save and enable the script.
5. Open a supported Bilibili video page.

## Usage

1. Open a supported Bilibili video page.
2. Click the floating `字幕` button.
3. Click `读取字幕`.
4. Select a subtitle track if multiple tracks are available.
5. Copy the segmented transcript, copy another format from More options, or download TXT.

## Supported Pages

- `/video/BV...`
- `/video/av...`
- `/bangumi/play/ep...`
- `/bangumi/play/ss...`
- `/list/watchlater` with an explicit `bvid` or `aid`, when supported by Bilibili.

Homepage, search, channel, space, popular, and recommendation pages are intentionally blocked to avoid reading subtitles from preloaded or recommended videos.

## Limitations

- Not every video exposes readable AI/CC subtitle tracks.
- Some videos require opening the Bilibili subtitle menu or playing briefly before subtitle URLs appear.
- Some player API results may be low-confidence and will not be auto-selected.
- If a subtitle track is found but no subtitle rows can be parsed, copy sanitized debug info when reporting the issue.

## Privacy

- The script runs locally in the browser.
- It reads subtitle metadata and subtitle text from the current Bilibili page/API.
- It does not upload subtitle content to any third-party server.
- Debug info is sanitized before copying.
- `localStorage` stores UI settings only, such as theme, language, panel position, and panel size.
- It does not store cookies, tokens, auth keys, subtitle body, or account data in settings.

## Permissions

- `GM_xmlhttpRequest`: fetch subtitle JSON/text from Bilibili APIs and subtitle CDN domains.
- `GM_setClipboard`: copy transcript and sanitized debug info.
- `unsafeWindow`: read Bilibili page state that is exposed to the page.
- `@connect api.bilibili.com`: access Bilibili player/subtitle API endpoints.
- `@connect *.bilibili.com`: support Bilibili page/API hosts used by the player.
- `@connect *.hdslb.com`: access subtitle CDN hosts.
- `@connect subtitle.bilibili.com` and `aisubtitle.hdslb.com`: access Bilibili subtitle delivery endpoints.

The script does not use `@connect *`.

## Troubleshooting

- Confirm that the Bilibili player has AI/CC subtitles.
- Open the player subtitle menu and scan again.
- Play the video for a few seconds and scan again.
- If the script reports low-confidence tracks, open the player subtitle menu and scan again before copying text.
- Copy sanitized debug info when reporting issues.
- The Bilibili homepage is blocked by design.

## Development Notes

- `src/` contains the development userscript.
- `dist/` contains the installable userscript copy.
- `docs/` contains QA notes, probe notes, test plans, and release checklists.
- `archive/original/` may exist locally for private backup files and is ignored by Git.

## License

MIT. See [LICENSE](LICENSE).
