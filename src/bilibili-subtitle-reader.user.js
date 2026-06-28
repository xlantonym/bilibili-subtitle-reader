// ==UserScript==
// @name         B站字幕读取器
// @name:zh-CN   B站字幕读取器
// @name:en      Bilibili Subtitle Reader
// @namespace    https://github.com/xl-antonym/bilibili-subtitle-reader
// @version      0.4.0-rc.1
// @description  读取 B站视频 AI/CC 字幕，支持分段整理、复制、下载和调试信息脱敏。
// @description:zh-CN 读取 B站视频 AI/CC 字幕，支持分段整理、复制、下载和调试信息脱敏。
// @description:en Read Bilibili AI/CC subtitles with segmented copy, TXT export, and sanitized debug output.
// @match        *://*.bilibili.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @grant        unsafeWindow
// @connect      api.bilibili.com
// @connect      *.bilibili.com
// @connect      *.hdslb.com
// @connect      subtitle.bilibili.com
// @connect      aisubtitle.hdslb.com
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    // 中文：脚本版本只在这里和 userscript metadata 中维护，日志与调试信息统一引用它。
    // EN: Keep the script version centralized here and in userscript metadata for logs and debug output.
    const SCRIPT_VERSION = '0.4.0-rc.1';
    const APP_ID = 'bsl-capture-stable';
    const LOG_PREFIX = `[B站字幕读取器 v${SCRIPT_VERSION}]`;
    const DEBUG_SENSITIVE_KEY_RE = /(token|auth|auth_key|cookie|set-cookie|authorization|sign|(^|_)key($|_)|w_rid|wts|vd_source|track_id|trackid|request_id|dm_img|spm|from_spmid|creative|caid|resource_id|source_id|material_id|title_encode)/i;

    // 中文：字幕分段参数只影响输出组织，不参与字幕接口请求或原始解析。
    // EN: Segment options only shape the output text; they do not affect subtitle requests or raw parsing.
    const SEGMENT_OPTIONS = {
        sentenceGapThreshold: 0.05,
        defaultJoiner: '，',
        normalSentenceChars: 20,
        shortLineChars: 8,
        minSegmentChars: 260,
        softBreakChars: 360,
        maxSegmentChars: 520,
        maxSegmentDuration: 100,
        segmentGapThreshold: 2.5,
    };

    const SETTINGS_KEY = 'bilibili-subtitle-reader.settings.v1';
    const DEFAULT_SETTINGS = {
        theme: 'auto',
        language: 'zh-CN',
        fabPosition: null,
        panelRect: null,
    };

    const DEFAULT_PANEL_SIZE = {
        width: 580,
        height: 650,
    };

    const DEFAULT_FAB_SIZE = {
        width: 64,
        height: 36,
    };

    const PANEL_MARGIN = 8;
    const PANEL_MIN_WIDTH = 420;
    const PANEL_MIN_HEIGHT = 360;

    // 中文：界面文案集中管理，避免设置视图、更多选项和 toast 的字符串散落在 DOM 里。
    // EN: UI strings live in one dictionary so settings, More options, and toast text stay consistent.
    const I18N = {
        'zh-CN': {
            appTitle: 'B站字幕读取器',
            fabTitle: 'B站字幕读取器',
            fabLabel: '字幕',
            readSubtitles: '读取字幕',
            copySegmented: '复制分段',
            downloadTxt: '下载 TXT',
            copyPlain: '复制纯文本',
            copyTime: '复制带时间',
            copyDebug: '复制调试信息',
            settings: '设置',
            close: '关闭',
            back: '返回',
            moreOptions: '更多选项',
            copyFormat: '复制格式',
            copyFormatHelp: '选择不同的字幕复制格式。',
            copyPlainHelp: '不带时间戳，适合直接阅读或粘贴给 AI。',
            copyTimeHelp: '保留每句字幕时间，适合校对。',
            issueFeedback: '问题反馈',
            dragPanel: '拖动面板',
            resizePanel: '调整面板大小',
            debugHelp: '调试信息仅用于反馈问题时使用。',
            resetPosition: '重置位置',
            positionReset: '位置已重置。',
            trackTitle: '字幕轨道：默认优先选择中文或可读轨道',
            textPlaceholder: '这里会显示字幕内容。若没有结果，可先打开播放器自带字幕/CC 后再读取。',
            initialVideo: '打开视频页后点击“读取字幕”。',
            initialNonVideo: '请先打开具体的视频播放页。',
            unsupportedPage: '当前页面不是视频播放页，无法读取字幕。',
            urlChanged: '页面已变化，点击“读取字幕”重新获取。',
            searching: '正在查找字幕…',
            loadedCount: '已读取 {count} 条字幕。',
            loadedCountToast: '已读取 {count} 条字幕',
            noReadable: '当前视频没有可读取的 AI/CC 字幕。',
            noReadableToast: '当前视频没有可读取字幕',
            lowConfidenceTrack: '检测到字幕轨，但来源可信度较低，请打开播放器字幕菜单后重新扫描。',
            lowConfidenceTrackToast: '字幕轨来源可信度较低',
            possibleSubtitleNotCaptured: '可能存在字幕，但尚未捕获到可读取字幕轨。请打开播放器字幕菜单后重新扫描。',
            trackBodyEmptyStatus: '已找到字幕轨，但未解析出字幕正文。',
            trackBodyEmptyText: '已找到字幕轨，但未解析出字幕正文。请打开播放器字幕菜单后重新扫描，或复制调试信息反馈。',
            trackBodyEmptyToast: '字幕正文为空',
            copied: '已复制。',
            copyFailed: '复制失败，请手动全选复制',
            noCopyContent: '暂无可复制内容',
            txtDownloaded: '已下载 TXT。',
            noDownloadContent: '暂无可下载内容',
            readFailed: '读取失败，请稍后重试或复制调试信息反馈。',
            readFailedText: '读取失败，请稍后重试。\n\n如果问题持续，可以点击“复制调试信息”反馈。',
            trackNoBodyStatus: '字幕轨道没有可读取正文。',
            trackNoBodyText: '找到了字幕轨道，但没有解析到字幕正文。\n\n可以换一个轨道再试，或点击“复制调试信息”反馈。',
            trackNoBodyToast: '未解析到字幕正文',
            trackReadFailedStatus: '字幕轨道读取失败，请换一个轨道再试。',
            trackReadFailedText: '这个字幕轨道读取失败。\n\n可以换一个轨道再试，或点击“复制调试信息”反馈。',
            trackReadFailedToast: '字幕轨道读取失败',
            lineCount: '{count} 条字幕',
            segmentNotLoaded: '分段状态：未读取',
            segmentAuto: '分段状态：已自动分段',
            segmentChapters: '分段状态：已按 {count} 个分节整理',
            emptyTrackLoading: '正在查找字幕…',
            emptyTrack: '暂无字幕轨道',
            settingsTitle: '设置',
            appearance: '外观',
            themeAuto: '自动跟随',
            themeLight: '浅色',
            themeDark: '深色',
            language: '语言',
            languageChinese: '中文',
            languageEnglish: 'English',
            autoThemeHelp: '自动跟随会尽量匹配 B站当前页面外观。',
            noSubtitleReasonOk:
                '当前视频没有可读取的 AI/CC 字幕。\n\n' +
                '如果画面里能看到字幕，可能是硬字幕，脚本无法直接读取。\n\n' +
                '你也可以先打开播放器自带字幕/CC，再重新点击“读取字幕”。',
            noSubtitleReason:
                '当前视频没有可读取的 AI/CC 字幕。\n\n' +
                '可以先打开播放器自带字幕/CC，再重新点击“读取字幕”。',
        },
        en: {
            appTitle: 'Bilibili Subtitle Reader',
            fabTitle: 'Bilibili Subtitle Reader',
            fabLabel: '字幕',
            readSubtitles: 'Read subtitles',
            copySegmented: 'Copy segmented',
            downloadTxt: 'Download TXT',
            copyPlain: 'Copy plain text',
            copyTime: 'Copy with timestamps',
            copyDebug: 'Copy debug info',
            settings: 'Settings',
            close: 'Close',
            back: 'Back',
            moreOptions: 'More options',
            copyFormat: 'Copy format',
            copyFormatHelp: 'Choose a subtitle copy format.',
            copyPlainHelp: 'No timestamps. Good for reading or pasting into AI tools.',
            copyTimeHelp: 'Keeps timestamps for each subtitle line. Good for review.',
            issueFeedback: 'Issue feedback',
            dragPanel: 'Drag panel',
            resizePanel: 'Resize panel',
            debugHelp: 'Debug info is only needed when reporting issues.',
            resetPosition: 'Reset position',
            positionReset: 'Position reset.',
            trackTitle: 'Subtitle tracks: readable Chinese tracks are preferred by default',
            textPlaceholder: 'Subtitles will appear here. If nothing is found, enable the player CC/subtitle button and try again.',
            initialVideo: 'Open a video page, then click “Read subtitles”.',
            initialNonVideo: 'Please open a specific video playback page first.',
            unsupportedPage: 'This page is not a video playback page, so subtitles cannot be read.',
            urlChanged: 'Page changed. Click “Read subtitles” to load again.',
            searching: 'Searching for subtitles…',
            loadedCount: 'Loaded {count} subtitle lines.',
            loadedCountToast: 'Loaded {count} subtitle lines',
            noReadable: 'No readable AI/CC subtitles were found for this video.',
            noReadableToast: 'No readable subtitles found',
            lowConfidenceTrack: 'Subtitle tracks were found, but their source confidence is low. Open the player subtitle menu and scan again.',
            lowConfidenceTrackToast: 'Subtitle source confidence is low',
            possibleSubtitleNotCaptured: 'Subtitles may exist, but no readable track was captured yet. Open the player subtitle menu and scan again.',
            trackBodyEmptyStatus: 'A subtitle track was found, but no subtitle rows were parsed.',
            trackBodyEmptyText: 'A subtitle track was found, but no subtitle rows were parsed. Open the player subtitle menu and scan again, or copy debug info for feedback.',
            trackBodyEmptyToast: 'Subtitle body is empty',
            copied: 'Copied.',
            copyFailed: 'Copy failed. Please select and copy manually',
            noCopyContent: 'Nothing to copy yet',
            txtDownloaded: 'TXT downloaded.',
            noDownloadContent: 'Nothing to download yet',
            readFailed: 'Failed to read subtitles. Please retry later or copy debug info for feedback.',
            readFailedText: 'Failed to read subtitles. Please retry later.\n\nIf the problem continues, click “Copy debug info” for feedback.',
            trackNoBodyStatus: 'This subtitle track has no readable text.',
            trackNoBodyText: 'A subtitle track was found, but no subtitle text could be parsed.\n\nTry another track or copy debug info for feedback.',
            trackNoBodyToast: 'No subtitle text parsed',
            trackReadFailedStatus: 'Failed to read this subtitle track. Please try another track.',
            trackReadFailedText: 'This subtitle track failed to load.\n\nTry another track or copy debug info for feedback.',
            trackReadFailedToast: 'Failed to read subtitle track',
            lineCount: '{count} lines',
            segmentNotLoaded: 'Status: Not loaded',
            segmentAuto: 'Status: Segmented',
            segmentChapters: 'Status: Segmented by {count} chapters',
            emptyTrackLoading: 'Searching for subtitles…',
            emptyTrack: 'No subtitle tracks yet',
            settingsTitle: 'Settings',
            appearance: 'Appearance',
            themeAuto: 'Auto',
            themeLight: 'Light',
            themeDark: 'Dark',
            language: 'Language',
            languageChinese: 'Chinese',
            languageEnglish: 'English',
            autoThemeHelp: 'Auto follows the current Bilibili page appearance when possible.',
            noSubtitleReasonOk:
                'No readable AI/CC subtitles were found for this video.\n\n' +
                'If subtitles are visible inside the video image, they may be hard subtitles and cannot be read directly.\n\n' +
                'You can also enable the player CC/subtitle button, then click “Read subtitles” again.',
            noSubtitleReason:
                'No readable AI/CC subtitles were found for this video.\n\n' +
                'Try enabling the player CC/subtitle button, then click “Read subtitles” again.',
        },
    };

    const state = {
        videoInfo: null,
        tracks: [],
        rows: [],
        chapters: [],
        currentTrack: null,
        panelOpen: false,
        loading: false,
        view: 'main',
        settings: loadSettings(),
        statusKey: 'initialVideo',
        statusVars: null,
        suppressFabClick: false,
        dragState: null,
        fabDragState: null,
        resizeState: null,
        debug: {
            resolverAttempts: [],
            capturedUrls: [],
        },
    };

    function log(...args) {
        console.log(LOG_PREFIX, ...args);
    }

    function getWin() {
        try {
            return typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
        } catch {
            return window;
        }
    }

    // 中文：localStorage 只保存 UI 偏好，不保存字幕正文、URL 响应、debug 或账号相关信息。
    // EN: localStorage stores UI preferences only, never subtitle text, response URLs, debug payloads, or account data.
    function normalizePosition(position) {
        if (!position || typeof position !== 'object') return null;

        const left = Number(position.left);
        const top = Number(position.top);

        if (!Number.isFinite(left) || !Number.isFinite(top)) return null;

        return { left, top };
    }

    function normalizePanelRect(rect) {
        if (!rect || typeof rect !== 'object') return null;

        const left = Number(rect.left);
        const top = Number(rect.top);
        const width = Number(rect.width);
        const height = Number(rect.height);

        if (![left, top, width, height].every(Number.isFinite)) return null;

        return { left, top, width, height };
    }

    function migratePanelRect(raw) {
        const panelRect = normalizePanelRect(raw?.panelRect);
        if (panelRect) return panelRect;

        // 中文：兼容 Round 4.1 的旧字段，将 panelPosition + panelSize 迁移为统一 panelRect。
        // EN: Migrate the older Round 4.1 panelPosition + panelSize fields into the unified panelRect shape.
        const oldPosition = normalizePosition(raw?.panelPosition);
        if (!oldPosition) return null;

        const oldSize = raw?.panelSize && typeof raw.panelSize === 'object'
            ? {
                width: Number(raw.panelSize.width),
                height: Number(raw.panelSize.height),
            }
            : null;

        return normalizePanelRect({
            left: oldPosition.left,
            top: oldPosition.top,
            width: Number.isFinite(oldSize?.width) ? oldSize.width : DEFAULT_PANEL_SIZE.width,
            height: Number.isFinite(oldSize?.height) ? oldSize.height : DEFAULT_PANEL_SIZE.height,
        });
    }

    function normalizeSettings(raw) {
        const settings = {
            ...DEFAULT_SETTINGS,
            ...(raw && typeof raw === 'object' ? raw : {}),
        };

        if (!['auto', 'light', 'dark'].includes(settings.theme)) {
            settings.theme = DEFAULT_SETTINGS.theme;
        }

        if (!['zh-CN', 'en'].includes(settings.language)) {
            settings.language = DEFAULT_SETTINGS.language;
        }

        settings.fabPosition = normalizePosition(settings.fabPosition);
        settings.panelRect = migratePanelRect(raw && typeof raw === 'object' ? raw : settings);

        return settings;
    }

    function loadSettings() {
        try {
            const raw = localStorage.getItem(SETTINGS_KEY);
            if (!raw) return { ...DEFAULT_SETTINGS };
            return normalizeSettings(JSON.parse(raw));
        } catch {
            return { ...DEFAULT_SETTINGS };
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify({
                theme: state.settings.theme,
                language: state.settings.language,
                fabPosition: state.settings.fabPosition,
                panelRect: state.settings.panelRect,
            }));
        } catch {}
    }

    function t(key, vars = {}) {
        const lang = state?.settings?.language || DEFAULT_SETTINGS.language;
        const dict = I18N[lang] || I18N[DEFAULT_SETTINGS.language];
        const fallback = I18N[DEFAULT_SETTINGS.language] || {};
        let text = dict[key] ?? fallback[key] ?? key;

        for (const [name, value] of Object.entries(vars || {})) {
            text = text.replaceAll(`{${name}}`, String(value));
        }

        return text;
    }

    function detectAutoTheme() {
        try {
            if (document.documentElement.classList.contains('bili_dark')) return 'dark';
        } catch {}

        try {
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                return 'dark';
            }
        } catch {}

        return 'light';
    }

    function getAppliedTheme() {
        if (state.settings.theme === 'light' || state.settings.theme === 'dark') {
            return state.settings.theme;
        }

        return detectAutoTheme();
    }

    function applyTheme() {
        const root = document.getElementById('bsl-root');
        if (!root) return;

        root.dataset.bsrThemeMode = state.settings.theme;
        root.dataset.bsrTheme = getAppliedTheme();
    }

    // 中文：panelRect 是移动和缩放的单一事实来源，避免位置和尺寸分散保存后互相覆盖。
    // EN: panelRect is the single source of truth for movement and resizing, avoiding split position/size state.
    function updateSettings(next) {
        state.settings = normalizeSettings({
            ...state.settings,
            ...next,
        });

        saveSettings();
        applyTheme();
        renderI18n();
    }

    function clampNumber(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function getViewportSize() {
        return {
            width: Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0, 1),
            height: Math.max(document.documentElement.clientHeight || 0, window.innerHeight || 0, 1),
        };
    }

    function setImportantStyle(element, property, value) {
        if (!element) return;
        element.style.setProperty(property, value, 'important');
    }

    function getDragPoint(event) {
        const touch = event.touches?.[0] || event.changedTouches?.[0];
        return {
            x: touch ? touch.clientX : event.clientX,
            y: touch ? touch.clientY : event.clientY,
        };
    }

    function getDefaultPanelRect() {
        const viewport = getViewportSize();
        const width = Math.min(DEFAULT_PANEL_SIZE.width, Math.max(280, viewport.width - PANEL_MARGIN * 2));
        const height = Math.min(DEFAULT_PANEL_SIZE.height, Math.max(280, viewport.height - PANEL_MARGIN * 2));

        return {
            left: viewport.width - width - 20,
            top: 96,
            width,
            height,
        };
    }

    function clampPanelRect(rect) {
        const viewport = getViewportSize();
        const maxWidth = Math.max(280, viewport.width - PANEL_MARGIN * 2);
        const maxHeight = Math.max(280, viewport.height - PANEL_MARGIN * 2);
        const minWidth = Math.min(PANEL_MIN_WIDTH, maxWidth);
        const minHeight = Math.min(PANEL_MIN_HEIGHT, maxHeight);
        const source = rect || getDefaultPanelRect();
        const width = clampNumber(Number(source.width) || DEFAULT_PANEL_SIZE.width, minWidth, maxWidth);
        const height = clampNumber(Number(source.height) || DEFAULT_PANEL_SIZE.height, minHeight, maxHeight);
        const maxLeft = Math.max(PANEL_MARGIN, viewport.width - width - PANEL_MARGIN);
        const maxTop = Math.max(PANEL_MARGIN, viewport.height - 44 - PANEL_MARGIN);
        const defaultRect = getDefaultPanelRect();

        return {
            left: clampNumber(Number.isFinite(Number(source.left)) ? Number(source.left) : defaultRect.left, PANEL_MARGIN, maxLeft),
            top: clampNumber(Number.isFinite(Number(source.top)) ? Number(source.top) : defaultRect.top, PANEL_MARGIN, maxTop),
            width,
            height,
        };
    }

    function applyPanelRect(rect, shouldSave = false) {
        const panel = document.getElementById('bsl-panel');
        if (!panel) return null;

        const next = clampPanelRect(rect);
        setImportantStyle(panel, 'position', 'fixed');
        setImportantStyle(panel, 'left', `${Math.round(next.left)}px`);
        setImportantStyle(panel, 'top', `${Math.round(next.top)}px`);
        setImportantStyle(panel, 'width', `${Math.round(next.width)}px`);
        setImportantStyle(panel, 'height', `${Math.round(next.height)}px`);
        setImportantStyle(panel, 'right', 'auto');
        setImportantStyle(panel, 'bottom', 'auto');
        setImportantStyle(panel, 'transform', 'none');

        if (shouldSave) {
            state.settings = normalizeSettings({
                ...state.settings,
                panelRect: next,
            });
            saveSettings();
        }

        return next;
    }

    function savePanelRectFromElement() {
        const panel = document.getElementById('bsl-panel');
        if (!panel) return;

        const rect = panel.getBoundingClientRect();
        applyPanelRect({
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
        }, true);
    }

    function getDefaultFabPosition() {
        const viewport = getViewportSize();
        return clampFabPosition({
            left: viewport.width - DEFAULT_FAB_SIZE.width - 28,
            top: 92,
        });
    }

    function clampFabPosition(position) {
        const viewport = getViewportSize();
        const maxLeft = Math.max(PANEL_MARGIN, viewport.width - DEFAULT_FAB_SIZE.width - PANEL_MARGIN);
        const maxTop = Math.max(PANEL_MARGIN, viewport.height - DEFAULT_FAB_SIZE.height - PANEL_MARGIN);
        const source = position || {};
        const fallback = {
            left: viewport.width - DEFAULT_FAB_SIZE.width - 28,
            top: 92,
        };

        return {
            left: clampNumber(Number.isFinite(Number(source.left)) ? Number(source.left) : fallback.left, PANEL_MARGIN, maxLeft),
            top: clampNumber(Number.isFinite(Number(source.top)) ? Number(source.top) : fallback.top, PANEL_MARGIN, maxTop),
        };
    }

    function applyFabPosition(position, shouldSave = false) {
        const fab = document.getElementById('bsl-fab');
        if (!fab) return null;

        const next = clampFabPosition(position);
        setImportantStyle(fab, 'position', 'fixed');
        setImportantStyle(fab, 'left', `${Math.round(next.left)}px`);
        setImportantStyle(fab, 'top', `${Math.round(next.top)}px`);
        setImportantStyle(fab, 'right', 'auto');
        setImportantStyle(fab, 'bottom', 'auto');
        setImportantStyle(fab, 'transform', 'none');

        if (shouldSave) {
            state.settings = normalizeSettings({
                ...state.settings,
                fabPosition: next,
            });
            saveSettings();
        }

        return next;
    }

    function applySavedRects(shouldSave = false) {
        applyFabPosition(state.settings.fabPosition || getDefaultFabPosition(), shouldSave && Boolean(state.settings.fabPosition));
        applyPanelRect(state.settings.panelRect || getDefaultPanelRect(), shouldSave && Boolean(state.settings.panelRect));
    }

    function resetPositions() {
        state.settings = normalizeSettings({
            ...state.settings,
            fabPosition: null,
            panelRect: null,
        });
        saveSettings();
        applySavedRects(false);
        toast('positionReset');
    }

    function canStartPanelDrag(event) {
        return !event.target.closest('button, input, textarea, select, label, a, .bsl-resize-handle, .bsl-header-actions');
    }

    function startDrag(target, kind, event) {
        if (!target) return;
        if (event.button !== undefined && event.button !== 0) return;
        if (kind === 'panel' && !canStartPanelDrag(event)) return;

        const point = getDragPoint(event);
        const rect = target.getBoundingClientRect();
        const dragState = {
            kind,
            target,
            startX: point.x,
            startY: point.y,
            startLeft: rect.left,
            startTop: rect.top,
            width: rect.width,
            height: rect.height,
            dragging: false,
        };

        if (kind === 'panel') {
            state.dragState = dragState;
            applyPanelRect(rect, false);
        } else {
            state.fabDragState = dragState;
            applyFabPosition(rect, false);
        }

        event.preventDefault();
        event.stopPropagation();

        document.addEventListener('mousemove', onDragMove, true);
        document.addEventListener('mouseup', onDragEnd, true);
        document.addEventListener('touchmove', onDragMove, { capture: true, passive: false });
        document.addEventListener('touchend', onDragEnd, true);
        document.addEventListener('touchcancel', onDragEnd, true);
    }

    function getActiveDragState() {
        return state.dragState || state.fabDragState || null;
    }

    function onDragMove(event) {
        const drag = getActiveDragState();
        if (!drag) return;

        const point = getDragPoint(event);
        const dx = point.x - drag.startX;
        const dy = point.y - drag.startY;

        if (!drag.dragging && Math.hypot(dx, dy) < 4) return;

        drag.dragging = true;
        drag.target.classList.add('is-dragging');
        document.body.classList.add('bsl-dragging');

        if (drag.kind === 'panel') {
            applyPanelRect({
                left: drag.startLeft + dx,
                top: drag.startTop + dy,
                width: drag.width,
                height: drag.height,
            }, false);
        } else {
            applyFabPosition({
                left: drag.startLeft + dx,
                top: drag.startTop + dy,
            }, false);
        }

        event.preventDefault();
        event.stopPropagation();
    }

    function onDragEnd(event) {
        const drag = getActiveDragState();

        document.removeEventListener('mousemove', onDragMove, true);
        document.removeEventListener('mouseup', onDragEnd, true);
        document.removeEventListener('touchmove', onDragMove, true);
        document.removeEventListener('touchend', onDragEnd, true);
        document.removeEventListener('touchcancel', onDragEnd, true);

        if (!drag) return;

        drag.target.classList.remove('is-dragging');
        document.body.classList.remove('bsl-dragging');

        if (drag.dragging) {
            if (drag.kind === 'panel') {
                savePanelRectFromElement();
            } else {
                const rect = drag.target.getBoundingClientRect();
                applyFabPosition({ left: rect.left, top: rect.top }, true);
                state.suppressFabClick = true;
                setTimeout(() => {
                    state.suppressFabClick = false;
                }, 0);
            }
        }

        state.dragState = null;
        state.fabDragState = null;

        event.preventDefault();
        event.stopPropagation();
    }

    function startResize(direction, event) {
        const panel = document.getElementById('bsl-panel');
        if (!panel) return;
        if (event.button !== undefined && event.button !== 0) return;

        const point = getDragPoint(event);
        const rect = panel.getBoundingClientRect();
        state.resizeState = {
            direction,
            startX: point.x,
            startY: point.y,
            startLeft: rect.left,
            startTop: rect.top,
            startWidth: rect.width,
            startHeight: rect.height,
        };

        applyPanelRect(rect, false);
        panel.classList.add('is-resizing');
        document.body.classList.add('bsl-dragging');

        event.preventDefault();
        event.stopPropagation();

        document.addEventListener('mousemove', onResizeMove, true);
        document.addEventListener('mouseup', onResizeEnd, true);
        document.addEventListener('touchmove', onResizeMove, { capture: true, passive: false });
        document.addEventListener('touchend', onResizeEnd, true);
        document.addEventListener('touchcancel', onResizeEnd, true);
    }

    function onResizeMove(event) {
        const resize = state.resizeState;
        if (!resize) return;

        const point = getDragPoint(event);
        const dx = point.x - resize.startX;
        const dy = point.y - resize.startY;
        let width = resize.startWidth;
        let height = resize.startHeight;

        if (resize.direction.includes('e')) {
            width = resize.startWidth + dx;
        }

        if (resize.direction.includes('s')) {
            height = resize.startHeight + dy;
        }

        applyPanelRect({
            left: resize.startLeft,
            top: resize.startTop,
            width,
            height,
        }, false);

        event.preventDefault();
        event.stopPropagation();
    }

    function onResizeEnd(event) {
        const panel = document.getElementById('bsl-panel');

        document.removeEventListener('mousemove', onResizeMove, true);
        document.removeEventListener('mouseup', onResizeEnd, true);
        document.removeEventListener('touchmove', onResizeMove, true);
        document.removeEventListener('touchend', onResizeEnd, true);
        document.removeEventListener('touchcancel', onResizeEnd, true);

        if (panel && state.resizeState) {
            panel.classList.remove('is-resizing');
            savePanelRectFromElement();
        }

        document.body.classList.remove('bsl-dragging');
        state.resizeState = null;

        event.preventDefault();
        event.stopPropagation();
    }

    function setupPositioning() {
        const fab = document.getElementById('bsl-fab');
        const panel = document.getElementById('bsl-panel');
        const header = panel?.querySelector('.bsl-header');

        applySavedRects(false);

        fab?.addEventListener('mousedown', event => startDrag(fab, 'fab', event), true);
        fab?.addEventListener('touchstart', event => startDrag(fab, 'fab', event), { capture: true, passive: false });
        header?.addEventListener('mousedown', event => startDrag(panel, 'panel', event), true);
        header?.addEventListener('touchstart', event => startDrag(panel, 'panel', event), { capture: true, passive: false });

        panel?.querySelectorAll('.bsl-resize-handle').forEach(handle => {
            const direction = handle.dataset.resize || 'se';
            handle.addEventListener('mousedown', event => startResize(direction, event), true);
            handle.addEventListener('touchstart', event => startResize(direction, event), { capture: true, passive: false });
        });

        window.addEventListener('resize', () => applySavedRects(true));
    }

    function setupThemeWatchers() {
        try {
            const observer = new MutationObserver(() => {
                if (state.settings.theme === 'auto') applyTheme();
            });
            observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        } catch {}

        try {
            const media = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
            if (!media) return;

            const onChange = () => {
                if (state.settings.theme === 'auto') applyTheme();
            };

            if (typeof media.addEventListener === 'function') {
                media.addEventListener('change', onChange);
            } else if (typeof media.addListener === 'function') {
                media.addListener(onChange);
            }
        } catch {}
    }

    function setView(view) {
        // 中文：当前只有 main/settings/more 三个面板内视图，切换视图不能清空字幕内容。
        // EN: The panel has only main/settings/more views; switching views must not clear subtitle text.
        state.view = ['settings', 'more'].includes(view) ? view : 'main';

        const root = document.getElementById('bsl-root');
        if (root) root.dataset.bsrView = state.view;
    }

    function renderI18n() {
        const root = document.getElementById('bsl-root');
        if (!root) return;

        root.querySelectorAll('[data-i18n]').forEach(node => {
            node.textContent = t(node.dataset.i18n);
        });

        root.querySelectorAll('[data-i18n-title]').forEach(node => {
            node.title = t(node.dataset.i18nTitle);
        });

        root.querySelectorAll('[data-i18n-placeholder]').forEach(node => {
            node.placeholder = t(node.dataset.i18nPlaceholder);
        });

        root.querySelectorAll('input[name="bsr-theme"]').forEach(input => {
            input.checked = input.value === state.settings.theme;
        });

        root.querySelectorAll('input[name="bsr-language"]').forEach(input => {
            input.checked = input.value === state.settings.language;
        });

        if (state.statusKey) {
            setStatus(state.statusKey, state.statusVars);
        }

        setCount();
        setSegmentInfo();
        renderTracks();
    }

    function normalizeUrl(url) {
        if (!url) return '';
        url = String(url).replace(/&amp;/g, '&');
        if (url.startsWith('//')) return 'https:' + url;
        if (url.startsWith('/')) return location.origin + url;
        return url;
    }

    function isBadSubtitleV2Url(url) {
        url = String(url || '');

        return (
            /subtitle\.bilibili\.com/i.test(url) &&
            (
                /%(0[0-9A-F]|1[0-9A-F]|7F)/i.test(url) ||
                /[\u0000-\u001F\u007F]/.test(url)
            )
        );
    }

    function isSubtitleFileUrl(url) {
        url = normalizeUrl(url);

        if (isBadSubtitleV2Url(url)) return false;

        return (
            /aisubtitle\.hdslb\.com\/bfs\/ai_subtitle/i.test(url) ||
            /\/bfs\/ai_subtitle\//i.test(url) ||
            /\/bfs\/subtitle\//i.test(url) ||
            /subtitle\.bilibili\.com/i.test(url)
        );
    }

    function isResolverUrl(url) {
        url = normalizeUrl(url);

        return (
            /api\.bilibili\.com\/x\/v2\/subtitle\/web\/view/i.test(url) ||
            /api\.bilibili\.com\/x\/player\/wbi\/v2/i.test(url) ||
            /api\.bilibili\.com\/x\/player\/v2/i.test(url)
        );
    }

    function isNoiseUrl(url) {
        url = normalizeUrl(url);

        return (
            /\/x\/v2\/dm\/web\/view/i.test(url) ||
            /without_subtitle=true/i.test(url) ||
            /data\.bilibili\.com\/log/i.test(url) ||
            /\/x\/player\/online\/total/i.test(url) ||
            /\/x\/player\/videoshot/i.test(url)
        );
    }

    function shouldCaptureUrl(url) {
        url = normalizeUrl(url);

        if (!url) return false;
        if (isNoiseUrl(url)) return false;

        return isSubtitleFileUrl(url) || isResolverUrl(url) || /subtitle|view_points|viewpoints/i.test(url);
    }

    function getStore() {
        const w = getWin();

        if (!w.__BSL_STABLE_STORE__) {
            w.__BSL_STABLE_STORE__ = {
                tracks: [],
                subtitleBodies: [],
                resolverResponses: [],
                urls: [],
                chapters: [],
            };
        }

        return w.__BSL_STABLE_STORE__;
    }

    function resetStoreForCurrentVideo() {
        const store = getStore();

        store.tracks = [];
        store.subtitleBodies = [];
        store.resolverResponses = [];
        store.urls = [];
        store.chapters = [];
    }

    function getRawSubtitleUrl(raw, fallbackUrl = '') {
        if (!raw || typeof raw !== 'object') return fallbackUrl || '';

        return (
            raw.subtitle_url ||
            raw.subtitleUrl ||
            raw.subtitleURL ||
            raw.baseUrl ||
            raw.url ||
            raw.subtitle_url_v2 ||
            raw.subtitleUrlV2 ||
            raw.subtitleURLV2 ||
            raw.baseUrlV2 ||
            raw.url_v2 ||
            fallbackUrl ||
            ''
        );
    }

    function normalizeTrackLanguage(track) {
        const raw = track?.raw || {};
        return String(track?.lan || raw.lan || raw.language || raw.languageCode || '').trim();
    }

    function canonicalSubtitlePath(url) {
        const normalized = normalizeUrl(url);
        if (!normalized) return '';

        try {
            const parsed = new URL(normalized);
            return `${parsed.hostname.toLowerCase()}${parsed.pathname}`;
        } catch {
            return normalized.replace(/[?#].*$/, '');
        }
    }

    // 中文：字幕轨道 canonical key 会移除 auth_key 等临时参数，避免同一字幕因不同 resolver 来源重复出现。
    // EN: Track canonical keys strip volatile params so equivalent tracks from several resolvers merge.
    function makeTrackCanonicalKey(track) {
        const raw = track?.raw || {};
        const lan = normalizeTrackLanguage(track);
        const label = String(track?.label || raw.lan_doc || raw.name || '').trim().toLowerCase();
        const idStr = raw.id_str || raw.subtitle_id_str || track?.id_str || '';

        if (idStr) return `id_str:${String(idStr)}:${lan}`;

        const rawId = raw.id ?? raw.subtitle_id ?? raw.sid ?? track?.rawId;
        if (rawId != null && rawId !== '') return `id:${String(rawId)}:${lan}`;

        const rawUrl = getRawSubtitleUrl(raw, track?.url || '');
        const path = canonicalSubtitlePath(rawUrl);
        if (path) return `url:${path}:${lan}`;

        return `fallback:${lan}:${label}:${track?.type || ''}:${canonicalSubtitlePath(track?.url || '')}`;
    }

    function normalizeResolverSources(track) {
        const sources = [];

        if (Array.isArray(track?.resolverSources)) sources.push(...track.resolverSources);
        if (track?.resolverSourceType) sources.push(track.resolverSourceType);
        if (track?.source) sources.push(track.source);

        return [...new Set(sources.filter(Boolean))];
    }

    function mergeMatchCurrentVideo(left, right) {
        const values = [left, right];
        if (values.includes(true)) return true;
        if (values.includes(false)) return false;
        return 'unknown';
    }

    function rawCompletenessScore(raw) {
        if (!raw || typeof raw !== 'object') return 0;

        let score = Object.keys(raw).length;
        if (raw.id_str) score += 10;
        if (raw.subtitle_url) score += 8;
        if (raw.subtitle_url_v2) score += 4;
        if (raw.lan_doc) score += 3;
        if (raw.ai_type != null || raw.ai_status != null) score += 2;
        return score;
    }

    function choosePreferredSubtitleUrl(currentUrl, nextUrl) {
        const current = normalizeUrl(currentUrl);
        const next = normalizeUrl(nextUrl);

        if (!current) return next;
        if (!next) return current;
        if (isBadSubtitleV2Url(current) && !isBadSubtitleV2Url(next)) return next;
        if (/subtitle_url_v2|v2/i.test(current) && !/subtitle_url_v2|v2/i.test(next)) return next;
        return current;
    }

    function subtitleUrlPathContainsAidCid(url, info = state.videoInfo) {
        if (!url || !info?.aid || !info?.cid) return false;

        try {
            const path = new URL(normalizeUrl(url)).pathname;
            const aid = String(info.aid);
            const cid = String(info.cid);

            return path.includes(`${aid}${cid}`) || (path.includes(aid) && path.includes(cid));
        } catch {
            const value = String(url);
            return value.includes(`${info.aid}${info.cid}`) || (value.includes(String(info.aid)) && value.includes(String(info.cid)));
        }
    }

    function getTrackUrlHostPath(track) {
        try {
            const parsed = new URL(normalizeUrl(track?.url || ''));
            return {
                host: parsed.hostname,
                path: parsed.pathname,
            };
        } catch {
            return {
                host: '',
                path: '',
            };
        }
    }

    function normalizeDisplayText(value) {
        return String(value || '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function getNormalizedLanGroup(track) {
        const raw = track?.raw || {};
        const lan = String(track?.lan || raw.lan || raw.language || raw.languageCode || '').toLowerCase();
        const label = String(track?.label || track?.lan_doc || raw.lan_doc || '').toLowerCase();
        const text = `${lan} ${label}`;

        if (/ai-zh|zh|zho|chi|中文|简体|簡體|繁体|繁體|chinese/.test(text)) return 'zh';
        if (/(^|[-_ ])en|english|英语|英文/.test(text)) return 'en';
        if (/ja|jp|jpn|日本|日语|日語/.test(text)) return 'ja';
        if (/es|spa|español|spanish|西班牙/.test(text)) return 'es';
        if (/ar|ara|arabic|العربية|阿拉伯/.test(text)) return 'ar';
        if (/pt|por|portugu[eê]s|portuguese|葡萄牙/.test(text)) return 'pt';

        return lan || normalizeDisplayText(label) || 'unknown';
    }

    function makeDisplayGroupKey(track) {
        const lanGroup = getNormalizedLanGroup(track);
        const aiCategory = isAITrack(track) ? 'ai' : (isManualTrack(track) ? 'manual' : 'unknown');
        const kind = aiCategory;

        return `${lanGroup}:${kind}:${aiCategory}`;
    }

    function sourceRank(sourceTrust) {
        return {
            strong: 1,
            medium: 2,
            weak: 3,
            suspicious: 4,
        }[sourceTrust] || 5;
    }

    function classifyTrackTrust(track) {
        const resolverSources = normalizeResolverSources(track);
        const proofs = [];
        const suspiciousReasons = [];
        const sourceText = resolverSources.join(' ');
        const matched = track.matchCurrentVideo === true;
        const pathContainsAidCid = subtitleUrlPathContainsAidCid(track.url);
        const fromWbi = /player-wbi-v2/i.test(sourceText);
        const fromPerformance = /performance/i.test(track.discovery || '') || /performance/i.test(sourceText);
        const fromCaptured = /network-json|network-body|resolver-body|capture/i.test(track.source || '') && isSupportedVideoPage();
        const fromPlayerV2 = /player-v2/i.test(sourceText);

        if (matched) proofs.push('resolver-url-matched-current-video');
        if (pathContainsAidCid) proofs.push('subtitle-url-path-contains-current-aid-cid');
        if (fromWbi) proofs.push('player-wbi-v2-source');
        if (fromPerformance) proofs.push('performance-captured-source');
        if (fromCaptured) proofs.push('captured-subtitle-source-on-supported-page');

        let sourceTrust = 'weak';

        if ((fromWbi && matched) || pathContainsAidCid || fromCaptured || (fromPerformance && matched)) {
            sourceTrust = 'strong';
        } else if (fromPlayerV2 && matched && track.url) {
            sourceTrust = 'medium';
            if (!pathContainsAidCid) {
                suspiciousReasons.push('player-v2-url-path-lacks-current-aid-cid');
            }
        } else if (!matched) {
            sourceTrust = 'suspicious';
            suspiciousReasons.push('resolver-url-not-confirmed-current-video');
        }

        return {
            sourceTrust,
            currentVideoProof: proofs,
            suspiciousReasons,
            urlPathContainsAidCid: pathContainsAidCid,
        };
    }

    function normalizeTrackForStore(track, fallbackId) {
        const raw = track.raw || null;
        const url = normalizeUrl(getRawSubtitleUrl(raw, track.url));

        if (!isSubtitleFileUrl(url)) return null;
        if (isNoiseUrl(url)) return null;

        const resolverSources = normalizeResolverSources(track);
        const normalized = {
            ...track,
            id: String(track.id || fallbackId),
            label: track.label || raw?.lan_doc || `字幕 ${fallbackId}`,
            type: track.type || (/ai_subtitle|aisubtitle/i.test(url) ? 'AI' : 'CC'),
            lan: track.lan || raw?.lan || '',
            lan_doc: track.lan_doc || raw?.lan_doc || '',
            url,
            source: track.source || 'capture',
            raw,
            capturedBody: track.capturedBody || null,
            resolverSources,
            matchCurrentVideo: track.matchCurrentVideo ?? 'unknown',
            matchCurrentVideoReason: track.matchCurrentVideoReason || '',
        };

        normalized.canonicalKey = makeTrackCanonicalKey(normalized);
        normalized.displayGroupKey = makeDisplayGroupKey(normalized);
        Object.assign(normalized, classifyTrackTrust(normalized));
        normalized.isDisplaySuppressed = Boolean(normalized.isDisplaySuppressed);
        normalized.suppressedReason = normalized.suppressedReason || '';
        normalized.alternativeOf = normalized.alternativeOf || '';
        return normalized;
    }

    function mergeTracks(existing, incoming) {
        const resolverSources = [...new Set([
            ...normalizeResolverSources(existing),
            ...normalizeResolverSources(incoming),
        ])];
        const matchCurrentVideo = mergeMatchCurrentVideo(existing.matchCurrentVideo, incoming.matchCurrentVideo);
        const sourceTrust =
            sourceRank(incoming.sourceTrust) < sourceRank(existing.sourceTrust)
                ? incoming.sourceTrust
                : existing.sourceTrust;
        const currentVideoProof = [...new Set([
            ...(existing.currentVideoProof || []),
            ...(incoming.currentVideoProof || []),
        ])];
        const suspiciousReasons = [...new Set([
            ...(existing.suspiciousReasons || []),
            ...(incoming.suspiciousReasons || []),
        ])];
        const raw =
            rawCompletenessScore(incoming.raw) > rawCompletenessScore(existing.raw)
                ? incoming.raw
                : existing.raw;
        const url = choosePreferredSubtitleUrl(existing.url, incoming.url);

        return {
            ...existing,
            ...incoming,
            id: existing.id,
            label: existing.label || incoming.label,
            type: existing.type || incoming.type,
            lan: existing.lan || incoming.lan,
            lan_doc: existing.lan_doc || incoming.lan_doc,
            url,
            raw,
            capturedBody: existing.capturedBody || incoming.capturedBody || null,
            resolverSources,
            matchCurrentVideo,
            matchCurrentVideoReason:
                matchCurrentVideo === true
                    ? 'matched-current-video'
                    : (incoming.matchCurrentVideoReason || existing.matchCurrentVideoReason || ''),
            canonicalKey: existing.canonicalKey || incoming.canonicalKey,
            displayGroupKey: existing.displayGroupKey || incoming.displayGroupKey,
            sourceTrust,
            currentVideoProof,
            suspiciousReasons,
            urlPathContainsAidCid: existing.urlPathContainsAidCid || incoming.urlPathContainsAidCid || subtitleUrlPathContainsAidCid(url),
            isDisplaySuppressed: existing.isDisplaySuppressed || incoming.isDisplaySuppressed || false,
            suppressedReason: existing.suppressedReason || incoming.suppressedReason || '',
            alternativeOf: existing.alternativeOf || incoming.alternativeOf || '',
        };
    }

    function addTrack(track) {
        if (!track || !track.url) return;

        const store = getStore();
        const incoming = normalizeTrackForStore(track, store.tracks.length + 1);
        if (!incoming) return;

        const index = store.tracks.findIndex(item => item.canonicalKey === incoming.canonicalKey);

        if (index >= 0) {
            store.tracks[index] = mergeTracks(store.tracks[index], incoming);
        } else {
            store.tracks.push(incoming);
        }
    }

    function addChapters(chapters, source = 'unknown') {
        if (!Array.isArray(chapters) || chapters.length === 0) return;

        const store = getStore();

        chapters.forEach(chapter => {
            if (!chapter || !Number.isFinite(Number(chapter.from))) return;

            store.chapters.push({
                title: chapter.title || chapter.content || chapter.name || '未命名分节',
                from: Number(chapter.from),
                to: Number.isFinite(Number(chapter.to)) ? Number(chapter.to) : null,
                source,
            });
        });
    }

    function normalizeChapterTitle(title) {
        return String(title || '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function roundChapterTime(value) {
        const number = Number(value);
        return Number.isFinite(number) ? Math.round(number * 100) / 100 : null;
    }

    function makeChapterKey(chapter) {
        return `${normalizeChapterTitle(chapter.title || chapter.content || chapter.name)}:${roundChapterTime(chapter.from ?? chapter.start ?? chapter.start_time)}:${roundChapterTime(chapter.to ?? chapter.end ?? chapter.end_time)}`;
    }

    // 中文：覆盖旧的 append-only 章节入库逻辑，避免多个 resolver 返回同一组章节时膨胀 storeBrief.chapterCount。
    // EN: Overrides the older append-only chapter store path so repeated resolver chapter lists are de-duplicated.
    function addChapters(chapters, source = 'unknown') {
        if (!Array.isArray(chapters) || chapters.length === 0) return;

        const store = getStore();
        const before = store.chapters.length;
        const seen = new Set(store.chapters.map(makeChapterKey));
        let attempted = 0;
        let added = 0;

        chapters.forEach(chapter => {
            if (!chapter || !Number.isFinite(Number(chapter.from))) return;
            attempted += 1;

            const normalized = {
                title: chapter.title || chapter.content || chapter.name || '未命名章节',
                from: Number(chapter.from),
                to: Number.isFinite(Number(chapter.to)) ? Number(chapter.to) : null,
                source,
            };
            const key = makeChapterKey(normalized);

            if (seen.has(key)) return;

            seen.add(key);
            store.chapters.push(normalized);
            added += 1;
        });

        if (state.debug) {
            state.debug.chapterCountBeforeDedupe = Number(state.debug.chapterCountBeforeDedupe || 0) + attempted;
            state.debug.chapterCountAfterDedupe = store.chapters.length;
            state.debug.chapterDedupeDroppedCount =
                Number(state.debug.chapterDedupeDroppedCount || 0) + Math.max(0, attempted - added);
            state.debug.chapterStoreCountBeforeLastAppend = before;
        }
    }

    function decodeJsonStringLiteral(raw) {
        try {
            return JSON.parse('"' + raw + '"');
        } catch {
            return String(raw)
                .replace(/\\\//g, '/')
                .replace(/\\u002F/g, '/')
                .replace(/&amp;/g, '&');
        }
    }

    // 中文：从 B站不同 JSON 结构中提取字幕轨道，尽量兼容但不放宽到非当前视频资源。
    // EN: Extracts subtitle tracks from varied Bilibili JSON shapes while avoiding unrelated video resources.
    function extractTracksFromObject(obj, source = 'object') {
        const result = [];
        const seen = new WeakSet();

        function addCandidate(item, rawUrl, fallbackLabel, variant = '') {
            if (!rawUrl) return;

            const url = normalizeUrl(rawUrl);

            if (!isSubtitleFileUrl(url)) return;
            if (isNoiseUrl(url)) return;

            const lan = item.lan || item.language || item.languageCode || '';
            const baseLabel =
                item.lan_doc ||
                item.name?.simpleText ||
                item.name ||
                item.label ||
                lan ||
                fallbackLabel ||
                `字幕 ${result.length + 1}`;

            const isAI =
                /^ai-/i.test(lan) ||
                /AI|自动|asr|ai_subtitle/i.test(baseLabel + ' ' + url + ' ' + (item.kind || '')) ||
                Number(item.ai_type || 0) > 0 ||
                item.ai_status !== undefined;

            const variantLabel = variant ? `${baseLabel} ${variant}` : baseLabel;

            result.push({
                id: String(item.id || item.id_str || result.length + 1) + (variant ? `-${variant}` : ''),
                label: variantLabel,
                type: isAI ? (variant ? `AI-${variant}` : 'AI') : (variant ? `CC-${variant}` : 'CC'),
                lan,
                url,
                source,
                raw: item,
            });
        }

        function addFromItem(item, fallbackLabel) {
            if (!item || typeof item !== 'object') return;

            const candidates = [
                { url: item.subtitle_url, variant: '' },
                { url: item.subtitle_url_v2, variant: 'v2' },
                { url: item.subtitleUrl, variant: '' },
                { url: item.subtitleUrlV2, variant: 'v2' },
                { url: item.subtitleURL, variant: '' },
                { url: item.subtitleURLV2, variant: 'v2' },
                { url: item.baseUrl, variant: '' },
                { url: item.baseUrlV2, variant: 'v2' },
                { url: item.url, variant: '' },
                { url: item.url_v2, variant: 'v2' },
            ];

            for (const candidate of candidates) {
                addCandidate(item, candidate.url, fallbackLabel, candidate.variant);
            }
        }

        function walk(node, depth) {
            if (!node || depth > 12) return;

            if (Array.isArray(node)) {
                node.forEach((item, index) => {
                    if (item && typeof item === 'object') {
                        addFromItem(item, `字幕 ${index + 1}`);
                    }
                    walk(item, depth + 1);
                });
                return;
            }

            if (typeof node !== 'object') return;
            if (seen.has(node)) return;
            seen.add(node);

            addFromItem(node);

            for (const key in node) {
                if (!Object.prototype.hasOwnProperty.call(node, key)) continue;

                if (
                    key === 'owner' ||
                    key === 'staff' ||
                    key === 'rights' ||
                    key === 'stat' ||
                    key === 'dimension'
                ) {
                    continue;
                }

                walk(node[key], depth + 1);
            }
        }

        walk(obj, 0);
        return result;
    }

    function isAITrack(track) {
        const raw = track.raw || {};
        const url = track.url || '';
        const lan = track.lan || raw.lan || '';
        const label = track.label || raw.lan_doc || '';
        const type = track.type || '';

        return (
            /aisubtitle\.hdslb\.com/i.test(url) ||
            /\/bfs\/ai_subtitle\//i.test(url) ||
            /^ai-/i.test(lan) ||
            Number(raw.ai_type || 0) > 0 ||
            raw.ai_status !== undefined ||
            /AI|自动|asr/i.test(label + type)
        );
    }

    function isManualTrack(track) {
        const raw = track.raw || {};
        const url = track.url || '';
        const lan = track.lan || raw.lan || '';
        const type = track.type || '';

        if (isAITrack(track)) return false;

        return (
            /\/bfs\/subtitle\//i.test(url) ||
            /subtitle\.bilibili\.com/i.test(url) ||
            /CC/i.test(type) ||
            (lan && !/^ai-/i.test(lan))
        );
    }

    function isChineseTrack(track) {
        const raw = track.raw || {};
        const lan = track.lan || raw.lan || '';
        const label = track.label || raw.lan_doc || '';

        return /zh|中文|Chinese|简体|繁体/i.test(lan + label);
    }

    function isPreferredChineseTrack(track) {
        const raw = track?.raw || {};
        const lan = String(track?.lan || raw.lan || raw.language || raw.languageCode || '');
        const label = String(track?.label || track?.lan_doc || raw.lan_doc || raw.name || '');

        return /(^|[-_])zh|zh-CN|zh-Hans|zh-Hant|zho|chi|中文|简体|簡體|繁体|繁體|Chinese|ai-zh/i.test(lan + ' ' + label);
    }

    function isEnglishTrack(track) {
        const raw = track?.raw || {};
        const lan = String(track?.lan || raw.lan || raw.language || raw.languageCode || '');
        const label = String(track?.label || track?.lan_doc || raw.lan_doc || raw.name || '');

        return /(^|[-_])en|English|英语|英文/i.test(lan + ' ' + label);
    }

    function getTrackKindLabel(track) {
        if (isManualTrack(track)) {
            return 'UP主上传/人工字幕';
        }

        if (isAITrack(track)) {
            return 'AI自动字幕';
        }

        return '未知字幕';
    }

    // 中文：轨道优先级用于默认选择，优先人工/中文，再退到 AI；不改变字幕正文解析。
    // EN: Track priority chooses the default track, preferring manual/Chinese before AI without changing row parsing.
    function getTrackPriority(track) {
        const manual = isManualTrack(track);
        const ai = isAITrack(track);
        const chinese = isPreferredChineseTrack(track) || isChineseTrack(track);
        const english = isEnglishTrack(track);

        if (manual && chinese) return 1;
        if (ai && chinese) return 2;
        if (manual) return 3;
        if (english) return 4;
        if (ai) return 5;
        return 6;
    }

    function getTrackSelectionReason(track) {
        if (!track) return 'no-track';
        if (isManualTrack(track) && (isPreferredChineseTrack(track) || isChineseTrack(track))) return 'preferred-chinese-manual';
        if (isAITrack(track) && (isPreferredChineseTrack(track) || isChineseTrack(track))) return 'preferred-chinese-ai';
        if (isManualTrack(track)) return 'preferred-manual';
        if (isEnglishTrack(track)) return 'preferred-english';
        if (isAITrack(track)) return 'preferred-other-ai';
        return 'preferred-fallback';
    }

    function compareTracksForDisplay(a, b) {
        const trustDiff = sourceRank(a.sourceTrust) - sourceRank(b.sourceTrust);
        if (trustDiff !== 0) return trustDiff;

        const priorityDiff = getTrackPriority(a) - getTrackPriority(b);
        if (priorityDiff !== 0) return priorityDiff;

        const pathDiff = Number(Boolean(b.urlPathContainsAidCid)) - Number(Boolean(a.urlPathContainsAidCid));
        if (pathDiff !== 0) return pathDiff;

        const sourceScore = item => {
            const sources = normalizeResolverSources(item).join(' ');
            let score = 0;
            if (/player-wbi-v2/.test(sources)) score -= 30;
            if (/performance/.test(sources)) score -= 20;
            if (/network-json|network-body|resolver-body|capture/.test(item.source || '')) score -= 40;
            if (/player-v2-bvid/.test(sources)) score -= 5;
            if (/player-v2-aid/.test(sources)) score -= 3;
            return score;
        };

        return sourceScore(a) - sourceScore(b);
    }

    function updateTrackTrust(track, sourceTrust, reason) {
        track.sourceTrust = sourceTrust;
        track.suspiciousReasons = [...new Set([...(track.suspiciousReasons || []), reason].filter(Boolean))];
        return track;
    }

    function applyWeakFallbackTrustAdjustments(tracks) {
        const attempts = state.debug?.resolverAttempts || [];
        const wbiTrackCount = attempts
            .filter(item => item.sourceType === 'player-wbi-v2')
            .reduce((sum, item) => sum + Number(item.trackCount || 0), 0);
        const playerV2Tracks = tracks.filter(track => /player-v2/i.test(normalizeResolverSources(track).join(' ')));
        const displayGroups = new Map();

        for (const track of playerV2Tracks) {
            const key = track.displayGroupKey || makeDisplayGroupKey(track);
            const list = displayGroups.get(key) || [];
            list.push(track);
            displayGroups.set(key, list);
        }

        for (const track of tracks) {
            const hasStrongAlternative = tracks.some(other =>
                other !== track &&
                (other.displayGroupKey || makeDisplayGroupKey(other)) === (track.displayGroupKey || makeDisplayGroupKey(track)) &&
                sourceRank(other.sourceTrust) < sourceRank(track.sourceTrust)
            );
            const group = displayGroups.get(track.displayGroupKey || makeDisplayGroupKey(track)) || [];

            if (/player-v2/i.test(normalizeResolverSources(track).join(' ')) && !track.urlPathContainsAidCid) {
                updateTrackTrust(track, 'weak', 'player-v2-url-path-lacks-current-aid-cid');
            }

            if (hasStrongAlternative) {
                updateTrackTrust(track, 'weak', 'stronger-same-display-group-alternative-exists');
            }

            if (wbiTrackCount === 0 && group.length > 1 && /player-v2/i.test(normalizeResolverSources(track).join(' '))) {
                updateTrackTrust(track, 'suspicious', 'wbi-returned-zero-player-v2-multiple-same-display-group');
            }
        }

        if (state.debug) {
            state.debug.weakFallbackDebug = {
                weakPlayerV2TrackCount: tracks.filter(track => /player-v2/i.test(normalizeResolverSources(track).join(' ')) && ['weak', 'suspicious'].includes(track.sourceTrust)).length,
                wbiTrackCount,
                capturedSubtitleUrlCount: getStore().subtitleBodies.length,
                hasOnlyWeakTracks: tracks.length > 0 && tracks.every(track => ['weak', 'suspicious'].includes(track.sourceTrust)),
                lowConfidenceReason: tracks.length > 0 && tracks.every(track => ['weak', 'suspicious'].includes(track.sourceTrust))
                    ? 'only-weak-or-suspicious-tracks'
                    : '',
            };
        }

        return tracks;
    }

    function summarizeSuppressedTrack(track) {
        const hostPath = getTrackUrlHostPath(track);

        return sanitizeDebugValue({
            canonicalKey: track.canonicalKey,
            displayGroupKey: track.displayGroupKey,
            label: track.label,
            lan: track.lan,
            lan_doc: track.lan_doc,
            sourceTrust: track.sourceTrust,
            resolverSources: track.resolverSources || [],
            suspiciousReasons: track.suspiciousReasons || [],
            urlHost: hostPath.host,
            urlPathContainsAidCid: Boolean(track.urlPathContainsAidCid),
            alternativeOf: track.alternativeOf || '',
            suppressedReason: track.suppressedReason || '',
        });
    }

    function buildTrackTrustSummary() {
        const store = getStore();
        const physicalTracks = state.debug?.physicalTrackTrustSnapshot || store.tracks || [];
        const displayTracks = state.tracks || [];
        const counts = state.debug?.physicalTrackTrustCounts || {};
        const countTrust = trust => physicalTracks.filter(track => track.sourceTrust === trust).length;

        return sanitizeDebugValue({
            totalPhysicalTracks: counts.totalPhysicalTracks ?? physicalTracks.length,
            totalDisplayTracks: displayTracks.length,
            strongCount: counts.strongCount ?? countTrust('strong'),
            mediumCount: counts.mediumCount ?? countTrust('medium'),
            weakCount: counts.weakCount ?? countTrust('weak'),
            suspiciousCount: counts.suspiciousCount ?? countTrust('suspicious'),
            selectedTrackTrust: state.currentTrack?.sourceTrust || state.debug?.selectedTrackTrust || '',
            selectedTrackProof: state.currentTrack?.currentVideoProof || [],
            selectedTrackRejectedReason:
                state.debug?.readOutcome === 'low-confidence-track'
                    ? state.debug?.weakFallbackDebug?.lowConfidenceReason || 'low-confidence-track'
                    : (state.debug?.bodyReadDebug?.bodyReadErrorBrief || ''),
        });
    }

    function applyDisplayDedupe(tracks) {
        const groups = new Map();
        const suppressed = [];

        for (const track of tracks) {
            const key = track.displayGroupKey || makeDisplayGroupKey(track);
            track.displayGroupKey = key;
            const list = groups.get(key) || [];
            list.push(track);
            groups.set(key, list);
        }

        const displayTracks = [];

        for (const [key, list] of groups.entries()) {
            const sorted = [...list].sort(compareTracksForDisplay);
            const winner = sorted[0];
            winner.isDisplaySuppressed = false;
            winner.suppressedReason = '';
            winner.alternativeOf = '';
            displayTracks.push(winner);

            for (const alternative of sorted.slice(1)) {
                alternative.isDisplaySuppressed = true;
                alternative.suppressedReason = 'same-display-group-lower-trust-alternative';
                alternative.alternativeOf = winner.canonicalKey || key;
                suppressed.push(alternative);
            }
        }

        displayTracks.sort(compareTracksForDisplay);

        if (state.debug) {
            state.debug.displayDedupeDebug = {
                displayTrackCountBefore: tracks.length,
                displayTrackCountAfter: displayTracks.length,
                displaySuppressedCount: suppressed.length,
                displayKeysPreview: displayTracks.map(track => track.displayGroupKey).slice(0, 20),
                suppressedAlternativeTracks: suppressed.slice(0, 10).map(summarizeSuppressedTrack),
            };
            state.debug.suppressedAlternativeTracks = state.debug.displayDedupeDebug.suppressedAlternativeTracks;
        }

        return displayTracks;
    }

    function isMusicOrAmbienceTitle(title) {
        return /氛围|爵士|音乐|船歌|翻唱|月球|BGM|ambience|jazz|music|song|cover/i.test(String(title || ''));
    }

    function looksLikeUnrelatedSpokenRows(rows) {
        const sample = (rows || [])
            .slice(0, 12)
            .map(row => row?.content || row?.text || '')
            .join(' ');
        if (!sample) return false;

        const unrelatedHits = /麦当劳|鸡块|漢堡|汉堡|员工餐|打折|分家|投稿|LOL|红 Buff|紅 Buff|豹女|游戏 bug|VN/i.test(sample);
        const musicOnlyRows = (rows || []).slice(0, 12).filter(row => /♪|音乐|music|歌词|lyric/i.test(row?.content || row?.text || '')).length;

        return unrelatedHits || (musicOnlyRows <= 1 && sample.length > 120);
    }

    function shouldRejectSuspiciousBody(track, rows) {
        const sources = normalizeResolverSources(track).join(' ');
        const strictTrack =
            track?.sourceTrust !== 'strong' &&
            /player-v2/i.test(sources) &&
            !track?.urlPathContainsAidCid;

        return strictTrack && isMusicOrAmbienceTitle(state.videoInfo?.title || document.title) && looksLikeUnrelatedSpokenRows(rows);
    }

    function pickBestTrack(tracks) {
        if (!Array.isArray(tracks) || tracks.length === 0) return null;

        const reliable = tracks.filter(track => ['strong', 'medium'].includes(track.sourceTrust));
        if (reliable.length === 0) return null;

        return [...reliable].sort(compareTracksForDisplay)[0];
    }

    function looksLikeSubtitleRow(item) {
        if (!item || typeof item !== 'object') return false;

        const hasText =
            typeof item.content === 'string' ||
            typeof item.text === 'string' ||
            typeof item.utf8 === 'string';

        const hasTime =
            item.from !== undefined ||
            item.to !== undefined ||
            item.start !== undefined ||
            item.end !== undefined ||
            item.start_time !== undefined ||
            item.end_time !== undefined ||
            item.tStartMs !== undefined;

        return hasText && hasTime;
    }

    function rowFromAny(item) {
        const content = String(item.content ?? item.text ?? item.utf8 ?? '')
            .replace(/\s+/g, ' ')
            .trim();

        let from = Number(item.from ?? item.start ?? item.start_time ?? 0);
        let to = Number(item.to ?? item.end ?? item.end_time ?? 0);

        if (item.tStartMs !== undefined) {
            from = Number(item.tStartMs) / 1000;
            to = (Number(item.tStartMs) + Number(item.dDurationMs || 0)) / 1000;
        }

        return { from, to, content };
    }

    function extractRowsDeep(obj) {
        const candidates = [];
        const seen = new WeakSet();

        function walk(node, depth) {
            if (!node || depth > 14) return;

            if (Array.isArray(node)) {
                if (node.some(looksLikeSubtitleRow)) {
                    const rows = node
                        .filter(looksLikeSubtitleRow)
                        .map(rowFromAny)
                        .filter(row => row.content);

                    if (rows.length > 0) candidates.push(rows);
                }

                node.forEach(item => walk(item, depth + 1));
                return;
            }

            if (typeof node !== 'object') return;
            if (seen.has(node)) return;
            seen.add(node);

            for (const key in node) {
                if (!Object.prototype.hasOwnProperty.call(node, key)) continue;
                walk(node[key], depth + 1);
            }
        }

        walk(obj, 0);

        candidates.sort((a, b) => b.length - a.length);
        return candidates[0] || [];
    }

    function looksLikeChapterItem(item) {
        if (!item || typeof item !== 'object') return false;

        const title = item.content || item.title || item.name || item.text || item.label;
        const from = item.from ?? item.start ?? item.start_time ?? item.time;

        if (typeof title !== 'string') return false;
        if (!Number.isFinite(Number(from))) return false;

        const cleanTitle = title.trim();

        if (!cleanTitle) return false;
        if (cleanTitle.length > 120) return false;

        return true;
    }

    function chapterFromAny(item) {
        return {
            title: String(item.content || item.title || item.name || item.text || item.label || '未命名分节').trim(),
            from: Number(item.from ?? item.start ?? item.start_time ?? item.time ?? 0),
            to: Number(item.to ?? item.end ?? item.end_time ?? NaN),
        };
    }

    function extractChaptersFromObject(obj) {
        const candidates = [];
        const seen = new WeakSet();

        function scoreKey(key) {
            key = String(key || '').toLowerCase();

            if (/view_points|viewpoints|view_points_info|points|chapters|sections|chapter/i.test(key)) return 10;
            return 0;
        }

        function averageGap(chapters) {
            if (!Array.isArray(chapters) || chapters.length < 2) return 0;

            const sorted = chapters
                .map(c => Number(c.from))
                .filter(Number.isFinite)
                .sort((a, b) => a - b);

            if (sorted.length < 2) return 0;

            return (sorted[sorted.length - 1] - sorted[0]) / (sorted.length - 1);
        }

        function walk(node, depth, keyHint = '') {
            if (!node || depth > 12) return;

            if (Array.isArray(node)) {
                const chapterLike = node
                    .filter(looksLikeChapterItem)
                    .map(chapterFromAny)
                    .filter(chapter => chapter.title && Number.isFinite(chapter.from));

                if (chapterLike.length >= 2) {
                    const keyScore = scoreKey(keyHint);
                    const avgTitleLen = chapterLike.reduce((sum, c) => sum + c.title.length, 0) / chapterLike.length;
                    const avgGap = averageGap(chapterLike);

                    const likelyChapterArray =
                        keyScore > 0 ||
                        (
                            chapterLike.length <= 80 &&
                            avgTitleLen <= 60 &&
                            avgGap >= 30
                        );

                    if (likelyChapterArray) {
                        candidates.push({
                            score:
                                keyScore +
                                (avgTitleLen <= 50 ? 3 : 0) +
                                (chapterLike.length <= 80 ? 2 : 0) +
                                (avgGap >= 60 ? 3 : 0),
                            chapters: chapterLike,
                        });
                    }
                }

                node.forEach(item => walk(item, depth + 1, keyHint));
                return;
            }

            if (typeof node !== 'object') return;
            if (seen.has(node)) return;
            seen.add(node);

            for (const key in node) {
                if (!Object.prototype.hasOwnProperty.call(node, key)) continue;
                walk(node[key], depth + 1, key);
            }
        }

        walk(obj, 0);

        candidates.sort((a, b) => b.score - a.score || b.chapters.length - a.chapters.length);

        return normalizeChapters(candidates[0]?.chapters || []);
    }

    function normalizeChapters(chapters) {
        if (!Array.isArray(chapters)) return [];

        const cleaned = chapters
            .map(chapter => ({
                title: String(chapter.title || chapter.content || chapter.name || '未命名分节').trim(),
                from: Number(chapter.from ?? chapter.start ?? chapter.start_time ?? 0),
                to: Number(chapter.to ?? chapter.end ?? chapter.end_time ?? NaN),
                source: chapter.source || '',
            }))
            .filter(chapter => chapter.title && Number.isFinite(chapter.from))
            .sort((a, b) => a.from - b.from);

        const deduped = [];
        const seen = new Set();

        cleaned.forEach(chapter => {
            const key = `${Math.round(chapter.from)}_${chapter.title}`;
            if (seen.has(key)) return;
            seen.add(key);
            deduped.push(chapter);
        });

        for (let i = 0; i < deduped.length; i++) {
            if (!Number.isFinite(deduped[i].to) || deduped[i].to <= deduped[i].from) {
                deduped[i].to = deduped[i + 1]?.from ?? null;
            }
        }

        return deduped;
    }

    function captureResponse(url, text) {
        url = normalizeUrl(url);

        if (!text || typeof text !== 'string') return;
        if (!shouldCaptureUrl(url)) return;

        const store = getStore();

        store.urls.push({
            url,
            time: Date.now(),
        });

        state.debug.capturedUrls = store.urls.slice(-30);

        if (text.length > 8_000_000) return;

        try {
            const json = JSON.parse(text);

            const rows = extractRowsDeep(json);
            const chapters = extractChaptersFromObject(json);
            if (chapters.length > 0) addChapters(chapters, 'network-json');

            if (rows.length > 0 && isSubtitleFileUrl(url)) {
                store.subtitleBodies.push({
                    url,
                    time: Date.now(),
                    rows,
                    json,
                });

                addTrack({
                    label: '播放器已加载字幕',
                    type: 'CAPTURED',
                    url,
                    source: 'network-body',
                    capturedBody: rows,
                });
            }

            const tracks = extractTracksFromObject(json, 'network-json');
            tracks.forEach(addTrack);

            if (isResolverUrl(url)) {
                store.resolverResponses.push({
                    url,
                    time: Date.now(),
                    code: json?.code,
                    message: json?.message,
                    trackCount: tracks.length,
                    rowCount: rows.length,
                    chapterCount: chapters.length,
                    topKeys: json && typeof json === 'object' ? Object.keys(json).slice(0, 20) : [],
                });
            }
        } catch {
            const re = /"subtitle_url"\s*:\s*"((?:\\.|[^"\\])*)"/g;
            let match;
            let count = 0;

            while ((match = re.exec(text))) {
                count += 1;

                const subtitleUrl = normalizeUrl(decodeJsonStringLiteral(match[1]));

                if (isSubtitleFileUrl(subtitleUrl)) {
                    addTrack({
                        label: `页面脚本字幕 ${count}`,
                        type: 'SCRIPT',
                        url: subtitleUrl,
                        source: 'script-regex',
                    });
                }
            }
        }
    }

    function installNetworkCapture() {
        const w = getWin();

        if (w.__BSL_STABLE_PATCHED__) return;
        w.__BSL_STABLE_PATCHED__ = true;

        try {
            const originalFetch = w.fetch;

            if (typeof originalFetch === 'function') {
                w.fetch = function patchedFetch(input, init) {
                    const url = normalizeUrl(typeof input === 'string' ? input : input?.url || '');

                    return originalFetch.apply(this, arguments).then(response => {
                        try {
                            if (shouldCaptureUrl(url)) {
                                response.clone().text()
                                    .then(text => captureResponse(url, text))
                                    .catch(() => {});
                            }
                        } catch {}

                        return response;
                    });
                };
            }
        } catch (err) {
            log('fetch patch failed:', err);
        }

        try {
            const proto = w.XMLHttpRequest && w.XMLHttpRequest.prototype;

            if (proto && !proto.__BSL_STABLE_XHR_PATCHED__) {
                proto.__BSL_STABLE_XHR_PATCHED__ = true;

                const originalOpen = proto.open;
                const originalSend = proto.send;

                proto.open = function patchedOpen(method, url) {
                    this.__bsl_url = normalizeUrl(url);
                    return originalOpen.apply(this, arguments);
                };

                proto.send = function patchedSend() {
                    try {
                        this.addEventListener('load', function () {
                            const url = this.__bsl_url || '';

                            if (!shouldCaptureUrl(url)) return;

                            try {
                                if (!this.responseType || this.responseType === 'text') {
                                    captureResponse(url, this.responseText);
                                } else if (this.responseType === 'json' && this.response) {
                                    captureResponse(url, JSON.stringify(this.response));
                                }
                            } catch {}
                        });
                    } catch {}

                    return originalSend.apply(this, arguments);
                };
            }
        } catch (err) {
            log('XHR patch failed:', err);
        }

        log('network capture installed');
    }

    installNetworkCapture();

    function ready(fn) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', fn, { once: true });
        } else {
            fn();
        }
    }

    function injectStyle() {
        if (document.getElementById(APP_ID + '-style')) return;

        const style = document.createElement('style');
        style.id = APP_ID + '-style';
        style.textContent = `
            #bsl-root {
                --bsr-bg: #ffffff;
                --bsr-bg-soft: #f6f7f8;
                --bsr-bg-elevated: #f1f2f3;
                --bsr-text: #18191c;
                --bsr-text-secondary: #61666d;
                --bsr-text-muted: #9499a0;
                --bsr-border: #e3e5e7;
                --bsr-primary: #00aeec;
                --bsr-primary-hover: #40c5f1;
                --bsr-primary-active: #008ac5;
                --bsr-danger: #fa5a57;
                --bsr-fab-bg: rgba(24,25,28,.92);
                --bsr-fab-text: #ffffff;
                --bsr-fab-border: rgba(0,174,236,.48);
                --bsr-fab-hover-bg: rgba(24,25,28,.98);
                --bsr-shadow: 0 2px 8px rgba(0,0,0,.08), 0 8px 24px rgba(0,0,0,.08);
                position: fixed !important;
                left: 0 !important;
                top: 0 !important;
                width: 0 !important;
                height: 0 !important;
                z-index: 2147483647 !important;
                font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", Arial, sans-serif !important;
                color: var(--bsr-text) !important;
                pointer-events: none !important;
            }

            #bsl-root[data-bsr-theme="dark"] {
                --bsr-bg: #242628;
                --bsr-bg-soft: #202123;
                --bsr-bg-elevated: #2f3134;
                --bsr-text: #e7e9eb;
                --bsr-text-secondary: #a2a7ae;
                --bsr-text-muted: #757a81;
                --bsr-border: #2f3134;
                --bsr-fab-bg: rgba(255,255,255,.92);
                --bsr-fab-text: #18191c;
                --bsr-fab-border: rgba(0,174,236,.45);
                --bsr-fab-hover-bg: rgba(255,255,255,.98);
                --bsr-shadow: 0 2px 8px rgba(0,0,0,.18), 0 10px 28px rgba(0,0,0,.28);
            }

            #bsl-fab {
                position: fixed !important;
                left: 20px !important;
                top: 92px !important;
                width: 64px !important;
                height: 36px !important;
                border-radius: 999px !important;
                border: 1px solid var(--bsr-fab-border) !important;
                background: var(--bsr-fab-bg) !important;
                color: var(--bsr-fab-text) !important;
                font-size: 13px !important;
                font-weight: 600 !important;
                cursor: grab !important;
                box-shadow: 0 2px 8px rgba(0,0,0,.10) !important;
                user-select: none !important;
                touch-action: none !important;
                pointer-events: auto !important;
                transition: background .16s ease, border-color .16s ease, box-shadow .16s ease !important;
            }

            #bsl-fab:hover {
                background: var(--bsr-fab-hover-bg) !important;
                border-color: var(--bsr-primary) !important;
                box-shadow: 0 4px 12px rgba(0,0,0,.14) !important;
            }

            #bsl-panel {
                display: none;
                position: fixed !important;
                left: 20px !important;
                top: 96px !important;
                right: auto !important;
                width: 580px !important;
                max-width: calc(100vw - 16px) !important;
                height: 650px !important;
                max-height: calc(100vh - 16px) !important;
                background: var(--bsr-bg) !important;
                border: 1px solid var(--bsr-border) !important;
                border-radius: 10px !important;
                overflow: hidden !important;
                box-shadow: var(--bsr-shadow) !important;
                pointer-events: auto !important;
            }

            #bsl-panel.bsl-open {
                display: flex !important;
                flex-direction: column !important;
            }

            .bsl-header {
                padding: 14px 16px 12px !important;
                border-bottom: 1px solid var(--bsr-border) !important;
                display: flex !important;
                justify-content: space-between !important;
                align-items: flex-start !important;
                gap: 12px !important;
                background: var(--bsr-bg) !important;
                cursor: grab !important;
                touch-action: none !important;
                user-select: none !important;
            }

            .bsl-header-main {
                min-width: 0 !important;
                flex: 1 !important;
            }

            .bsl-header-actions {
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                cursor: default !important;
            }

            .bsl-title {
                font-size: 15px !important;
                font-weight: 600 !important;
                margin: 0 0 6px 0 !important;
                color: var(--bsr-text) !important;
            }

            .bsl-status {
                font-size: 12px !important;
                color: var(--bsr-text-secondary) !important;
                line-height: 1.45 !important;
                max-width: 480px !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                white-space: nowrap !important;
            }

            .bsl-close {
                width: 28px !important;
                height: 28px !important;
                border-radius: 6px !important;
                border: none !important;
                background: var(--bsr-bg-elevated) !important;
                color: var(--bsr-text-secondary) !important;
                cursor: pointer !important;
                font-size: 17px !important;
                line-height: 1 !important;
            }

            .bsl-icon-btn {
                width: 28px !important;
                height: 28px !important;
                border-radius: 6px !important;
                border: none !important;
                background: var(--bsr-bg-elevated) !important;
                color: var(--bsr-text-secondary) !important;
                cursor: pointer !important;
                font-size: 12px !important;
                line-height: 1 !important;
            }

            .bsl-icon-btn:hover,
            .bsl-close:hover {
                color: var(--bsr-text) !important;
                background: var(--bsr-border) !important;
            }

            #bsl-fab.is-dragging,
            #bsl-panel.is-dragging {
                opacity: .94 !important;
                cursor: grabbing !important;
            }

            #bsl-panel.is-dragging .bsl-header {
                cursor: grabbing !important;
            }

            #bsl-panel.is-resizing {
                opacity: .96 !important;
            }

            .bsl-resize-handle {
                position: absolute !important;
                touch-action: none !important;
                pointer-events: auto !important;
                z-index: 4 !important;
                background: transparent !important;
            }

            .bsl-resize-right {
                right: 0 !important;
                top: 0 !important;
                width: 10px !important;
                height: 100% !important;
                cursor: ew-resize !important;
            }

            .bsl-resize-bottom {
                left: 0 !important;
                bottom: 0 !important;
                width: 100% !important;
                height: 10px !important;
                cursor: ns-resize !important;
            }

            .bsl-resize-corner {
                right: 0 !important;
                bottom: 0 !important;
                width: 20px !important;
                height: 20px !important;
                cursor: nwse-resize !important;
            }

            .bsl-resize-corner::after {
                content: "" !important;
                position: absolute !important;
                right: 4px !important;
                bottom: 4px !important;
                width: 8px !important;
                height: 8px !important;
                border-right: 2px solid var(--bsr-text-muted) !important;
                border-bottom: 2px solid var(--bsr-text-muted) !important;
                opacity: .65 !important;
            }

            body.bsl-dragging {
                user-select: none !important;
            }

            .bsl-main-view,
            .bsl-settings-view,
            .bsl-more-view {
                min-height: 0 !important;
                flex: 1 !important;
            }

            #bsl-root[data-bsr-view="main"] .bsl-main-view {
                display: flex !important;
                flex-direction: column !important;
            }

            #bsl-root[data-bsr-view="main"] .bsl-settings-view,
            #bsl-root[data-bsr-view="main"] .bsl-more-view {
                display: none !important;
            }

            #bsl-root[data-bsr-view="settings"] .bsl-main-view,
            #bsl-root[data-bsr-view="settings"] .bsl-more-view {
                display: none !important;
            }

            #bsl-root[data-bsr-view="settings"] .bsl-settings-view {
                display: block !important;
                overflow: auto !important;
                background: var(--bsr-bg) !important;
            }

            #bsl-root[data-bsr-view="more"] .bsl-main-view,
            #bsl-root[data-bsr-view="more"] .bsl-settings-view {
                display: none !important;
            }

            #bsl-root[data-bsr-view="more"] .bsl-more-view {
                display: block !important;
                overflow: auto !important;
                background: var(--bsr-bg) !important;
            }

            .bsl-actions {
                padding: 12px 14px !important;
                display: grid !important;
                grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
                gap: 8px !important;
                border-bottom: 1px solid var(--bsr-border) !important;
                background: var(--bsr-bg-soft) !important;
            }

            .bsl-btn {
                border: none !important;
                border-radius: 8px !important;
                padding: 9px 10px !important;
                background: var(--bsr-bg-elevated) !important;
                color: var(--bsr-text) !important;
                font-size: 12px !important;
                line-height: 1.2 !important;
                cursor: pointer !important;
                white-space: nowrap !important;
                transition: background .16s ease, color .16s ease, border-color .16s ease !important;
            }

            .bsl-btn:hover {
                background: var(--bsr-border) !important;
            }

            .bsl-btn-primary {
                background: var(--bsr-primary) !important;
                color: #fff !important;
                font-weight: 600 !important;
            }

            .bsl-btn-primary:hover {
                background: var(--bsr-primary-hover) !important;
            }

            .bsl-btn-secondary {
                border: 1px solid var(--bsr-border) !important;
                color: var(--bsr-text-secondary) !important;
            }

            .bsl-btn-subtle {
                border: 1px dashed var(--bsr-border) !important;
                color: var(--bsr-text-muted) !important;
                background: transparent !important;
            }

            .bsl-track-wrap {
                padding: 12px 14px 6px !important;
                border-bottom: 1px solid var(--bsr-border) !important;
                background: var(--bsr-bg) !important;
            }

            .bsl-track-title {
                font-size: 12px !important;
                color: var(--bsr-text-muted) !important;
                margin-bottom: 8px !important;
            }

            #bsl-tracks {
                display: flex !important;
                flex-wrap: wrap !important;
                gap: 8px !important;
                max-height: 84px !important;
                overflow-y: auto !important;
                padding-bottom: 6px !important;
            }

            .bsl-empty {
                font-size: 12px !important;
                color: var(--bsr-text-muted) !important;
            }

            .bsl-track {
                border: 1px solid var(--bsr-border) !important;
                border-radius: 999px !important;
                background: var(--bsr-bg-soft) !important;
                color: var(--bsr-text-secondary) !important;
                padding: 6px 10px !important;
                font-size: 12px !important;
                cursor: pointer !important;
            }

            .bsl-track:hover {
                color: var(--bsr-text) !important;
                border-color: var(--bsr-primary) !important;
            }

            .bsl-track.active {
                border-color: var(--bsr-primary) !important;
                color: var(--bsr-primary) !important;
                background: rgba(0,174,236,.10) !important;
            }

            #bsl-text {
                flex: 1 !important;
                width: calc(100% - 28px) !important;
                margin: 14px !important;
                resize: none !important;
                border-radius: 8px !important;
                border: 1px solid var(--bsr-border) !important;
                background: var(--bsr-bg-soft) !important;
                color: var(--bsr-text) !important;
                padding: 13px !important;
                font-size: 13px !important;
                line-height: 1.72 !important;
                outline: none !important;
                box-sizing: border-box !important;
                font-family: "SFMono-Regular", Consolas, "PingFang SC", "Microsoft YaHei", monospace !important;
            }

            #bsl-text::placeholder {
                color: var(--bsr-text-muted) !important;
            }

            .bsl-footer {
                padding: 10px 14px !important;
                border-top: 1px solid var(--bsr-border) !important;
                font-size: 12px !important;
                color: var(--bsr-text-muted) !important;
                display: flex !important;
                justify-content: space-between !important;
                gap: 12px !important;
                background: var(--bsr-bg) !important;
            }

            .bsl-toast {
                position: fixed !important;
                left: 50% !important;
                bottom: 80px !important;
                transform: translateX(-50%) !important;
                background: rgba(47,50,56,.92) !important;
                color: #fff !important;
                padding: 9px 16px !important;
                border-radius: 6px !important;
                font-size: 13px !important;
                z-index: 2147483647 !important;
                box-shadow: 0 2px 8px rgba(0,0,0,.16) !important;
                pointer-events: auto !important;
            }

            .bsl-toast.error {
                background: rgba(250,90,87,.96) !important;
            }

            .bsl-settings-inner {
                padding: 14px !important;
            }

            .bsl-settings-top {
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                gap: 12px !important;
                margin-bottom: 14px !important;
            }

            .bsl-settings-title {
                font-size: 15px !important;
                font-weight: 600 !important;
                color: var(--bsr-text) !important;
            }

            .bsl-settings-group {
                border: 1px solid var(--bsr-border) !important;
                border-radius: 10px !important;
                background: var(--bsr-bg-soft) !important;
                padding: 12px !important;
                margin-bottom: 12px !important;
            }

            .bsl-settings-label {
                font-size: 13px !important;
                font-weight: 600 !important;
                color: var(--bsr-text) !important;
                margin-bottom: 10px !important;
            }

            .bsl-choice-row {
                display: flex !important;
                flex-wrap: wrap !important;
                gap: 8px !important;
            }

            .bsl-choice {
                display: inline-flex !important;
                align-items: center !important;
                gap: 6px !important;
                border: 1px solid var(--bsr-border) !important;
                border-radius: 999px !important;
                padding: 7px 10px !important;
                background: var(--bsr-bg) !important;
                color: var(--bsr-text-secondary) !important;
                font-size: 12px !important;
                cursor: pointer !important;
                user-select: none !important;
            }

            .bsl-choice input {
                margin: 0 !important;
                accent-color: var(--bsr-primary) !important;
            }

            .bsl-choice:has(input:checked) {
                border-color: var(--bsr-primary) !important;
                color: var(--bsr-primary) !important;
                background: rgba(0,174,236,.10) !important;
            }

            .bsl-settings-help {
                margin-top: 10px !important;
                font-size: 12px !important;
                line-height: 1.5 !important;
                color: var(--bsr-text-muted) !important;
            }

            .bsl-more-inner {
                padding: 14px !important;
            }

            .bsl-option-card {
                border: 1px solid var(--bsr-border) !important;
                border-radius: 10px !important;
                background: var(--bsr-bg-soft) !important;
                padding: 12px !important;
                margin-bottom: 12px !important;
            }

            .bsl-option-title {
                font-size: 13px !important;
                font-weight: 600 !important;
                color: var(--bsr-text) !important;
                margin-bottom: 4px !important;
            }

            .bsl-option-desc,
            .bsl-option-help {
                font-size: 12px !important;
                line-height: 1.5 !important;
                color: var(--bsr-text-muted) !important;
            }

            .bsl-more-actions {
                display: grid !important;
                grid-template-columns: 1fr !important;
                gap: 8px !important;
                margin-top: 12px !important;
            }

            .bsl-more-action {
                display: grid !important;
                grid-template-columns: minmax(120px, auto) 1fr !important;
                align-items: center !important;
                gap: 10px !important;
                border: 1px solid var(--bsr-border) !important;
                border-radius: 8px !important;
                background: var(--bsr-bg) !important;
                padding: 10px !important;
            }

            .bsl-more-action .bsl-btn {
                width: 100% !important;
            }

            .bsl-more-feedback .bsl-btn {
                color: var(--bsr-text-secondary) !important;
                border-style: solid !important;
            }

            @media (max-width: 520px) {
                .bsl-actions {
                    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                }

                .bsl-more-action {
                    grid-template-columns: 1fr !important;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // 中文：创建面板、设置视图和更多选项视图；UI 入口调整不能改动字幕读取核心函数。
    // EN: Creates the panel, Settings view, and More options view; UI entry changes must not alter subtitle core functions.
    function createUI() {
        if (document.getElementById('bsl-root')) return;

        const root = document.createElement('div');
        root.id = 'bsl-root';
        root.innerHTML = `
            <button id="bsl-fab" data-i18n="fabLabel" data-i18n-title="fabTitle" title="B站字幕读取器">字幕</button>

            <div id="bsl-panel">
                <div class="bsl-header" data-i18n-title="dragPanel" title="拖动面板">
                    <div class="bsl-header-main">
                        <div class="bsl-title" data-i18n="appTitle">B站字幕读取器</div>
                        <div id="bsl-status" class="bsl-status">打开视频页后点击“读取字幕”。</div>
                    </div>
                    <div class="bsl-header-actions">
                        <button id="bsl-settings" class="bsl-icon-btn" data-i18n-title="settings" title="设置" type="button">⚙</button>
                        <button id="bsl-close" class="bsl-close" data-i18n-title="close" title="关闭" type="button">×</button>
                    </div>
                </div>

                <div class="bsl-main-view">
                    <div class="bsl-actions">
                        <button id="bsl-load" class="bsl-btn bsl-btn-primary" data-i18n="readSubtitles">读取字幕</button>
                        <button id="bsl-copy-ai" class="bsl-btn bsl-btn-primary" data-i18n="copySegmented">复制分段</button>
                        <button id="bsl-download" class="bsl-btn bsl-btn-primary" data-i18n="downloadTxt">下载 TXT</button>
                        <button id="bsl-more" class="bsl-btn bsl-btn-secondary" data-i18n="moreOptions" type="button">更多选项</button>
                    </div>

                    <div class="bsl-track-wrap">
                        <div class="bsl-track-title" data-i18n="trackTitle">字幕轨道：默认优先选择中文或可读轨道</div>
                        <div id="bsl-tracks"></div>
                    </div>

                    <textarea id="bsl-text" readonly data-i18n-placeholder="textPlaceholder" placeholder="这里会显示字幕内容。若没有结果，可先打开播放器自带字幕/CC 后再读取。"></textarea>

                    <div class="bsl-footer">
                        <span id="bsl-count">0 条字幕</span>
                        <span id="bsl-segment-info">分段状态：未读取</span>
                    </div>
                </div>

                <div class="bsl-settings-view">
                    <div class="bsl-settings-inner">
                        <div class="bsl-settings-top">
                            <div class="bsl-settings-title" data-i18n="settingsTitle">设置</div>
                            <button id="bsl-back" class="bsl-btn bsl-btn-secondary" data-i18n="back" type="button">返回</button>
                        </div>

                        <div class="bsl-settings-group">
                            <div class="bsl-settings-label" data-i18n="appearance">外观</div>
                            <div class="bsl-choice-row">
                                <label class="bsl-choice">
                                    <input type="radio" name="bsr-theme" value="auto">
                                    <span data-i18n="themeAuto">自动跟随</span>
                                </label>
                                <label class="bsl-choice">
                                    <input type="radio" name="bsr-theme" value="light">
                                    <span data-i18n="themeLight">浅色</span>
                                </label>
                                <label class="bsl-choice">
                                    <input type="radio" name="bsr-theme" value="dark">
                                    <span data-i18n="themeDark">深色</span>
                                </label>
                            </div>
                            <div class="bsl-settings-help" data-i18n="autoThemeHelp">自动跟随会尽量匹配 B站当前页面外观。</div>
                        </div>

                        <div class="bsl-settings-group">
                            <div class="bsl-settings-label" data-i18n="language">语言</div>
                            <div class="bsl-choice-row">
                                <label class="bsl-choice">
                                    <input type="radio" name="bsr-language" value="zh-CN">
                                    <span data-i18n="languageChinese">中文</span>
                                </label>
                                <label class="bsl-choice">
                                    <input type="radio" name="bsr-language" value="en">
                                    <span data-i18n="languageEnglish">English</span>
                                </label>
                            </div>
                        </div>

                        <div class="bsl-settings-group">
                            <div class="bsl-settings-label" data-i18n="resetPosition">重置位置</div>
                            <button id="bsl-reset-position" class="bsl-btn bsl-btn-secondary" data-i18n="resetPosition" type="button">重置位置</button>
                        </div>
                    </div>
                </div>

                <div class="bsl-more-view">
                    <div class="bsl-more-inner">
                        <div class="bsl-settings-top">
                            <div class="bsl-settings-title" data-i18n="moreOptions">更多选项</div>
                            <button id="bsl-more-back" class="bsl-btn bsl-btn-secondary" data-i18n="back" type="button">返回</button>
                        </div>

                        <div class="bsl-option-card">
                            <div class="bsl-option-title" data-i18n="copyFormat">复制格式</div>
                            <div class="bsl-option-desc" data-i18n="copyFormatHelp">选择不同的字幕复制格式。</div>
                            <div class="bsl-more-actions">
                                <div class="bsl-more-action">
                                    <button id="bsl-copy-plain" class="bsl-btn bsl-btn-secondary" data-i18n="copyPlain" type="button">复制纯文本</button>
                                    <div class="bsl-option-help" data-i18n="copyPlainHelp">不带时间戳，适合直接阅读或粘贴给 AI。</div>
                                </div>
                                <div class="bsl-more-action">
                                    <button id="bsl-copy-time" class="bsl-btn bsl-btn-secondary" data-i18n="copyTime" type="button">复制带时间</button>
                                    <div class="bsl-option-help" data-i18n="copyTimeHelp">保留每句字幕时间，适合校对。</div>
                                </div>
                            </div>
                        </div>

                        <div class="bsl-option-card bsl-more-feedback">
                            <div class="bsl-option-title" data-i18n="issueFeedback">问题反馈</div>
                            <div class="bsl-settings-help" data-i18n="debugHelp">调试信息仅用于反馈问题时使用。</div>
                            <div class="bsl-more-actions">
                                <div class="bsl-more-action">
                                    <button id="bsl-debug" class="bsl-btn bsl-btn-subtle" data-i18n="copyDebug" type="button">复制调试信息</button>
                                    <div class="bsl-option-help" data-i18n="debugHelp">调试信息仅用于反馈问题时使用。</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="bsl-resize-handle bsl-resize-right" data-resize="e" data-i18n-title="resizePanel" title="调整面板大小"></div>
                <div class="bsl-resize-handle bsl-resize-bottom" data-resize="s" data-i18n-title="resizePanel" title="调整面板大小"></div>
                <div class="bsl-resize-handle bsl-resize-corner" data-resize="se" data-i18n-title="resizePanel" title="调整面板大小"></div>
            </div>
        `;

        document.body.appendChild(root);

        const panel = document.getElementById('bsl-panel');

        const fab = document.getElementById('bsl-fab');

        fab.addEventListener('click', () => {
            if (state.suppressFabClick) {
                state.suppressFabClick = false;
                return;
            }

            state.panelOpen = !state.panelOpen;
            panel.classList.toggle('bsl-open', state.panelOpen);

            if (!state.panelOpen) {
                setView('main');
            } else {
                applySavedRects(false);
            }

            if (state.panelOpen && state.tracks.length === 0) {
                setTimeout(loadSubtitles, 300);
            }
        });

        document.getElementById('bsl-close').addEventListener('click', () => {
            state.panelOpen = false;
            setView('main');
            panel.classList.remove('bsl-open');
        });

        document.getElementById('bsl-settings').addEventListener('click', () => setView('settings'));
        document.getElementById('bsl-back').addEventListener('click', () => setView('main'));
        document.getElementById('bsl-more').addEventListener('click', () => setView('more'));
        document.getElementById('bsl-more-back').addEventListener('click', () => setView('main'));
        document.getElementById('bsl-reset-position').addEventListener('click', resetPositions);
        document.getElementById('bsl-load').addEventListener('click', loadSubtitles);
        document.getElementById('bsl-copy-ai').addEventListener('click', () => copyText(formatAIOutput()));
        document.getElementById('bsl-copy-plain').addEventListener('click', () => copyText(formatPlain()));
        document.getElementById('bsl-copy-time').addEventListener('click', () => copyText(formatWithTime()));
        document.getElementById('bsl-download').addEventListener('click', downloadTxt);
        document.getElementById('bsl-debug').addEventListener('click', copyDebugInfo);

        document.querySelectorAll('input[name="bsr-theme"]').forEach(input => {
            input.addEventListener('change', () => updateSettings({ theme: input.value }));
        });

        document.querySelectorAll('input[name="bsr-language"]').forEach(input => {
            input.addEventListener('change', () => updateSettings({ language: input.value }));
        });

        setView('main');
        applyTheme();
        renderI18n();
        setupPositioning();
    }

    function setStatus(text, vars = null) {
        const node = document.getElementById('bsl-status');
        const lang = state?.settings?.language || DEFAULT_SETTINGS.language;
        const isKey = Boolean((I18N[lang] && I18N[lang][text]) || (I18N[DEFAULT_SETTINGS.language] && I18N[DEFAULT_SETTINGS.language][text]));

        if (isKey) {
            state.statusKey = text;
            state.statusVars = vars || {};
        } else {
            state.statusKey = null;
            state.statusVars = null;
        }

        if (node) node.textContent = isKey ? t(text, vars || {}) : text;
    }

    function setText(text) {
        const node = document.getElementById('bsl-text');
        if (node) node.value = text || '';
    }

    function setCount() {
        const node = document.getElementById('bsl-count');
        if (node) node.textContent = t('lineCount', { count: state.rows.length || 0 });
    }

    function setSegmentInfo() {
        const node = document.getElementById('bsl-segment-info');
        if (!node) return;

        const chapters = getAvailableChapters();

        if (chapters.length > 0) {
            node.textContent = t('segmentChapters', { count: chapters.length });
        } else if (state.rows.length > 0) {
            node.textContent = t('segmentAuto');
        } else {
            node.textContent = t('segmentNotLoaded');
        }
    }

    function getNoSubtitleReason() {
        const attempts = state.debug?.resolverAttempts || [];
        const store = getStore();

        const hasOkResolver = attempts.some(item =>
            item.ok === true &&
            item.code === 0 &&
            item.trackCount === 0 &&
            (item.parsedSubtitleRowCount || 0) === 0
        );

        const hasCapturedSubtitle =
            state.tracks.length > 0 ||
            store.tracks.length > 0 ||
            store.subtitleBodies.length > 0;

        if (hasOkResolver && !hasCapturedSubtitle) {
            return t('noSubtitleReasonOk');
        }

        return t('noSubtitleReason');
    }

    function toast(message, isError = false, vars = null) {
        const old = document.querySelector('.bsl-toast');
        if (old) old.remove();

        const node = document.createElement('div');
        node.className = 'bsl-toast' + (isError ? ' error' : '');
        const lang = state?.settings?.language || DEFAULT_SETTINGS.language;
        const isKey = Boolean((I18N[lang] && I18N[lang][message]) || (I18N[DEFAULT_SETTINGS.language] && I18N[DEFAULT_SETTINGS.language][message]));
        node.textContent = isKey ? t(message, vars || {}) : message;
        document.body.appendChild(node);

        setTimeout(() => node.remove(), 2200);
    }

    // 中文：这里负责判断当前页面是否是具体视频播放页，避免首页推荐资源被误读。
    // EN: Detects whether the current page is a supported playback page to avoid reading preloaded homepage resources.
    function isSupportedVideoPage(href = location.href) {
        try {
            const url = new URL(href);
            const host = url.hostname.toLowerCase();
            const path = url.pathname;

            if (!host.endsWith('bilibili.com')) return false;
            if (/^\/video\/(BV[0-9A-Za-z]+|av\d+)/i.test(path)) return true;
            if (/^\/bangumi\/play\/(ep\d+|ss\d+)/i.test(path)) return true;
            if (path === '/list/watchlater' && (/^BV[0-9A-Za-z]+$/i.test(url.searchParams.get('bvid') || '') || /^\d+$/.test(url.searchParams.get('aid') || ''))) return true;
        } catch {}

        return false;
    }

    function getBvidFromUrl() {
        try {
            const url = new URL(location.href);
            const pathMatch = url.pathname.match(/^\/video\/(BV[0-9A-Za-z]+)/i);
            if (pathMatch) return pathMatch[1];

            const queryBvid = url.searchParams.get('bvid') || '';
            if (isSupportedVideoPage() && /^BV[0-9A-Za-z]+$/i.test(queryBvid)) return queryBvid;
        } catch {}

        return '';
    }

    function getAidFromUrl() {
        try {
            const url = new URL(location.href);
            const pathMatch = url.pathname.match(/^\/video\/av(\d+)/i);
            if (pathMatch) return Number(pathMatch[1]) || null;

            const queryAid = url.searchParams.get('aid') || '';
            if (isSupportedVideoPage() && /^\d+$/.test(queryAid)) return Number(queryAid) || null;
        } catch {}

        return null;
    }

    function getPageNumFromUrl() {
        try {
            return Number(new URL(location.href).searchParams.get('p') || '1') || 1;
        } catch {
            return 1;
        }
    }

    function getInitialState() {
        const w = getWin();
        return w.__INITIAL_STATE__ || window.__INITIAL_STATE__ || null;
    }

    function getPlayInfo() {
        const w = getWin();
        return w.__playinfo__ || window.__playinfo__ || null;
    }

    // 中文：只在支持的播放页读取当前视频信息；非播放页返回空对象，交给 loadSubtitles guard 拦截。
    // EN: Reads current video info only on supported playback pages; unsupported pages return an empty object for the guard.
    function getVideoInfoFromPage() {
        if (!isSupportedVideoPage()) {
            return {
                bvid: '',
                aid: null,
                cid: 0,
                page: getPageNumFromUrl(),
                title: '',
                pages: [],
            };
        }

        const s = getInitialState();
        const videoData = s?.videoData || {};
        const pages = videoData.pages || s?.pages || [];
        const p = getPageNumFromUrl();

        let cid =
            Number(s?.cid) ||
            Number(s?.currentCid) ||
            Number(videoData.cid) ||
            0;

        if (Array.isArray(pages) && pages.length > 0) {
            const byP = pages[p - 1];
            if (byP?.cid) cid = Number(byP.cid);
        }

        return {
            bvid: videoData.bvid || s?.bvid || getBvidFromUrl(),
            aid: videoData.aid || s?.aid || getAidFromUrl() || null,
            cid,
            page: p,
            title: videoData.title || s?.title || document.title || '',
            pages: Array.isArray(pages)
                ? pages.map(x => ({
                    page: x.page,
                    cid: x.cid,
                    part: x.part,
                }))
                : [],
        };
    }

    function buildSubtitleResolverUrl(info) {
        if (!info?.aid || !info?.cid) return '';

        const context = encodeURIComponent(JSON.stringify({ video_type: 1 }));

        return (
            `https://api.bilibili.com/x/v2/subtitle/web/view` +
            `?oid=${encodeURIComponent(info.cid)}` +
            `&pid=${encodeURIComponent(info.aid)}` +
            `&context_ext=${context}` +
            `&cur_production_type=0` +
            `&preferred_language=ai-zh` +
            `&type=1`
        );
    }

    function buildPlayerWbiResolverUrl(info) {
        if (!info?.aid || !info?.cid) return '';

        return `https://api.bilibili.com/x/player/wbi/v2?aid=${encodeURIComponent(info.aid)}&cid=${encodeURIComponent(info.cid)}`;
    }

    function buildPlayerInfoUrls(info) {
        const urls = [];

        if (info?.bvid && info?.cid) {
            urls.push(`https://api.bilibili.com/x/player/v2?bvid=${encodeURIComponent(info.bvid)}&cid=${encodeURIComponent(info.cid)}`);
        }

        if (info?.aid && info?.cid) {
            urls.push(`https://api.bilibili.com/x/player/v2?aid=${encodeURIComponent(info.aid)}&cid=${encodeURIComponent(info.cid)}`);
        }

        return urls;
    }

    function inferResolverSourceType(url) {
        const normalized = normalizeUrl(url);

        if (/\/x\/v2\/subtitle\/web\/view/i.test(normalized)) return 'web-view';
        if (/\/x\/player\/wbi\/v2/i.test(normalized)) return 'player-wbi-v2';
        if (/\/x\/player\/v2/i.test(normalized)) {
            try {
                const parsed = new URL(normalized);
                if (parsed.searchParams.get('bvid')) return 'player-v2-bvid';
                if (parsed.searchParams.get('aid')) return 'player-v2-aid';
            } catch {}

            return 'player-v2';
        }

        return 'performance';
    }

    function buildSubtitleResolverCandidates(info) {
        const candidates = [];

        const webView = buildSubtitleResolverUrl(info);
        if (webView) {
            candidates.push({
                url: webView,
                purpose: 'subtitle-resolver',
                sourceType: 'web-view',
                discovery: 'constructed',
            });
        }

        const playerWbi = buildPlayerWbiResolverUrl(info);
        if (playerWbi) {
            candidates.push({
                url: playerWbi,
                purpose: 'subtitle-resolver',
                sourceType: 'player-wbi-v2',
                discovery: 'constructed',
            });
        }

        for (const url of buildPlayerInfoUrls(info)) {
            candidates.push({
                url,
                purpose: 'subtitle-resolver',
                sourceType: inferResolverSourceType(url),
                discovery: 'constructed',
            });
        }

        for (const url of scanPerformanceResolverUrls(info)) {
            candidates.push({
                url,
                purpose: 'subtitle-resolver',
                sourceType: inferResolverSourceType(url),
                discovery: 'performance',
            });
        }

        const map = new Map();

        for (const candidate of candidates) {
            const key = normalizeUrl(candidate.url);
            if (!key || !resolverUrlMatchesVideo(key, info)) continue;

            if (!map.has(key)) {
                map.set(key, {
                    ...candidate,
                    url: key,
                });
            }
        }

        return Array.from(map.values());
    }

    function resolverUrlMatchesVideo(url, info) {
        if (!isSupportedVideoPage()) return false;

        const match = getResolverVideoMatch(url, info);
        return match.matchCurrentVideo === true;
    }

    // 中文：只接受和当前 aid/cid/bvid 匹配的 performance resolver，避免首页或推荐视频资源混入。
    // EN: Only accepts performance resolver URLs that match the current aid/cid/bvid to avoid preload/recommendation leaks.
    function scanPerformanceResolverUrls(info = state.videoInfo) {
        const urls = [];

        if (!isSupportedVideoPage()) return urls;
        if (!info?.cid) return urls;

        try {
            const entries = performance.getEntriesByType('resource') || [];

            for (const entry of entries) {
                const url = normalizeUrl(entry.name || '');

                if (!url) continue;
                if (isNoiseUrl(url)) continue;

                if (isResolverUrl(url) && resolverUrlMatchesVideo(url, info)) {
                    urls.push(url);
                }
            }
        } catch {}

        return [...new Set(urls)];
    }

    function scanPageTracks() {
        const tracks = [];
        const store = getStore();

        tracks.push(...store.tracks);
        tracks.push(...extractTracksFromObject(getInitialState(), 'initialState'));
        tracks.push(...extractTracksFromObject(getPlayInfo(), 'playInfo'));

        const scripts = document.querySelectorAll('script');

        for (const script of scripts) {
            const text = script.textContent || '';

            if (!text.includes('subtitle_url')) continue;

            const re = /"subtitle_url"\s*:\s*"((?:\\.|[^"\\])*)"/g;
            let match;
            let index = 0;

            while ((match = re.exec(text))) {
                index += 1;

                const url = normalizeUrl(decodeJsonStringLiteral(match[1]));

                if (isSubtitleFileUrl(url)) {
                    tracks.push({
                        id: `script-${index}`,
                        label: `页面脚本字幕 ${index}`,
                        type: /ai_subtitle|aisubtitle/i.test(url) ? 'AI' : 'CC',
                        lan: '',
                        url,
                        source: 'script',
                    });
                }
            }
        }

        return uniqueTracks(tracks);
    }

    function scanPageChapters() {
        const store = getStore();
        let chapters = [];

        chapters.push(...(store.chapters || []));
        chapters.push(...extractChaptersFromObject(getInitialState()).map(x => ({ ...x, source: 'initialState' })));
        chapters.push(...extractChaptersFromObject(getPlayInfo()).map(x => ({ ...x, source: 'playInfo' })));

        return normalizeChapters(chapters);
    }

    /**
     * 中文：将调试信息中的 URL 和敏感字段脱敏，只影响复制反馈，不影响真实请求。
     * EN: Sanitizes debug URLs and sensitive fields for copied feedback only; real request URLs are untouched.
     */
    function sanitizeUrlForDebug(url) {
        if (!url) return url;

        try {
            const parsed = new URL(normalizeUrl(url));

            for (const key of Array.from(parsed.searchParams.keys())) {
                if (DEBUG_SENSITIVE_KEY_RE.test(key)) {
                    parsed.searchParams.set(key, '***');
                }
            }

            return parsed.toString();
        } catch {
            return String(url).replace(/([?&][^=&#]*(?:token|auth|auth_key|cookie|authorization|sign|key|w_rid|wts|vd_source|track_id|trackid|request_id|dm_img|spm|creative|resource_id|source_id|material_id)[^=&#]*=)[^&#]*/gi, '$1***');
        }
    }

    function makeRawPreviewForDebug(text) {
        const value = String(text || '');
        if (!value) return '';
        if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value)) return '[non-json response]';

        return sanitizeDebugValue(value.slice(0, 160));
    }

    function sanitizeDebugValue(value, key = '') {
        if (value == null) return value;
        if (DEBUG_SENSITIVE_KEY_RE.test(key)) return '***';

        if (typeof value === 'string') {
            if (/url|href|location/i.test(key) || /^https?:\/\//i.test(value) || value.includes('://')) {
                return sanitizeUrlForDebug(value);
            }

            return value;
        }

        if (Array.isArray(value)) {
            return value.map(item => sanitizeDebugValue(item));
        }

        if (typeof value === 'object') {
            const result = {};

            for (const [childKey, childValue] of Object.entries(value)) {
                result[childKey] = sanitizeDebugValue(childValue, childKey);
            }

            return result;
        }

        return value;
    }

    function sanitizeVideoInfoForDebug(videoInfo) {
        if (!videoInfo || typeof videoInfo !== 'object') return videoInfo || null;

        return sanitizeDebugValue({
            bvid: videoInfo.bvid || '',
            aid: videoInfo.aid || null,
            cid: videoInfo.cid || 0,
            page: videoInfo.page || 1,
            title: videoInfo.title || '',
            pages: Array.isArray(videoInfo.pages) ? videoInfo.pages.slice(0, 20) : [],
        });
    }

    function sanitizeTrackForDebug(track) {
        if (!track || typeof track !== 'object') return track || null;

        const brief = {
            ...track,
            kind: getTrackKindLabel(track),
            priority: getTrackPriority(track),
        };

        delete brief.capturedBody;
        delete brief.json;

        return sanitizeDebugValue(brief);
    }

    function getResolverVideoMatch(url, info = state.videoInfo) {
        if (!info?.cid) {
            return { matchCurrentVideo: 'unknown', reason: 'missing-current-cid' };
        }

        try {
            const parsed = new URL(normalizeUrl(url));
            const params = parsed.searchParams;
            const urlCid = Number(params.get('oid') || params.get('cid') || 0);
            const urlAid = Number(params.get('pid') || params.get('aid') || 0);
            const urlBvid = params.get('bvid') || '';

            if (!urlCid) return { matchCurrentVideo: 'unknown', reason: 'missing-url-cid' };
            if (urlCid !== Number(info.cid)) return { matchCurrentVideo: false, reason: 'cid-mismatch' };
            if (urlAid && info.aid && urlAid !== Number(info.aid)) return { matchCurrentVideo: false, reason: 'aid-mismatch' };
            if (urlBvid && info.bvid && urlBvid !== info.bvid) return { matchCurrentVideo: false, reason: 'bvid-mismatch' };

            return { matchCurrentVideo: true, reason: 'matched-current-video' };
        } catch {
            return { matchCurrentVideo: 'unknown', reason: 'invalid-url' };
        }
    }

    function buildCurrentVideoConsistencyDebug() {
        const initialState = getInitialState();
        const videoData = initialState?.videoData || {};
        const current = state.videoInfo || getVideoInfoFromPage();
        const attempts = state.debug?.resolverAttempts || [];
        const resolverMatches = attempts.map(item => ({
            url: sanitizeUrlForDebug(item.url),
            ...getResolverVideoMatch(item.url, current),
            ok: Boolean(item.ok),
            trackCount: item.trackCount || 0,
            parsedSubtitleRowCount: item.parsedSubtitleRowCount || 0,
            chapterCount: item.chapterCount || 0,
        }));
        const selectedTrack = state.currentTrack || null;
        const selectionMismatch = Boolean(state.debug?.selectionDebug?.selectedTrackMismatch);
        const suspiciousAttempt = resolverMatches.some(item => item.matchCurrentVideo === false);
        const selectedUnknown =
            selectedTrack &&
            /resolver|network-json|network-body|performance/i.test(selectedTrack.source || '') &&
            selectedTrack.matchCurrentVideo !== true;
        const unsupported = !isSupportedVideoPage();
        const noTracksAfterSubtitleResolvers =
            !unsupported &&
            attempts.some(item => item.purpose === 'subtitle-resolver' && item.ok === true && item.subtitleFieldExists) &&
            state.tracks.length === 0;
        const consistencyStatus = unsupported
            ? 'unsupported'
            : (suspiciousAttempt || selectedUnknown || noTracksAfterSubtitleResolvers || selectionMismatch)
                ? 'suspicious'
                : (current?.cid && selectedTrack?.matchCurrentVideo === true)
                    ? 'ok'
                    : (current?.cid ? 'unknown' : 'unknown');

        return {
            consistencyStatus,
            currentPage: sanitizeVideoInfoForDebug(current),
            initialState: sanitizeDebugValue({
                bvid: initialState?.bvid,
                aid: initialState?.aid,
                cid: initialState?.cid,
                currentCid: initialState?.currentCid,
                title: initialState?.title,
            }),
            videoData: sanitizeDebugValue({
                bvid: videoData.bvid,
                aid: videoData.aid,
                cid: videoData.cid,
                title: videoData.title,
            }),
            currentTrack: selectedTrack ? sanitizeDebugValue({
                source: selectedTrack.source || '',
                id: selectedTrack.id,
                canonicalKey: selectedTrack.canonicalKey || makeTrackCanonicalKey(selectedTrack),
                resolverSources: selectedTrack.resolverSources || [],
                sourceTrust: selectedTrack.sourceTrust || 'unknown',
                currentVideoProof: selectedTrack.currentVideoProof || [],
                suspiciousReasons: selectedTrack.suspiciousReasons || [],
                rawId: selectedTrack.raw?.id ?? selectedTrack.raw?.subtitle_id ?? selectedTrack.raw?.sid,
                rawIdStr: selectedTrack.raw?.id_str || '',
                lan: selectedTrack.lan,
                lan_doc: selectedTrack.lan_doc,
                matchCurrentVideo: selectedTrack.matchCurrentVideo ?? 'unknown',
                matchCurrentVideoReason: selectedTrack.matchCurrentVideoReason || '',
            }) : null,
            resolverMatches,
            finalTrackCountBeforeDedupe: state.debug?.finalTrackCountBeforeDedupe ?? null,
            finalTrackCountAfterDedupe: state.debug?.finalTrackCountAfterDedupe ?? null,
            dedupeDroppedCount: state.debug?.dedupeDroppedCount ?? null,
            dedupeKeysPreview: state.debug?.dedupeKeysPreview || [],
            selectedTrackKey: state.debug?.selectedTrackKey || '',
            selectedTrackReason: state.debug?.selectedTrackReason || '',
            selectedTrackMismatch: selectionMismatch,
            actualCurrentTrackKey: selectedTrack ? getTrackKey(selectedTrack) : '',
            bodyReadTrackKey: state.debug?.bodyReadDebug?.bodyReadTrackKey || '',
        };
    }

    // 中文：字幕轨道去重和优先级排序只整理候选轨道，不改变字幕正文解析策略。
    // EN: Track de-duplication and priority sorting organize candidates without changing row parsing.
    function uniqueTracks(tracks) {
        const map = new Map();
        const input = Array.isArray(tracks) ? tracks : [];

        for (const track of input) {
            const normalized = normalizeTrackForStore(track, map.size + 1);
            if (!normalized) continue;

            const key = normalized.canonicalKey;
            const existing = map.get(key);

            if (existing) {
                map.set(key, mergeTracks(existing, normalized));
            } else {
                map.set(key, normalized);
            }
        }

        const physicalTracks = applyWeakFallbackTrustAdjustments(Array.from(map.values()));
        const displayTracks = applyDisplayDedupe(physicalTracks);
        const dropped = Math.max(0, input.length - physicalTracks.length);

        if (state.debug) {
            state.debug.finalTrackCountBeforeDedupe = input.length;
            state.debug.finalTrackCountAfterDedupe = physicalTracks.length;
            state.debug.dedupeDroppedCount = dropped;
            state.debug.dedupeKeysPreview = physicalTracks
                .map(track => track.canonicalKey)
                .filter(Boolean)
                .slice(0, 20);
            state.debug.physicalTrackTrustSnapshot = physicalTracks.slice(0, 30).map(summarizeSuppressedTrack);
            state.debug.physicalTrackTrustCounts = {
                totalPhysicalTracks: physicalTracks.length,
                strongCount: physicalTracks.filter(track => track.sourceTrust === 'strong').length,
                mediumCount: physicalTracks.filter(track => track.sourceTrust === 'medium').length,
                weakCount: physicalTracks.filter(track => track.sourceTrust === 'weak').length,
                suspiciousCount: physicalTracks.filter(track => track.sourceTrust === 'suspicious').length,
            };
        }

        return displayTracks;
    }

    function requestTextByGM(url) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest !== 'function') {
                reject(new Error('GM_xmlhttpRequest 不可用'));
                return;
            }

            GM_xmlhttpRequest({
                method: 'GET',
                url,
                timeout: 20000,
                anonymous: false,
                withCredentials: true,
                headers: {
                    Accept: 'application/json, text/plain, */*',
                },
                onload: res => {
                    if (res.status >= 200 && res.status < 300) {
                        resolve(res.responseText);
                    } else {
                        reject(new Error(`GM HTTP ${res.status}: ${url}`));
                    }
                },
                onerror: () => reject(new Error(`GM 请求失败: ${url}`)),
                ontimeout: () => reject(new Error(`GM 请求超时: ${url}`)),
            });
        });
    }

    async function requestTextAny(url) {
        url = normalizeUrl(url);

        const errors = [];

        try {
            const res = await fetch(url, {
                credentials: 'include',
                mode: 'cors',
            });

            if (!res.ok) throw new Error(`fetch HTTP ${res.status}`);

            return await res.text();
        } catch (err) {
            errors.push(`fetch: ${err.message || err}`);
        }

        try {
            return await requestTextByGM(url);
        } catch (err) {
            errors.push(`GM: ${err.message || err}`);
        }

        throw new Error(errors.join(' | '));
    }

    async function requestJsonAny(url) {
        const text = await requestTextAny(url);

        // 中文：非 JSON 响应只作为 resolver attempt 的降噪字段记录，不阻断后续 fallback URL。
        // EN: Non-JSON responses are summarized for resolver attempts while later fallback URLs can continue.
        try {
            return JSON.parse(text);
        } catch (err) {
            const parseError = new Error(err.message || String(err));
            parseError.errorType = 'json-parse';
            parseError.rawPreview = makeRawPreviewForDebug(text);
            throw parseError;
        }
    }

    function getSubtitleFieldInfo(json) {
        const subtitle =
            json?.data?.subtitle ||
            json?.subtitle ||
            json?.data?.subtitles ||
            null;
        const lists = [
            subtitle?.subtitles,
            subtitle?.list,
            subtitle?.subtitle,
            json?.data?.subtitle?.subtitles,
            json?.data?.subtitle?.list,
        ].filter(Array.isArray);

        return {
            subtitleFieldExists: Boolean(subtitle),
            subtitleListCount: lists.reduce((sum, item) => sum + item.length, 0),
        };
    }

    async function resolveTracksFromUrl(url, meta = {}) {
        const sourceType = meta.sourceType || inferResolverSourceType(url);
        const matchDebug = getResolverVideoMatch(url, state.videoInfo);
        const attempt = {
            purpose: meta.purpose || 'subtitle-resolver',
            sourceType,
            discovery: meta.discovery || '',
            url,
            matchCurrentVideo: matchDebug.matchCurrentVideo,
            matchCurrentVideoReason: matchDebug.reason,
            ok: false,
            trackCount: 0,
            parsedSubtitleRowCount: 0,
            chapterCount: 0,
            errorType: '',
            errorBrief: '',
        };

        try {
            const json = await requestJsonAny(url);

            const rows = extractRowsDeep(json);
            const tracks = extractTracksFromObject(json, 'resolver').map(track => ({
                ...track,
                source: 'resolver',
                resolverUrl: url,
                resolverSourceType: sourceType,
                resolverSources: [sourceType],
                matchCurrentVideo: matchDebug.matchCurrentVideo,
                matchCurrentVideoReason: matchDebug.reason,
            }));
            const chapters = extractChaptersFromObject(json);
            const subtitleInfo = getSubtitleFieldInfo(json);

            attempt.ok = true;
            attempt.trackCount = tracks.length;
            attempt.parsedSubtitleRowCount = isSubtitleFileUrl(url) ? rows.length : 0;
            attempt.chapterCount = chapters.length;
            attempt.subtitleFieldExists = subtitleInfo.subtitleFieldExists;
            attempt.subtitleListCount = subtitleInfo.subtitleListCount;
            attempt.extractedTrackKeys = tracks
                .map(track => makeTrackCanonicalKey(track))
                .filter(Boolean)
                .slice(0, 20);
            attempt.code = json?.code;
            attempt.message = json?.message;
            attempt.topKeys = json && typeof json === 'object' ? Object.keys(json).slice(0, 20) : [];

            state.debug.resolverAttempts.push(attempt);

            tracks.forEach(addTrack);
            if (chapters.length > 0) addChapters(chapters, 'resolver');

            if (rows.length > 0 && isSubtitleFileUrl(url)) {
                const store = getStore();

                store.subtitleBodies.push({
                    url,
                    time: Date.now(),
                    rows,
                    json,
                });

                addTrack({
                    label: '直接字幕正文',
                    type: 'CAPTURED',
                    url,
                    source: 'resolver-body',
                    resolverSourceType: sourceType,
                    resolverSources: [sourceType],
                    matchCurrentVideo: matchDebug.matchCurrentVideo,
                    matchCurrentVideoReason: matchDebug.reason,
                    capturedBody: rows,
                });
            }

            return tracks;
        } catch (err) {
            attempt.errorType = err.errorType || 'request';
            attempt.errorBrief = String(err.message || err).slice(0, 180);
            if (err.rawPreview) attempt.rawPreview = err.rawPreview;
            state.debug.resolverAttempts.push(attempt);
            return [];
        }
    }

    async function resolveChaptersFromPlayerInfo() {
        const info = state.videoInfo || getVideoInfoFromPage();
        const urls = buildPlayerInfoUrls(info);

        for (const url of urls) {
            try {
                const json = await requestJsonAny(url);
                const chapters = extractChaptersFromObject(json);

                state.debug.chapterAttempts = state.debug.chapterAttempts || [];
                state.debug.chapterAttempts.push({
                    url,
                    ok: true,
                    chapterCount: chapters.length,
                    topKeys: json && typeof json === 'object' ? Object.keys(json).slice(0, 20) : [],
                });

                if (chapters.length > 0) {
                    addChapters(chapters, 'player-v2');
                }
            } catch (err) {
                state.debug.chapterAttempts = state.debug.chapterAttempts || [];
                state.debug.chapterAttempts.push({
                    url,
                    ok: false,
                    error: err.message || String(err),
                });
            }
        }

        return scanPageChapters();
    }

    function findCachedRows(url) {
        const store = getStore();
        const normalized = normalizeUrl(url);

        for (const item of store.subtitleBodies) {
            if (normalizeUrl(item.url) === normalized) {
                return item.rows || extractRowsDeep(item.json);
            }
        }

        return null;
    }

    function getTrackKey(track) {
        return track?.canonicalKey || makeTrackCanonicalKey(track || {});
    }

    function createBodyReadDebug(track) {
        const hostPath = getTrackUrlHostPath(track);

        return {
            selectedTrackKey: state.debug?.selectedTrackKey || '',
            selectedTrackTrust: state.debug?.selectedTrackTrust || '',
            selectedTrackUrlHost: hostPath.host,
            selectedTrackUrlPathContainsAidCid: Boolean(track?.urlPathContainsAidCid || subtitleUrlPathContainsAidCid(track?.url)),
            bodyReadTrackKey: getTrackKey(track),
            bodyReadTrackTrust: track?.sourceTrust || 'unknown',
            bodyReadTrackResolverSources: track?.resolverSources || [],
            bodyReadTrackUrlPathContainsAidCid: Boolean(track?.urlPathContainsAidCid || subtitleUrlPathContainsAidCid(track?.url)),
            requestMethodUsed: '',
            requestOk: false,
            responseContentType: '',
            responseLength: 0,
            parseModeTried: '',
            parsedSubtitleRowCount: 0,
            bodyReadErrorType: '',
            bodyReadErrorBrief: '',
            rawPreviewSanitized: '',
        };
    }

    function updateSelectionDebug(track, selectedBy = 'auto') {
        const key = getTrackKey(track);
        const bodyReadTrackKey = state.debug.bodyReadDebug?.bodyReadTrackKey || '';
        const selectedTrackKey = state.debug.selectedTrackKey || key;

        state.debug.selectionDebug = {
            selectedBy,
            selectedTrackKey,
            selectedTrackTrust: state.debug.selectedTrackTrust || track?.sourceTrust || 'unknown',
            selectedTrackReason: state.debug.selectedTrackReason || getTrackSelectionReason(track),
            actualCurrentTrackKey: key,
            bodyReadTrackKey,
            selectedTrackMismatch: Boolean(
                (selectedTrackKey && selectedTrackKey !== key) ||
                (bodyReadTrackKey && selectedTrackKey && bodyReadTrackKey !== selectedTrackKey)
            ),
            manualSelectionActive: selectedBy === 'user',
            displaySuppressedCurrentTrack: Boolean(track?.isDisplaySuppressed),
        };
    }

    async function rowsFromTrack(track) {
        if (Array.isArray(track.capturedBody)) {
            if (state.debug?.bodyReadDebug) {
                state.debug.bodyReadDebug.requestMethodUsed = 'capturedBody';
                state.debug.bodyReadDebug.parseModeTried = 'captured-body-rows';
                state.debug.bodyReadDebug.responseLength = track.capturedBody.length;
            }

            if (track.capturedBody.length > 0 && looksLikeSubtitleRow(track.capturedBody[0])) {
                return track.capturedBody
                    .map(rowFromAny)
                    .filter(row => row.content);
            }

            return track.capturedBody;
        }

        const cached = findCachedRows(track.url);

        if (cached && cached.length > 0) {
            if (state.debug?.bodyReadDebug) {
                state.debug.bodyReadDebug.requestMethodUsed = 'cached-subtitle-body';
                state.debug.bodyReadDebug.parseModeTried = 'cached-json-rows';
                state.debug.bodyReadDebug.responseLength = cached.length;
            }

            return cached;
        }

        if (state.debug?.bodyReadDebug) {
            state.debug.bodyReadDebug.requestMethodUsed = 'requestJsonAny';
            state.debug.bodyReadDebug.parseModeTried = 'extractRowsDeep';
        }

        const json = await requestJsonAny(track.url);
        const rows = extractRowsDeep(json);

        if (state.debug?.bodyReadDebug) {
            state.debug.bodyReadDebug.requestOk = true;
            state.debug.bodyReadDebug.responseContentType = 'application/json-or-text-json';
            state.debug.bodyReadDebug.responseLength = JSON.stringify(json || {}).length;
            state.debug.bodyReadDebug.parsedSubtitleRowCount = rows.length;
        }

        return rows;
    }

    function clearSubtitleStateForUnsupportedPage() {
        resetStoreForCurrentVideo();
        state.videoInfo = null;
        state.tracks = [];
        state.rows = [];
        state.chapters = [];
        state.currentTrack = null;
        state.debug = {
            time: new Date().toISOString(),
            location: location.href,
            documentTitle: document.title,
            videoInfo: null,
            unsupportedPage: true,
            resolverAttempts: [],
            capturedUrls: [],
            chapterAttempts: [],
        };

        setText(t('unsupportedPage'));
        setCount();
        setSegmentInfo();
        renderTracks();
        setStatus('initialNonVideo');
    }

    async function loadSubtitles() {
        // 中文：最高优先级 guard，非视频页在任何页面轨道、脚本、performance 或 resolver 扫描前直接停止。
        // EN: Highest-priority guard: unsupported pages stop before page-track, script, performance, or resolver scans.
        if (!isSupportedVideoPage()) {
            state.loading = false;
            clearSubtitleStateForUnsupportedPage();
            toast('initialNonVideo', true);
            return;
        }

        state.loading = true;
        resetStoreForCurrentVideo();
        state.videoInfo = getVideoInfoFromPage();
        state.tracks = [];
        state.rows = [];
        state.chapters = [];
        state.currentTrack = null;
        state.debug = {
            time: new Date().toISOString(),
            location: location.href,
            documentTitle: document.title,
            videoInfo: state.videoInfo,
            resolverAttempts: [],
            capturedUrls: [],
            chapterAttempts: [],
        };

        setText('');
        setCount();
        setSegmentInfo();
        renderTracks();
        setStatus('searching');

        try {
            // 中文：主链路保持轻量：先用页面/捕获轨道，缺失时再走 resolver fallback。
            // EN: Main flow stays conservative: use page/captured tracks first, then resolver fallback only when needed.
            let tracks = scanPageTracks();

            if (tracks.length === 0) {
                setStatus('searching');

                const resolverCandidates = buildSubtitleResolverCandidates(state.videoInfo);

                for (const candidate of resolverCandidates) {
                    await resolveTracksFromUrl(candidate.url, candidate);
                }

                tracks = scanPageTracks();
            }

            state.chapters = scanPageChapters();

            if (state.chapters.length === 0) {
                await resolveChaptersFromPlayerInfo();
                state.chapters = scanPageChapters();
            }

            state.tracks = tracks;
            renderTracks();

            if (tracks.length === 0) {
                setStatus('noReadable');
                state.debug.readOutcome = 'no-track';
                setText(t('possibleSubtitleNotCaptured'));
                setSegmentInfo();
                toast('noReadableToast', true);
                return;
            }

            const bestTrack = pickBestTrack(tracks);

            if (!bestTrack) {
                state.debug.readOutcome = 'low-confidence-track';
                state.debug.selectionDebug = {
                    selectedBy: 'none',
                    selectedTrackKey: '',
                    selectedTrackTrust: '',
                    selectedTrackReason: 'only-weak-or-suspicious-tracks',
                    actualCurrentTrackKey: '',
                    bodyReadTrackKey: '',
                    selectedTrackMismatch: false,
                    manualSelectionActive: false,
                    displaySuppressedCurrentTrack: false,
                };
                setStatus('lowConfidenceTrack');
                setText(t('lowConfidenceTrack'));
                setSegmentInfo();
                toast('lowConfidenceTrackToast', true);
                return;
            }

            state.debug.selectedTrackKey = bestTrack.canonicalKey || makeTrackCanonicalKey(bestTrack);
            state.debug.selectedTrackTrust = bestTrack.sourceTrust || 'unknown';
            state.debug.selectedTrackReason = getTrackSelectionReason(bestTrack);
            state.debug.selectedBy = 'auto';
            await selectTrack(bestTrack.id, 'auto');
        } catch (err) {
            console.error(LOG_PREFIX, err);
            setStatus('readFailed');
            setText(t('readFailedText'));
            toast('readFailed', true);
        } finally {
            state.loading = false;
        }
    }

    async function selectTrack(trackId, selectedBy = 'user') {
        // 中文：选择轨道只负责读取选中的字幕正文，不改变轨道解析和分段策略。
        // EN: Selecting a track only reads the selected subtitle body; parsing and segmentation strategies stay unchanged.
        const track = state.tracks.find(item => item.id === String(trackId));
        if (!track) return;

        state.currentTrack = track;
        state.rows = [];
        state.debug.selectedBy = selectedBy;
        if (selectedBy === 'user') {
            state.debug.manualSelectedTrackKey = getTrackKey(track);
            state.debug.selectedTrackKey = getTrackKey(track);
            state.debug.selectedTrackTrust = track.sourceTrust || 'unknown';
            state.debug.selectedTrackReason = 'manual-selection';
        } else {
            state.debug.selectedTrackKey = state.debug.selectedTrackKey || getTrackKey(track);
            state.debug.selectedTrackTrust = state.debug.selectedTrackTrust || track.sourceTrust || 'unknown';
            state.debug.selectedTrackReason = state.debug.selectedTrackReason || getTrackSelectionReason(track);
        }
        state.debug.bodyReadDebug = createBodyReadDebug(track);
        updateSelectionDebug(track, selectedBy);

        renderTracks();
        setCount();
        setSegmentInfo();
        setStatus('searching');

        try {
            const rows = await rowsFromTrack(track);

            state.rows = rows;
            state.debug.bodyReadDebug.requestOk = true;
            state.debug.bodyReadDebug.parsedSubtitleRowCount = Array.isArray(rows) ? rows.length : 0;
            state.debug.bodyReadDebug.bodyReadTrackKey = getTrackKey(track);
            updateSelectionDebug(track, selectedBy);
            setCount();

            if (rows && rows.length > 0 && shouldRejectSuspiciousBody(track, rows)) {
                updateTrackTrust(track, 'suspicious', 'music-title-player-v2-body-looks-unrelated');
                state.rows = [];
                state.currentTrack = track;
                state.debug.readOutcome = 'low-confidence-track';
                state.debug.bodyReadDebug.parsedSubtitleRowCount = rows.length;
                state.debug.bodyReadDebug.bodyReadErrorType = 'suspicious-body';
                state.debug.bodyReadDebug.bodyReadErrorBrief = 'Parsed rows look unrelated to a music or ambience title for a weak player-v2 track.';
                updateSelectionDebug(track, selectedBy);
                setText(t('lowConfidenceTrack'));
                setCount();
                setSegmentInfo();
                setStatus('lowConfidenceTrack');
                toast('lowConfidenceTrackToast', true);
                return;
            }

            if (!rows || rows.length === 0) {
                state.debug.readOutcome = 'track-found-body-empty';
                setText(t('trackBodyEmptyText'));
                setSegmentInfo();
                setStatus('trackBodyEmptyStatus');
                toast('trackBodyEmptyToast', true);
                return;
            }

            const aiText = formatAIOutput();
            setText(aiText);
            setCount();
            setSegmentInfo();

            const chapters = getAvailableChapters();
            const kind = getTrackKindLabel(track);

            if (chapters.length > 0) {
                setStatus('loadedCount', { count: rows.length });
            } else {
                setStatus('loadedCount', { count: rows.length });
            }

            toast('loadedCountToast', false, { count: rows.length });
        } catch (err) {
            console.error(LOG_PREFIX, err);
            state.debug.readOutcome = 'track-found-body-read-failed';
            if (state.debug.bodyReadDebug) {
                state.debug.bodyReadDebug.requestOk = false;
                state.debug.bodyReadDebug.bodyReadErrorType = err?.errorType || 'request-or-parse';
                state.debug.bodyReadDebug.bodyReadErrorBrief = String(err?.message || err).slice(0, 180);
                if (err?.rawPreview) state.debug.bodyReadDebug.rawPreviewSanitized = err.rawPreview;
            }
            updateSelectionDebug(track, selectedBy);
            setText(t('trackReadFailedText'));
            setStatus('trackReadFailedStatus');
            toast('trackReadFailedToast', true);
        }
    }

    // 中文：只渲染轨道按钮，点击后仍走 selectTrack() 的原读取路径。
    // EN: Renders track buttons only; clicks still use the original selectTrack() read path.
    function renderTracks() {
        const wrap = document.getElementById('bsl-tracks');
        if (!wrap) return;

        wrap.innerHTML = '';

        if (state.tracks.length === 0) {
            const empty = document.createElement('span');
            empty.className = 'bsl-empty';
            empty.textContent = state.loading ? t('emptyTrackLoading') : t('emptyTrack');
            wrap.appendChild(empty);
            return;
        }

        for (const track of state.tracks) {
            const btn = document.createElement('button');
            btn.className = 'bsl-track' + (state.currentTrack?.id === track.id ? ' active' : '');
            btn.textContent = `${track.label} · ${getTrackKindLabel(track)}`;
            btn.title = `${track.source || ''}\n${track.url}`;
            btn.addEventListener('click', () => selectTrack(track.id));
            wrap.appendChild(btn);
        }
    }

    function formatTime(seconds) {
        seconds = Number(seconds) || 0;

        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 100);

        if (h > 0) {
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
        }

        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
    }

    function formatTimeShort(seconds) {
        seconds = Number(seconds) || 0;

        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);

        if (h > 0) {
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        }

        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function formatPlain() {
        return state.rows.map(item => item.content).join('\n');
    }

    function formatWithTime() {
        return state.rows
            .map(item => `[${formatTime(item.from)} - ${formatTime(item.to)}] ${item.content}`)
            .join('\n');
    }

    function cleanSegmentText(text) {
        return String(text || '')
            .replace(/\s+/g, ' ')
            .replace(/\s+([，。！？、；：,.!?;:])/g, '$1')
            .replace(/([（《【「『])\s+/g, '$1')
            .replace(/\s+([）》】」』])/g, '$1')
            .replace(/([一-龥])\s+([一-龥])/g, '$1$2')
            .trim();
    }

    function isSentenceEnd(text) {
        return /[。！？!?；;]$/.test(String(text || '').trim());
    }

    function isAsciiWordChar(ch) {
        return /[A-Za-z0-9]/.test(ch || '');
    }

    function needSpaceBetween(left, right) {
        if (!left || !right) return false;
        return isAsciiWordChar(left) && isAsciiWordChar(right);
    }

    function lastChar(text) {
        text = String(text || '').trim();
        return text ? text[text.length - 1] : '';
    }

    function firstChar(text) {
        text = String(text || '').trim();
        return text ? text[0] : '';
    }

    function getCurrentSentenceText(text) {
        text = String(text || '').trim();
        const parts = text.split(/[。！？!?；;]/);
        return parts[parts.length - 1] || '';
    }

    function looksLikeSupplement(prevRowText, nextRowText) {
        const prev = cleanSegmentText(prevRowText);
        const next = cleanSegmentText(nextRowText);

        if (!prev || !next) return false;

        if (prev.length <= SEGMENT_OPTIONS.shortLineChars && next.length <= 32) {
            return true;
        }

        if (/^(但是|但|不过|而且|以及|然后|所以|因为|如果|或者|也就是|也就是说|比如|例如|甚至|尤其|当然|其实|那么|至于|同时|另外|而|并且|只不过)/.test(next)) {
            return true;
        }

        return false;
    }

    function smartJoinText(left, right, joiner) {
        left = cleanSegmentText(left);
        right = cleanSegmentText(right);

        if (!left) return right;
        if (!right) return left;

        const l = lastChar(left);
        const r = firstChar(right);

        if (/^[，。！？、；：,.!?;:]/.test(r)) {
            return cleanSegmentText(left + right);
        }

        if (isSentenceEnd(left)) {
            return cleanSegmentText(left + (needSpaceBetween(l, r) ? ' ' : '') + right);
        }

        if (!joiner && needSpaceBetween(l, r)) {
            return cleanSegmentText(left + ' ' + right);
        }

        return cleanSegmentText(left + joiner + right);
    }

    function chooseJoiner(current, prevRow, nextRow, options = SEGMENT_OPTIONS) {
        const currentSentence = getCurrentSentenceText(current.text);
        const gap = Number(nextRow.from) - Number(prevRow.to);

        if (isSentenceEnd(current.text)) return '';

        if (looksLikeSupplement(prevRow.content, nextRow.content)) {
            return '，';
        }

        if (currentSentence.length >= options.normalSentenceChars) {
            return '。';
        }

        if (gap >= options.sentenceGapThreshold) {
            return '。';
        }

        return options.defaultJoiner;
    }

    function shouldBreakSegment(current, nextRow, options) {
        if (!current || !nextRow) return false;

        const gap = Number(nextRow.from) - Number(current.to);
        const duration = Number(current.to) - Number(current.from);
        const chars = current.text.length;

        if (chars >= options.maxSegmentChars) return true;
        if (chars >= options.softBreakChars && isSentenceEnd(current.text)) return true;
        if (duration >= options.maxSegmentDuration && chars >= options.minSegmentChars) return true;
        if (gap >= options.segmentGapThreshold && chars >= options.minSegmentChars) return true;

        return false;
    }

    function segmentRows(rows, options = SEGMENT_OPTIONS) {
        if (!Array.isArray(rows) || rows.length === 0) return [];

        const sorted = rows
            .filter(row => row && row.content)
            .map(row => ({
                from: Number(row.from || 0),
                to: Number(row.to || row.from || 0),
                content: cleanSegmentText(row.content),
            }))
            .filter(row => row.content)
            .sort((a, b) => a.from - b.from);

        const segments = [];
        let current = null;
        let prevRow = null;

        for (const row of sorted) {
            if (!current) {
                current = {
                    from: row.from,
                    to: row.to,
                    text: row.content,
                    rowCount: 1,
                };
                prevRow = row;
                continue;
            }

            if (shouldBreakSegment(current, row, options)) {
                if (current.text && !isSentenceEnd(current.text)) {
                    current.text = cleanSegmentText(current.text + '。');
                }

                segments.push(current);

                current = {
                    from: row.from,
                    to: row.to,
                    text: row.content,
                    rowCount: 1,
                };
            } else {
                const joiner = chooseJoiner(current, prevRow, row, options);
                current.text = smartJoinText(current.text, row.content, joiner);
                current.to = Math.max(current.to, row.to);
                current.rowCount += 1;
            }

            prevRow = row;
        }

        if (current) {
            if (current.text && !isSentenceEnd(current.text)) {
                current.text = cleanSegmentText(current.text + '。');
            }
            segments.push(current);
        }

        return segments;
    }

    function getAvailableChapters() {
        const chapters = normalizeChapters([
            ...(state.chapters || []),
            ...scanPageChapters(),
        ]);

        if (chapters.length < 2) return [];

        const duration = getRowsDuration(state.rows);

        return chapters
            .filter(chapter => chapter.from >= 0 && (!duration || chapter.from <= duration + 60))
            .map((chapter, index, arr) => ({
                ...chapter,
                to: Number.isFinite(Number(chapter.to)) && Number(chapter.to) > chapter.from
                    ? Number(chapter.to)
                    : (arr[index + 1]?.from ?? duration ?? null),
            }));
    }

    function getRowsDuration(rows) {
        if (!Array.isArray(rows) || rows.length === 0) return null;

        return Math.max(...rows.map(row => Number(row.to || row.from || 0)).filter(Number.isFinite));
    }

    function rowsInRange(rows, from, to) {
        return rows.filter(row => {
            const start = Number(row.from || 0);
            const end = Number(row.to || start);

            if (to == null || !Number.isFinite(Number(to))) {
                return end >= from;
            }

            return end >= from && start < to;
        });
    }

    function formatSegmentsMarkdown(segments, headingLevel = 2, prefix = '') {
        if (!Array.isArray(segments) || segments.length === 0) return '';

        return segments.map(seg => {
            return `【${formatTimeShort(seg.from)} - ${formatTimeShort(seg.to)}】\n${seg.text}`;
        }).join('\n\n');
    }

    function formatByChapters(rows, chapters) {
        const title = state.videoInfo?.title || document.title || '';
        const header = [
            '# 视频字幕整理',
            '',
            `标题：${title}`,
            `来源：B站`,
            `整理方式：检测到 ${chapters.length} 个B站分节，优先按B站分节整理；每个分节内部继续自动分段。`,
            '',
        ].join('\n');

        const body = chapters.map((chapter, index) => {
            const chapterRows = rowsInRange(rows, chapter.from, chapter.to);
            const segments = segmentRows(chapterRows, SEGMENT_OPTIONS);
            const chapterTitle = `## ${index + 1}. ${chapter.title}｜${formatTimeShort(chapter.from)} - ${chapter.to != null ? formatTimeShort(chapter.to) : '结尾'}`;

            if (segments.length === 0) {
                return `${chapterTitle}\n\n（该分节范围内没有匹配到字幕文本）`;
            }

            const inner = formatSegmentsMarkdown(segments, 3, String(index + 1));

            return `${chapterTitle}\n\n${inner}`;
        }).join('\n\n');

        return header + body;
    }

    function formatSmartSegments(rows) {
        const segments = segmentRows(rows, SEGMENT_OPTIONS);
        const title = state.videoInfo?.title || document.title || '';

        const header = [
            '# 视频字幕整理',
            '',
            `标题：${title}`,
            `来源：B站`,
            `整理方式：未检测到B站分节，使用自动分段。`,
            '',
        ].join('\n');

        return header + formatSegmentsMarkdown(segments, 2);
    }

    function formatAIOutput() {
        if (!state.rows || state.rows.length === 0) return '';

        const chapters = getAvailableChapters();

        if (chapters.length > 0) {
            return formatByChapters(state.rows, chapters);
        }

        return formatSmartSegments(state.rows);
    }

    function copyText(text) {
        if (!text || !text.trim()) {
            toast('noCopyContent', true);
            return;
        }

        try {
            if (typeof GM_setClipboard === 'function') {
                GM_setClipboard(text);
                toast('copied');
                return;
            }
        } catch {}

        navigator.clipboard.writeText(text)
            .then(() => toast('copied'))
            .catch(() => toast('copyFailed', true));
    }

    function downloadTxt() {
        const text = formatAIOutput() || formatWithTime();

        if (!text || !text.trim()) {
            toast('noDownloadContent', true);
            return;
        }

        const bvid = state.videoInfo?.bvid || getBvidFromUrl() || 'bilibili';
        const trackName = state.currentTrack
            ? state.currentTrack.label.replace(/[\\/:*?"<>|]/g, '_')
            : 'subtitle';

        const filename = `${bvid}_${trackName}_AI分段.txt`;

        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();

        URL.revokeObjectURL(url);
        toast('txtDownloaded');
    }

    function copyDebugInfo() {
        const store = getStore();
        const chapters = getAvailableChapters();

        // 中文：复制给反馈使用的 debug 必须先脱敏，真实请求和内部状态不受影响。
        // EN: Debug copied for feedback is sanitized here; real requests and internal state are unchanged.
        const debug = {
            app: `B站字幕读取器 v${SCRIPT_VERSION}`,
            version: SCRIPT_VERSION,
            location: sanitizeUrlForDebug(location.href),
            documentTitle: document.title,
            videoInfo: sanitizeVideoInfoForDebug(state.videoInfo || getVideoInfoFromPage()),
            consistencyDebug: buildCurrentVideoConsistencyDebug(),
            trackTrustSummary: buildTrackTrustSummary(),
            displayDedupeDebug: sanitizeDebugValue(state.debug?.displayDedupeDebug || null),
            weakFallbackDebug: sanitizeDebugValue(state.debug?.weakFallbackDebug || null),
            bodyReadDebug: sanitizeDebugValue(state.debug?.bodyReadDebug || null),
            selectionDebug: sanitizeDebugValue(state.debug?.selectionDebug || null),
            chapterDedupeDebug: sanitizeDebugValue({
                chapterCountBeforeDedupe: state.debug?.chapterCountBeforeDedupe ?? null,
                chapterCountAfterDedupe: state.debug?.chapterCountAfterDedupe ?? null,
                chapterDedupeDroppedCount: state.debug?.chapterDedupeDroppedCount ?? null,
            }),
            tracks: state.tracks.map(sanitizeTrackForDebug),
            currentTrack: sanitizeTrackForDebug(state.currentTrack),
            rowCount: state.rows.length,
            firstRows: sanitizeDebugValue(state.rows.slice(0, 8)),
            chapters: sanitizeDebugValue(chapters.slice(0, 20)),
            chapterCount: chapters.length,
            aiSegmentPreview: formatAIOutput().slice(0, 1200),
            stateDebug: sanitizeDebugValue({
                ...state.debug,
                location: sanitizeUrlForDebug(state.debug?.location || location.href),
                videoInfo: sanitizeVideoInfoForDebug(state.debug?.videoInfo),
            }),
            storeBrief: {
                trackCount: store.tracks.length,
                subtitleBodyCount: store.subtitleBodies.length,
                resolverResponseCount: store.resolverResponses.length,
                resolverResponses: sanitizeDebugValue(store.resolverResponses),
                chapterCount: store.chapters.length,
                chapters: sanitizeDebugValue(store.chapters.slice(0, 20)),
                urls: sanitizeDebugValue(store.urls.slice(-30)),
            },
            initialStateBrief: (() => {
                const s = getInitialState();
                const vd = s?.videoData || {};

                return sanitizeDebugValue({
                    aid: s?.aid,
                    bvid: s?.bvid,
                    cid: s?.cid,
                    currentCid: s?.currentCid,
                    videoDataAid: vd.aid,
                    videoDataBvid: vd.bvid,
                    videoDataCid: vd.cid,
                    videoDataTitle: vd.title,
                    pages: Array.isArray(vd.pages)
                        ? vd.pages.map(p => ({
                            page: p.page,
                            cid: p.cid,
                            part: p.part,
                        }))
                        : [],
                });
            })(),
        };

        copyText(JSON.stringify(debug, null, 2));
    }

    function watchUrlChange() {
        let lastHref = location.href;

        setInterval(() => {
            if (location.href !== lastHref) {
                lastHref = location.href;

                state.videoInfo = null;
                state.tracks = [];
                state.rows = [];
                state.chapters = [];
                state.currentTrack = null;

                renderTracks();
                setText('');
                setCount();
                setSegmentInfo();

                if (!isSupportedVideoPage()) {
                    clearSubtitleStateForUnsupportedPage();
                    return;
                }

                setStatus('urlChanged');

                if (state.panelOpen && isSupportedVideoPage()) {
                    setTimeout(loadSubtitles, 1200);
                }
            }
        }, 1000);
    }

    function init() {
        injectStyle();
        createUI();
        setupThemeWatchers();
        watchUrlChange();

        log('ready:', location.href);

        setTimeout(() => {
            if (isSupportedVideoPage()) {
                setStatus('initialVideo');
            } else {
                setStatus('initialNonVideo');
                setText(t('unsupportedPage'));
            }
        }, 500);
    }

    ready(init);
})();
