# QA Notes

## v0.4.0-beta.2 UI Pass

Date: 2026-06-23

Scope:

- Updated only `src/bilibili-subtitle-reader.user.js`, `CHANGELOG.md`, and this QA note.
- Did not sync changes to `dist/`.
- Did not modify files under `archive/original/`.
- Browser manual QA was not run in this pass; static checks were used.

Checklist:

- [ ] B站首页图标显示。
- [ ] B站视频页面板打开。
- [x] 读取字幕按钮仍可点击：button id `bsl-load` and event binding remain present.
- [x] 复制分段按钮仍可点击：button id `bsl-copy-ai` and event binding remain present.
- [x] 下载 TXT 按钮仍可点击：button id `bsl-download` and event binding remain present.
- [x] 低频按钮仍存在：`bsl-copy-plain`, `bsl-copy-time`, and `bsl-debug` remain present.
- [x] 浅色 UI 可读：static CSS defaults use white/light gray backgrounds and dark text.
- [x] 深色 UI 可读：static CSS includes `html.bili_dark #bsl-root` dark variables.
- [x] 无字幕提示是否友好：textarea now shows a short user-facing explanation.
- [x] 有字幕时状态是否简洁：success status is reduced to `已读取 {count} 条字幕。`.
- [x] 是否未修改 dist：verified by hash/static file check.
- [x] 是否未修改 archive/original：verified by hash/static file check.

Notes:

- Manual browser checks for homepage/video page display are still required before release.
- `copyDebugInfo()` remains available for troubleshooting, but diagnostic details are no longer shown by default in normal error text.

## v0.4.0-beta.3 Settings Pass

Date: 2026-06-23

Scope:

- Updated only `src/bilibili-subtitle-reader.user.js`, `CHANGELOG.md`, and this QA note.
- Did not sync changes to `dist/`.
- Did not modify files under `archive/original/`.
- Browser manual QA was not run in this pass; static checks were used.

Checklist:

- [x] 设置按钮是否显示：button id `bsl-settings` exists in the header.
- [x] 设置视图是否能进入：`bsl-settings` click binding calls `setView('settings')`.
- [x] 返回主视图是否正常：button id `bsl-back` calls `setView('main')`.
- [x] 切换浅色是否生效：theme radio `light` updates `data-bsr-theme`.
- [x] 切换深色是否生效：theme radio `dark` updates `data-bsr-theme`.
- [x] 自动跟随是否能根据 B站页面或系统主题选择：auto checks `html.bili_dark`, then `prefers-color-scheme`.
- [x] 切换中文是否生效：language radio `zh-CN` updates i18n text.
- [x] 切换英文是否生效：language radio `en` updates i18n text.
- [x] 刷新页面后设置是否保留：settings are saved to `localStorage` key `bilibili-subtitle-reader.settings.v1`.
- [x] 字幕内容在进入/返回设置页后是否保留：view switching only changes `data-bsr-view` and does not clear textarea value.
- [x] 主按钮事件是否仍可用：`bsl-load`, `bsl-copy-ai`, and `bsl-download` ids and bindings remain present.
- [x] 低频按钮事件是否仍可用：`bsl-copy-plain`, `bsl-copy-time`, and `bsl-debug` ids and bindings remain present.
- [x] `copyDebugInfo()` 是否仍存在：function remains present.
- [x] dist 是否未修改：verified by hash/static file check.
- [x] archive/original 是否未修改：verified by hash/static file check.

Notes:

- No new userscript permissions were added.
- No `GM_getValue` or `GM_setValue` dependency was added.
- Manual browser checks for settings persistence and theme switching are still required before release.

## v0.4.0-beta.4 Drag and More Options Pass

Date: 2026-06-23

Scope:

- Updated only `src/bilibili-subtitle-reader.user.js`, `CHANGELOG.md`, and this QA note.
- Did not sync changes to `dist/`.
- Did not modify files under `archive/original/`.
- Browser manual QA was not run in this pass; static checks were used.

Checklist:

- [x] 悬浮图标是否可拖动：`#bsl-fab` has pointer drag binding.
- [ ] 悬浮图标拖动后刷新是否保留：requires browser manual QA.
- [x] 单击悬浮图标是否仍能打开/关闭面板：click binding remains and drag suppression is scoped to drag.
- [x] 主面板是否可拖动：`#bsl-panel` is dragged from `.bsl-header`.
- [ ] 主面板拖动后刷新是否保留：requires browser manual QA.
- [x] resize 后位置是否会被拉回可视区域：resize calls position clamping.
- [x] 设置页重置位置是否可用：`#bsl-reset-position` calls `resetPositions()`.
- [x] 主视图是否只保留高频按钮：main view keeps read, copy segmented, download TXT, and More options.
- [x] 更多选项是否能进入：`#bsl-more` calls `setView('more')`.
- [x] 更多选项是否能返回：`#bsl-more-back` calls `setView('main')`.
- [x] 复制纯文本是否仍可用：`#bsl-copy-plain` still calls `copyText(formatPlain())`.
- [x] 复制带时间是否仍可用：`#bsl-copy-time` still calls `copyText(formatWithTime())`.
- [x] 复制调试信息是否仍可用：`#bsl-debug` still calls `copyDebugInfo`.
- [x] 中文/英文切换后更多选项文案是否更新：More options text uses i18n `data-i18n` keys.
- [x] 浅色/深色/自动跟随下更多选项是否可读：More options reuses existing CSS variables.
- [x] 字幕内容在进入/返回更多选项后是否保留：view switching only changes `data-bsr-view`.
- [x] dist 是否未修改：verified by hash/static file check.
- [x] archive/original 是否未修改：verified by hash/static file check.

Notes:

- Position settings are saved under `localStorage` key `bilibili-subtitle-reader.settings.v1` as `fabPosition` and `panelPosition`.
- No subtitle content, subtitle URL, debug payload, cookie, token, or account information is saved to settings.
- Manual browser checks are still required for actual drag feel and persistence after refresh.

## v0.4.0-beta.5 Round 4.1 Interaction and Entry Fix Pass

Date: 2026-06-23

Scope:

- Updated only `src/bilibili-subtitle-reader.user.js`, `CHANGELOG.md`, and this QA note.
- Did not sync changes to `dist/`.
- Did not modify files under `archive/original/`.
- Browser manual QA was not run in this pass; static checks were used.

Checklist:

- [x] 首页点击读取字幕是否被阻止：`loadSubtitles()` has an unsupported-page guard before scanning.
- [x] 首页是否不会读取推荐/预加载视频字幕：unsupported pages clear captured store and return before page/performance scans.
- [x] 首页提示是否为“请先打开具体的视频播放页”：`initialNonVideo` i18n text updated.
- [ ] 视频页是否仍可读取字幕：requires browser manual QA.
- [x] performance resolver 是否只取当前视频 aid/cid：`scanPerformanceResolverUrls(info)` filters by current `cid` and matching `aid`/`bvid`.
- [x] fab 是否可拖动：drag was changed to document-level mouse/touch events.
- [x] fab 单击是否仍打开/关闭面板：click binding remains with drag suppression.
- [x] 面板标题栏是否可拖动：panel drag handle remains `.bsl-header`.
- [x] 点击按钮/textarea 是否不会误触拖动：panel drag ignores interactive controls.
- [ ] 拖动后刷新是否保留位置：requires browser manual QA.
- [x] 面板是否可缩放：bottom-right `.bsl-resize-handle` added.
- [ ] 缩放后刷新是否保留尺寸：requires browser manual QA.
- [x] resize window 后位置和尺寸是否仍在可视区域：position and panel size are clamped on resize.
- [x] 重置位置是否同时重置位置和尺寸：`resetPositions()` clears `fabPosition`, `panelPosition`, and `panelSize`.
- [x] fab 是否显示为“字幕”：fab uses i18n key `fabLabel`.
- [x] 更多选项是否仍可用：More view ids and bindings remain present.
- [x] 设置视图是否仍可用：settings view ids and bindings remain present.
- [x] 中英切换是否仍可用：language radio bindings remain present.
- [x] 深色/浅色/自动跟随是否仍可用：theme radio bindings remain present.
- [x] dist 是否未修改：verified by hash/static file check.
- [x] archive/original 是否未修改：verified by hash/static file check.

Notes:

- Supported playback pages are limited to `/video/BV...`, `/video/av...`, `/bangumi/play/ep...`, `/bangumi/play/ss...`, and `/list/watchlater` with explicit `bvid` or `aid`.
- Non-playback pages such as the homepage, search, space, popular, channel, and dynamic pages are not allowed to read subtitles.
- Panel size is saved under `localStorage` key `bilibili-subtitle-reader.settings.v1` as `panelSize`.

## v0.4.0-beta.6 Round 4.2 Rect-Based Interaction Pass

Date: 2026-06-23

Scope:

- Updated only `src/bilibili-subtitle-reader.user.js`, `CHANGELOG.md`, and this QA note.
- Did not sync changes to `dist/`.
- Did not modify files under `archive/original/`.
- Browser manual QA was not run in this pass; static checks were used.

Checklist:

- [x] 是否替换为 panelRect 保存方式：new settings save uses `panelRect`.
- [x] 是否兼容旧 panelPosition + panelSize：`migratePanelRect()` converts old fields into `panelRect`.
- [x] fab 是否可拖动：fab uses document-level drag through `startDrag()`.
- [ ] fab 拖动后刷新是否保留：requires browser manual QA.
- [x] fab 单击是否仍打开/关闭面板：click binding remains with drag suppression.
- [x] 面板标题栏是否可拖动：header starts panel drag through `startDrag()`.
- [ ] 面板拖动后刷新是否保留：requires browser manual QA.
- [x] 点击按钮/textarea 是否不会误触拖动：panel drag excludes controls and header actions.
- [x] 右边缘是否可调整宽度：`.bsl-resize-right` with `data-resize="e"` exists.
- [x] 底边缘是否可调整高度：`.bsl-resize-bottom` with `data-resize="s"` exists.
- [x] 右下角是否可同时调整宽高：`.bsl-resize-corner` with `data-resize="se"` exists.
- [ ] 缩放后刷新是否保留尺寸：requires browser manual QA.
- [x] window resize 后面板是否仍在可视区域：resize calls `applySavedRects(true)`.
- [x] 重置位置是否同时重置 fab 和 panelRect：`resetPositions()` clears `fabPosition` and `panelRect`.
- [x] fab 是否显示为“字幕”：fab uses i18n key `fabLabel`.
- [x] fab 是否为反主题填充 + 边框：CSS defines inverse-theme fab variables.
- [x] 更多选项是否只有一个主标题：More view no longer repeats the main title.
- [x] 更多选项是否分为“复制格式”和“问题反馈”：More view uses grouped option cards.
- [x] 复制纯文本是否仍可用：`#bsl-copy-plain` still calls `copyText(formatPlain())`.
- [x] 复制带时间是否仍可用：`#bsl-copy-time` still calls `copyText(formatWithTime())`.
- [x] 复制调试信息是否仍可用：`#bsl-debug` still calls `copyDebugInfo`.
- [x] 首页点击读取是否仍被阻止：unsupported guard remains before scans in `loadSubtitles()`.
- [x] 首页是否不会误读推荐字幕：unsupported pages return before track/script/performance scans.
- [ ] 视频页是否仍可读取字幕：requires browser manual QA.
- [x] 设置页是否仍可用：settings ids and event bindings remain present.
- [x] 中英切换是否仍可用：language radio bindings remain present.
- [x] 浅色/深色/自动跟随是否仍可用：theme radio bindings remain present.
- [x] dist 是否未修改：verified by hash/static file check.
- [x] archive/original 是否未修改：verified by hash/static file check.

Notes:

- `panelRect` stores `left`, `top`, `width`, and `height` together under `bilibili-subtitle-reader.settings.v1`.
- Old `panelPosition` and `panelSize` are read only for migration and are not written by the new save path.
- Manual browser QA is still required for actual drag, resize, refresh persistence, and video-page subtitle loading.

## v0.4.0-beta.7 Round 4.3 Debug Safety and Maintenance Comments Pass

Date: 2026-06-24

Scope:

- Updated only `src/bilibili-subtitle-reader.user.js`, `CHANGELOG.md`, and this QA note.
- Did not sync changes to `dist/`.
- Did not modify files under `archive/original/`.
- Browser manual QA was not run in this pass; static checks were used.

Checklist:

- [x] debug app/version 是否等于 0.4.0-beta.7：`SCRIPT_VERSION` and metadata are `0.4.0-beta.7`.
- [x] copyDebugInfo 是否不再输出完整 auth_key：debug URLs pass through `sanitizeUrlForDebug()`.
- [x] copyDebugInfo 是否不再输出完整 vd_source / track_id / request_id：sensitive keys are masked by `DEBUG_SENSITIVE_KEY_RE`.
- [x] subtitle URL 是否已脱敏：track URLs are sanitized by `sanitizeTrackForDebug()`.
- [x] resolverAttempts.url 是否已脱敏：state debug is recursively sanitized.
- [x] stateDebug.location 是否已脱敏：location is sanitized before copy.
- [x] firstRows 是否保留但不过长：first rows are limited to 8 rows.
- [x] aiSegmentPreview 是否截断：preview is limited to 1200 characters.
- [x] consistencyDebug 是否存在：`buildCurrentVideoConsistencyDebug()` is included in debug output.
- [x] consistencyDebug 是否记录当前 bvid/aid/cid：current page video info is included.
- [x] resolverAttempts 是否记录 matchCurrentVideo：resolver attempts include match status and reason.
- [x] 非 JSON resolver 失败是否降噪：parse errors use `errorType`, `errorBrief`, and short `rawPreview`.
- [x] fallback 成功时 UI 是否不显示失败：resolver failures are recorded but still return `[]` for fallback continuation.
- [x] 首页误读 guard 是否未回退：unsupported guard remains before scans in `loadSubtitles()`.
- [ ] 视频页是否仍可读取字幕：requires browser manual QA.
- [x] 拖动是否未回退：rect-based `startDrag()` remains present.
- [x] 缩放是否未回退：right/bottom/corner resize handles remain present.
- [x] 更多选项是否未回退：More view grouped sections remain present.
- [x] 设置页是否未回退：settings view and bindings remain present.
- [x] 中英注释是否已覆盖关键模块：key modules now include bilingual maintenance comments.
- [x] dist 是否未修改：verified by hash/static file check.
- [x] archive/original 是否未修改：verified by hash/static file check.

Notes:

- Debug sanitization is copy-only and does not change real request URLs.
- Current-video consistency diagnostics are advisory; suspicious status is recorded in debug but does not block normal subtitle loading.
- Manual browser QA is still required for the exact copied debug payload and video-page read behavior.

## v0.4.0-beta.8 Round 4.4 Resolver and Track Dedupe Pass

Date: 2026-06-24

Scope:

- Updated `src/bilibili-subtitle-reader.user.js`, `CHANGELOG.md`, this QA note, and added `docs/PROBE_TEST_RESULTS.md`.
- Did not sync changes to `dist/`.
- Did not modify files under `archive/original/`.
- Browser manual QA was not run in this pass; static probes and unauthenticated HTTP probes were used.

Checklist:

- [ ] `BV1j4421A75F` 是否不再漏读：requires browser manual QA with the user's Bilibili session.
- [ ] `BV1Ay421h7tA` 是否不再漏读：requires browser manual QA with the user's Bilibili session.
- [ ] `BV1mmEd6pE1Y` 是否去重后不再重复展示 36 条：requires browser manual QA.
- [x] 中文 AI 字幕去重规则存在：canonical key prefers `id_str`, then `id + lan`, then sanitized URL path + language.
- [x] English / 日本語 / Español / العربية / Português 等翻译轨不应因 resolver source 不同重复：duplicate tracks are merged by canonical key.
- [x] 默认 currentTrack 优先中文：priority now prefers Chinese manual/CC, then Chinese AI, then English, then other tracks.
- [x] `x/player/wbi/v2` 作为 subtitle resolver 记录：`buildSubtitleResolverCandidates()` adds `player-wbi-v2`.
- [x] `x/player/v2?bvid` 作为 subtitle resolver 记录：candidate sourceType `player-v2-bvid`.
- [x] `x/player/v2?aid` 作为 subtitle resolver 记录：candidate sourceType `player-v2-aid`.
- [x] `chapterAttempts` 和 `resolverAttempts` 分离：subtitle resolver phase uses `resolveTracksFromUrl()`, chapter phase still uses `resolveChaptersFromPlayerInfo()`.
- [x] `currentTrack.matchCurrentVideo` 不再因 merge 丢失：track merge preserves true current-video match if any resolver source matched.
- [x] `finalTrackCountBeforeDedupe` / `finalTrackCountAfterDedupe` 存在：written by `uniqueTracks()`.
- [x] 首页误读 guard 未回退：`loadSubtitles()` still returns before scans on unsupported pages.
- [ ] 视频页成功案例是否仍可读取：requires browser manual QA.
- [x] debug 脱敏未回退：debug URL sanitizer remains in `copyDebugInfo()`.
- [x] 拖动/缩放未回退：rect-based drag/resize functions remain present.
- [x] dist 是否未修改：verified by hash/static file check.
- [x] archive/original 是否未修改：verified by hash/static file check.

Notes:

- Local unauthenticated HTTP probes returned empty `subtitle.subtitles` from player APIs, so browser QA is still necessary for videos whose subtitle menu depends on session/player state.
- `x/v2/subtitle/web/view` non-JSON responses remain non-blocking; later resolver candidates continue.
- Subtitle body parsing and AI segmentation were intentionally not changed.

## v0.4.0-beta.9 Round 4.5 Track Trust, Display Dedupe, and Weak Fallback Guard

Date: 2026-06-24

Scope:

- Updated `src/bilibili-subtitle-reader.user.js`, `CHANGELOG.md`, `docs/QA_NOTES.md`, `docs/PROBE_TEST_RESULTS.md`, and added `docs/ROUND_4_5_TRACK_TRUST_NOTES.md`.
- Did not sync changes to `dist/`.
- Did not modify files under `archive/original/`.
- Browser manual QA was not run in this pass; user-provided beta.8 debug payloads informed the patch.

Checklist:

- [ ] `BV1nkjg6GEH6` 是否不再自动输出明显不匹配的麦当劳字幕：requires browser manual QA.
- [x] `BV1nkjg6GEH6` 可标记 weak/suspicious fallback：weak player-v2 tracks without current aid/cid path proof are downgraded.
- [ ] `BV1GWJg6KEF5` 是否只展示一条中文 AI 字幕：requires browser manual QA.
- [x] `BV1GWJg6KEF5` 优先选择 WBI/captured 的可信轨：default selection now uses trust before language.
- [ ] `BV1mmEd6pE1Y` 是否不再重复展示多组同语言字幕：requires browser manual QA.
- [x] `BV1mmEd6pE1Y` 每种语言最多展示一次：display-level dedupe suppresses same display groups.
- [x] `BV1j4421A75F` 如果仍漏读，会提示打开字幕菜单后重新扫描：no-track text uses possible subtitle capture guidance.
- [x] `BV1Ay421h7tA` 如果仍漏读，会提示打开字幕菜单后重新扫描：same no-track guidance.
- [x] `trackTrustSummary` 存在：top-level debug field added.
- [x] `displayDedupeDebug` 存在：top-level debug field added.
- [x] `weakFallbackDebug` 存在：top-level debug field added.
- [x] `suppressedAlternativeTracks` 存在且脱敏：stored as summaries without full subtitle URLs.
- [x] default selection 先看 trust 再看中文：`pickBestTrack()` filters to strong/medium and sorts by trust.
- [x] `BV1QE586kEhE` 是否找到可信 currentTrack：strong trust exists when WBI/current URL path contains current aid+cid.
- [x] `BV1QE586kEhE` 若 rowCount 仍为 0，提示“已找到字幕轨，但未解析出字幕正文”：track-found-body-empty status added.
- [x] `BV1QE586kEhE` 的 `bodyReadDebug` 存在：top-level debug field added.
- [x] `BV1QE586kEhE` 的 `selectedTrackUrlPathContainsAidCid` 可记录 true/false：bodyReadDebug includes it.
- [x] `BV1QE586kEhE` 的 chapters 去重：store-level `addChapters()` now dedupes by title/from/to.
- [x] `BV1QE586kEhE` 的 storeBrief.chapterCount 不应膨胀到 28：store chapters are deduped before debug.
- [x] resolverAttempts 不再把 chapterCount 混写成 rowCount：field renamed to `parsedSubtitleRowCount`.
- [x] `parsedSubtitleRowCount` 只表示直接字幕正文行数：resolver JSON attempts set it to 0 unless URL is a subtitle body URL.
- [x] `BV1vnJg6MEb6` 应优先选择 WBI strong track：strong trust beats weak player-v2.
- [x] `BV1vnJg6MEb6` 不应自动选择 player-v2-aid weak track：weak/suspicious tracks are not auto-selected.
- [ ] `BV1vnJg6MEb6` 是否不再输出 LOL / 红 Buff / 豹女错轨字幕：requires browser manual QA.
- [x] `BV1vnJg6MEb6` 的 `selectedTrackKey` 应等于 `currentTrack.canonicalKey`：selectionDebug checks mismatch.
- [x] `BV1vnJg6MEb6` 的 `bodyReadTrackKey` 应等于 `selectedTrackKey`: bodyReadDebug uses the selected track.
- [x] `selectionDebug` 存在：top-level debug field added.
- [x] `selectedTrackMismatch` 可标记 false/true：selectionDebug and consistencyDebug include it.
- [x] 首页 guard 未回退：`loadSubtitles()` still stops unsupported pages before scans.
- [ ] 成功视频是否仍可读取：requires browser manual QA.
- [x] debug 脱敏未回退：debug output still passes through sanitizer.
- [x] 拖动/缩放未回退：rect-based functions remain present.
- [x] dist 是否未修改：verified by hash/static file check.
- [x] archive/original 是否未修改：verified by hash/static file check.

Notes:

- Weak/suspicious tracks remain visible only when they are the display winner, but they are not auto-selected.
- Users can manually choose a weak track if they need to test it; debug records `selectedBy: user`.
- Subtitle body parsing and AI segmentation were intentionally not changed.

## v0.4.0-rc.1 Round 5 Packaging QA

Date: 2026-06-24

Scope:

- Prepared the repository for public GitHub packaging.
- Synced `src/bilibili-subtitle-reader.user.js` to `dist/bilibili-subtitle-reader.user.js`.
- Updated bilingual README files, changelog, `.gitignore`, `AGENTS.md`, and LICENSE.
- Did not modify `archive/original/`.
- Did not auto commit or push.

Checklist:

- [x] README.md 英文版是否完整。
- [x] README.zh-CN.md 中文版是否完整。
- [x] README 是否不包含私人路径。
- [x] README 是否包含隐私说明。
- [x] README 是否包含权限说明。
- [x] README 是否包含安装方式。
- [x] README 是否包含使用限制。
- [x] src userscript metadata 是否完整。
- [x] dist userscript metadata 是否完整。
- [x] src 与 dist 版本是否一致。
- [x] src 与 dist 是否同步。
- [x] `@connect *` 是否已移除或已解释：已移除。
- [x] 是否没有新增权限。
- [x] 是否没有暴露 auth_key / token / cookie。
- [x] 是否没有暴露 vd_source / trackid / request_id。
- [x] docs 是否整理。
- [x] archive/original 是否未删除。
- [x] .gitignore 是否覆盖临时文件。
- [x] git status 是否只显示本轮预期文件变更 / untracked repository contents.
- [x] 是否未自动 commit。
- [x] 是否未自动 push。

Notes:

- `archive/original/` is ignored by Git so the local original backup can remain on disk without being published.
- Real browser regression QA is still recommended before tagging `0.4.0` final.
