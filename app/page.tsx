"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type ProductKey = "wechat" | "qq";
type SourceKey = "active" | "legacy";
type Theme = "light" | "dark";
type CategoryKey =
  | "video"
  | "document"
  | "installer"
  | "image"
  | "audio"
  | "database"
  | "encrypted"
  | "archive"
  | "cache"
  | "other";
type PreviewKind = "video" | "image" | "audio" | "pdf" | null;

interface Aggregate {
  name: string;
  fileCount: number;
  bytes: number;
}

interface RootSummary {
  id: string;
  product: ProductKey;
  source: SourceKey;
  label: string;
  path: string;
  displayPath: string;
  exists: boolean;
  fileCount: number;
  bytes: number;
}

interface Summary {
  builtAt: string;
  totalFiles: number;
  totalBytes: number;
  viewFileCount: number;
  viewBytes: number;
  roots: RootSummary[];
  products: Aggregate[];
  sources: Aggregate[];
  categories: Aggregate[];
  extensions: Aggregate[];
  months: Aggregate[];
}

interface FileItem {
  id: string;
  product: ProductKey;
  source: SourceKey;
  rootId: string;
  rootLabel: string;
  displayPath: string;
  name: string;
  extension: string;
  category: CategoryKey;
  month: string | null;
  bytes: number;
  modifiedAt: string;
  previewKind: PreviewKind;
}

interface FilePage {
  items: FileItem[];
  page: number;
  pageSize: number;
  total: number;
  pages: number;
}

interface MediaFormatProbe {
  recognized: boolean;
  format: "jpeg" | "png" | "gif" | "webp" | null;
  reason: string;
}

const CATEGORY_META: Record<
  CategoryKey,
  { label: string; short: string; tone: string; description: string }
> = {
  video: {
    label: "视频",
    short: "VID",
    tone: "violet",
    description: "MP4、MOV 等聊天视频",
  },
  document: {
    label: "文档",
    short: "DOC",
    tone: "blue",
    description: "PDF、Office、文本文件",
  },
  installer: {
    label: "安装包",
    short: "APP",
    tone: "orange",
    description: "APK、EXE、MSI",
  },
  image: {
    label: "普通图片",
    short: "IMG",
    tone: "rose",
    description: "可直接预览的 JPG、PNG、GIF",
  },
  audio: {
    label: "音频",
    short: "AUD",
    tone: "cyan",
    description: "MP3、M4A、WAV",
  },
  database: {
    label: "聊天数据库",
    short: "DB",
    tone: "slate",
    description: "消息与索引数据库，仅显示元数据",
  },
  encrypted: {
    label: "加密媒体",
    short: "DAT",
    tone: "green",
    description: "客户端媒体与附件容器",
  },
  archive: {
    label: "压缩包",
    short: "ZIP",
    tone: "amber",
    description: "ZIP、RAR、7Z 等",
  },
  cache: {
    label: "缓存",
    short: "TMP",
    tone: "gray",
    description: "客户端临时缓存",
  },
  other: {
    label: "其他",
    short: "ETC",
    tone: "gray",
    description: "配置、组件和其他文件",
  },
};

const CATEGORY_ORDER: CategoryKey[] = [
  "encrypted",
  "video",
  "document",
  "installer",
  "database",
  "image",
  "audio",
  "archive",
  "cache",
  "other",
];

const THEME_STORAGE_KEY = "local-storage-viewer-theme";
const PRODUCT_LABELS: Record<ProductKey, string> = {
  wechat: "微信",
  qq: "QQ",
};

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** index;
  return `${value >= 100 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

function formatCount(value: number) {
  return new Intl.NumberFormat("zh-CN").format(value);
}

function sourceLabel(product: ProductKey, source: SourceKey) {
  if (source === "legacy") return "本机迁移前目录";
  return product === "wechat" ? "本机迁移后目录" : "本机当前目录";
}

export default function Home() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [filePage, setFilePage] = useState<FilePage | null>(null);
  const [product, setProduct] = useState<"all" | ProductKey>("all");
  const [source, setSource] = useState<"all" | SourceKey>("all");
  const [category, setCategory] = useState<"all" | CategoryKey>("all");
  const [month, setMonth] = useState("all");
  const [sort, setSort] = useState("sizeDesc");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<FileItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<FileItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [formatRecognitionEnabled, setFormatRecognitionEnabled] =
    useState(false);
  const [formatResult, setFormatResult] = useState<{
    fileId: string;
    probe: MediaFormatProbe;
  } | null>(null);
  const [scanning, setScanning] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [theme, setTheme] = useState<Theme>("light");

  const categoryMap = useMemo(
    () =>
      new Map(
        (summary?.categories ?? []).map((item) => [
          item.name as CategoryKey,
          item,
        ]),
      ),
    [summary],
  );

  const loadSummary = useCallback(async (refresh = false) => {
    setScanning(true);
    setError("");
    try {
      const params = new URLSearchParams({ product, source });
      if (refresh) params.set("refresh", "1");
      const response = await fetch(`/api/summary?${params}`);
      const data = (await response.json()) as Summary & { error?: string };
      if (!response.ok) throw new Error(data.error || "无法扫描本机数据");
      setSummary(data);
      return data;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法扫描本机数据");
      return null;
    } finally {
      setScanning(false);
    }
  }, [product, source]);

  const loadFiles = useCallback(async (targetPage: number) => {
    setLoadingFiles(true);
    setError("");
    try {
      const params = new URLSearchParams({
        product,
        source,
        category,
        month,
        sort,
        query,
        page: String(targetPage),
        pageSize: "50",
      });
      const response = await fetch(`/api/files?${params}`);
      const data = (await response.json()) as FilePage & { error?: string };
      if (!response.ok) throw new Error(data.error || "无法读取文件列表");
      setFilePage(data);
      setPage(data.page);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法读取文件列表");
    } finally {
      setLoadingFiles(false);
    }
  }, [category, month, product, query, sort, source]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadSummary(), 0);
    return () => window.clearTimeout(timer);
  }, [loadSummary]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = (next: Theme) => {
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
      setTheme(next);
    };
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    applyTheme(
      stored === "light" || stored === "dark"
        ? stored
        : mediaQuery.matches
          ? "dark"
          : "light",
    );
    const followSystemTheme = (event: MediaQueryListEvent) => {
      if (!window.localStorage.getItem(THEME_STORAGE_KEY)) {
        applyTheme(event.matches ? "dark" : "light");
      }
    };
    mediaQuery.addEventListener("change", followSystemTheme);
    return () => mediaQuery.removeEventListener("change", followSystemTheme);
  }, []);

  useEffect(() => {
    if (!summary) return;
    const timer = window.setTimeout(
      () => void loadFiles(1),
      query.trim() ? 260 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [summary, loadFiles, query]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (
      !formatRecognitionEnabled ||
      !selected ||
      selected.category !== "encrypted"
    ) {
      return;
    }

    const controller = new AbortController();
    void fetch(`/api/media/${selected.id}?probe=1`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json()) as MediaFormatProbe & {
          error?: string;
        };
        if (!response.ok) throw new Error(data.error || "无法识别媒体格式");
        setFormatResult({ fileId: selected.id, probe: data });
      })
      .catch((reason) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setFormatResult({
          fileId: selected.id,
          probe: {
            recognized: false,
            format: null,
            reason:
              reason instanceof Error ? reason.message : "无法识别媒体格式",
          },
        });
      });

    return () => controller.abort();
  }, [formatRecognitionEnabled, selected]);

  async function refreshAll() {
    const next = await loadSummary(true);
    if (next) await loadFiles(1);
    setToast("索引已更新");
  }

  async function revealFile(file: FileItem) {
    try {
      const response = await fetch("/api/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: file.id }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "无法定位文件");
      setToast("已在资源管理器中定位");
    } catch (reason) {
      setToast(reason instanceof Error ? reason.message : "无法定位文件");
    }
  }

  async function deleteFile() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      const response = await fetch("/api/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pendingDelete.id,
          confirmName: pendingDelete.name,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) throw new Error(data.error || "无法删除文件");

      setSelected((current) =>
        current?.id === pendingDelete.id ? null : current,
      );
      setPendingDelete(null);
      const next = await loadSummary(true);
      if (next) await loadFiles(page);
      setToast(data.message || "文件已移入工具回收区");
    } catch (reason) {
      setToast(reason instanceof Error ? reason.message : "无法删除文件");
    } finally {
      setDeleting(false);
    }
  }

  function toggleFormatRecognition(enabled: boolean) {
    setFormatRecognitionEnabled(enabled);
    setFormatResult(null);
    setToast(
      enabled
        ? "已开启媒体格式识别；只校验标准图片文件头"
        : "媒体格式识别已关闭",
    );
  }

  function toggleTheme() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    setTheme(next);
  }

  const productMap = new Map(
    (summary?.products ?? []).map((item) => [item.name as ProductKey, item]),
  );
  const wechatStats = productMap.get("wechat");
  const qqStats = productMap.get("qq");
  const visibleRoots = (summary?.roots ?? []).filter(
    (root) =>
      (product === "all" || root.product === product) &&
      (source === "all" || root.source === source),
  );
  const selectedRoot =
    visibleRoots.find((root) => root.exists) ?? visibleRoots[0] ?? null;
  const formatProbe =
    selected && formatResult?.fileId === selected.id
      ? formatResult.probe
      : null;
  const probingFormat =
    formatRecognitionEnabled &&
    selected?.category === "encrypted" &&
    formatProbe === null;

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            数
          </div>
          <div>
            <p className="eyebrow">LOCAL · CONTROLLED ACCESS</p>
            <h1>微信 / QQ 数据柜</h1>
          </div>
        </div>
        <div className="topbar-actions">
          <div className="privacy-pill">
            <span className="status-dot" />
            仅限本机 · 不同步 · 删除前确认
          </div>
          <button
            className="theme-toggle"
            type="button"
            onClick={toggleTheme}
            aria-label={`切换到${theme === "dark" ? "亮色" : "暗夜"}模式`}
            title={`切换到${theme === "dark" ? "亮色" : "暗夜"}模式`}
          >
            <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
            {theme === "dark" ? "亮色" : "暗夜"}
          </button>
          <label
            className={`format-switch ${formatRecognitionEnabled ? "active" : ""}`}
            title="只校验 .dat 文件是否已经是标准图片；不修改任何字节"
          >
            <input
              type="checkbox"
              checked={formatRecognitionEnabled}
              onChange={(event) =>
                toggleFormatRecognition(event.target.checked)
              }
            />
            <span className="switch-track" aria-hidden="true">
              <i />
            </span>
            <span>
              <strong>媒体格式识别</strong>
              <small>{formatRecognitionEnabled ? "已开启" : "已关闭"}</small>
            </span>
          </label>
          <button
            className="button secondary"
            onClick={() => void refreshAll()}
            disabled={scanning}
          >
            {scanning ? "正在扫描…" : "刷新索引"}
          </button>
        </div>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">YOUR LOCAL CHAT ARCHIVE</p>
          <h2>知道空间花在哪里，也能找到每一个文件。</h2>
          <p className="hero-copy">
            只查看这台电脑已经配置的微信与 QQ 目录，不执行迁移、复制或同步。
            支持按产品与数据源独立筛选、预览、可恢复删除，以及识别内容本身已经是
            标准图片的 .dat 文件；不解密、不转换、不获取密钥。
          </p>
        </div>
        <div className="storage-visual" aria-label="微信与 QQ 数据总容量">
          <div
            className="storage-ring"
            style={
              {
                "--active-share": `${
                  summary?.totalBytes
                    ? ((wechatStats?.bytes ?? 0) / summary.totalBytes) * 100
                    : 0
                }%`,
              } as React.CSSProperties
            }
          >
            <div>
              <strong>{formatBytes(summary?.totalBytes ?? 0)}</strong>
              <span>已索引数据</span>
            </div>
          </div>
          <div className="storage-legend">
            <span>
              <i className="legend-dot active" /> 微信{" "}
              {formatBytes(wechatStats?.bytes ?? 0)}
            </span>
            <span>
              <i className="legend-dot legacy" /> QQ{" "}
              {formatBytes(qqStats?.bytes ?? 0)}
            </span>
          </div>
        </div>
      </section>

      <section className="overview-grid">
        <article className="stat-card primary">
          <p>当前视图</p>
          <strong>{formatCount(summary?.viewFileCount ?? 0)}</strong>
          <span>{formatBytes(summary?.viewBytes ?? 0)} · 仅文件元数据</span>
        </article>
        <article className="stat-card">
          <p>微信</p>
          <strong>{formatBytes(wechatStats?.bytes ?? 0)}</strong>
          <span>{formatCount(wechatStats?.fileCount ?? 0)} 个文件</span>
        </article>
        <article className="stat-card">
          <p>QQ</p>
          <strong>{formatBytes(qqStats?.bytes ?? 0)}</strong>
          <span>{formatCount(qqStats?.fileCount ?? 0)} 个文件</span>
        </article>
        <article className="stat-card">
          <p>索引更新时间</p>
          <strong className="time-value">
            {summary
              ? new Date(summary.builtAt).toLocaleTimeString("zh-CN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "—"}
          </strong>
          <span>新消息到达后可手动刷新</span>
        </article>
      </section>

      <section className="workspace">
        <aside className="category-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">DATA MAP</p>
              <h3>数据分类</h3>
            </div>
            <button
              className={category === "all" ? "tiny-filter active" : "tiny-filter"}
              onClick={() => setCategory("all")}
            >
              全部
            </button>
          </div>
          <div className="category-list">
            {CATEGORY_ORDER.map((key) => {
              const meta = CATEGORY_META[key];
              const aggregate = categoryMap.get(key);
              const percentage = summary?.viewBytes
                ? ((aggregate?.bytes ?? 0) / summary.viewBytes) * 100
                : 0;
              return (
                <button
                  key={key}
                  className={`category-row ${category === key ? "active" : ""}`}
                  onClick={() => setCategory(key)}
                >
                  <span className={`file-badge ${meta.tone}`}>{meta.short}</span>
                  <span className="category-copy">
                    <span>
                      <strong>{meta.label}</strong>
                      <em>{formatBytes(aggregate?.bytes ?? 0)}</em>
                    </span>
                    <small>{meta.description}</small>
                    <i>
                      <b style={{ width: `${Math.max(percentage, 0.5)}%` }} />
                    </i>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="root-note">
            <span>
              数据源 · {visibleRoots.filter((root) => root.exists).length}/
              {visibleRoots.length} 可用
            </span>
            <code title={selectedRoot?.displayPath}>
              {selectedRoot
                ? `${selectedRoot.label} · ${selectedRoot.exists ? "可用" : "未找到"}`
                : "没有配置匹配目录"}
            </code>
          </div>
        </aside>

        <section className="file-panel">
          <div className="file-toolbar">
            <div className="search-box">
              <span aria-hidden="true">⌕</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索文件名、扩展名或路径…"
                aria-label="搜索微信或 QQ 文件"
              />
              {query && (
                <button onClick={() => setQuery("")} aria-label="清除搜索">
                  ×
                </button>
              )}
            </div>
            <select
              value={product}
              onChange={(event) =>
                setProduct(event.target.value as "all" | ProductKey)
              }
              aria-label="产品"
            >
              <option value="all">微信 + QQ</option>
              <option value="wechat">仅微信</option>
              <option value="qq">仅 QQ</option>
            </select>
            <select
              value={source}
              onChange={(event) =>
                setSource(event.target.value as "all" | SourceKey)
              }
              aria-label="数据源"
            >
              <option value="active">本机当前 / 迁移后目录</option>
              <option value="legacy">本机迁移前目录</option>
              <option value="all">全部数据源</option>
            </select>
            <select
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              aria-label="月份"
            >
              <option value="all">全部月份</option>
              {(summary?.months ?? []).map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name} · {formatBytes(item.bytes)}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="排序方式"
            >
              <option value="sizeDesc">从大到小</option>
              <option value="sizeAsc">从小到大</option>
              <option value="monthDesc">月份从新到旧</option>
              <option value="nameAsc">按名称</option>
            </select>
          </div>

          <div className="result-heading">
            <div>
              <h3>
                {category === "all" ? "全部文件" : CATEGORY_META[category].label}
              </h3>
              <p>
                {loadingFiles
                  ? "正在读取…"
                  : `${formatCount(filePage?.total ?? 0)} 个匹配文件`}
              </p>
            </div>
            {(category === "database" || category === "encrypted") && (
              <div className="info-callout">
                {category === "database"
                  ? "数据库受保护：只显示元数据，不提供删除或密钥提取。"
                  : formatRecognitionEnabled
                    ? "格式识别已开启：只预览本身就是标准图片的 .dat 原文件。"
                    : "媒体格式识别已关闭。可用页面顶部开关临时开启。"}
              </div>
            )}
          </div>

          {error && <div className="error-banner">{error}</div>}

          <div className={`file-table-wrap ${loadingFiles ? "loading" : ""}`}>
            <table className="file-table">
              <thead>
                <tr>
                  <th>文件</th>
                  <th>类别</th>
                  <th>目录月份</th>
                  <th>大小</th>
                  <th>来源</th>
                  <th aria-label="操作" />
                </tr>
              </thead>
              <tbody>
                {(filePage?.items ?? []).map((file) => {
                  const meta = CATEGORY_META[file.category];
                  return (
                    <tr key={file.id}>
                      <td>
                        <div className="file-name-cell">
                          <span className={`file-badge ${meta.tone}`}>
                            {meta.short}
                          </span>
                          <div>
                            <strong title={file.name}>{file.name}</strong>
                            <span title={file.displayPath}>{file.displayPath}</span>
                          </div>
                        </div>
                      </td>
                      <td>{meta.label}</td>
                      <td>{file.month ?? "—"}</td>
                      <td className="size-cell">{formatBytes(file.bytes)}</td>
                      <td>
                        <span className={`source-tag ${file.source}`}>
                          {PRODUCT_LABELS[file.product]} ·{" "}
                          {sourceLabel(file.product, file.source).replace(
                            "本机",
                            "",
                          )}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button onClick={() => setSelected(file)}>
                            {file.previewKind
                              ? "预览"
                              : formatRecognitionEnabled &&
                                  file.category === "encrypted"
                                ? "识别"
                                : "详情"}
                          </button>
                          <button onClick={() => void revealFile(file)}>
                            定位
                          </button>
                          <button
                            className="danger-link"
                            disabled={file.category === "database"}
                            title={
                              file.category === "database"
                                ? "数据库文件受保护，不能删除"
                                : "移出客户端目录并放入工具回收区"
                            }
                            onClick={() => setPendingDelete(file)}
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!loadingFiles && !(filePage?.items.length ?? 0) && (
                  <tr>
                    <td colSpan={6}>
                      <div className="empty-state">
                        <strong>没有匹配文件</strong>
                        <span>尝试清除搜索或切换分类。</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <button
              disabled={(filePage?.page ?? 1) <= 1 || loadingFiles}
              onClick={() => void loadFiles((filePage?.page ?? 1) - 1)}
            >
              上一页
            </button>
            <span>
              第 {filePage?.page ?? 1} / {filePage?.pages ?? 1} 页
            </span>
            <button
              disabled={
                (filePage?.page ?? 1) >= (filePage?.pages ?? 1) || loadingFiles
              }
              onClick={() => void loadFiles((filePage?.page ?? 1) + 1)}
            >
              下一页
            </button>
          </div>
        </section>
      </section>

      {selected && (
        <div
          className="preview-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section
            className="preview-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="preview-title"
          >
            <header>
              <div>
                <p className="eyebrow">FILE INSPECTOR</p>
                <h3 id="preview-title">{selected.name}</h3>
              </div>
              <button
                className="close-button"
                onClick={() => setSelected(null)}
                aria-label="关闭预览"
              >
                ×
              </button>
            </header>

            <div className="preview-stage">
              {formatRecognitionEnabled &&
                selected.category === "encrypted" &&
                probingFormat && (
                  <div className="locked-preview">
                    <span className="format-spinner" />
                    <strong>正在识别媒体格式</strong>
                    <p>只读取文件头并校验图片魔数，不修改任何文件字节。</p>
                  </div>
                )}
              {formatRecognitionEnabled &&
                selected.category === "encrypted" &&
                formatProbe?.recognized && (
                  // The original bytes are streamed from the configured local root.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/media/${selected.id}`}
                    alt={`原文件预览 ${selected.name}`}
                  />
                )}
              {(!formatRecognitionEnabled ||
                selected.category !== "encrypted") &&
                selected.previewKind === "video" && (
                <video
                  controls
                  preload="metadata"
                  src={`/api/file/${selected.id}`}
                />
              )}
              {(!formatRecognitionEnabled ||
                selected.category !== "encrypted") &&
                selected.previewKind === "image" && (
                // The image is served only from the configured local roots.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/file/${selected.id}`}
                  alt={selected.name}
                />
              )}
              {(!formatRecognitionEnabled ||
                selected.category !== "encrypted") &&
                selected.previewKind === "audio" && (
                <div className="audio-preview">
                  <span className="audio-disc">♪</span>
                  <audio controls src={`/api/file/${selected.id}`} />
                </div>
              )}
              {(!formatRecognitionEnabled ||
                selected.category !== "encrypted") &&
                selected.previewKind === "pdf" && (
                <iframe
                  src={`/api/file/${selected.id}`}
                  title={`预览 ${selected.name}`}
                />
              )}
              {!selected.previewKind &&
                !(
                  formatRecognitionEnabled &&
                  selected.category === "encrypted" &&
                  (probingFormat || formatProbe?.recognized)
                ) && (
                <div className="locked-preview">
                  <span className={`file-badge ${CATEGORY_META[selected.category].tone}`}>
                    {CATEGORY_META[selected.category].short}
                  </span>
                  <strong>此类型不在浏览器中直接打开</strong>
                  <p>
                    {selected.category === "database" ||
                    selected.category === "encrypted"
                      ? selected.category === "database"
                        ? `这是${PRODUCT_LABELS[selected.product]}数据库。查看器不会读取正文、提取数据库密钥或允许删除。`
                        : formatRecognitionEnabled && formatProbe
                          ? formatProbe.reason
                          : "这是 .dat 媒体。开启页面顶部的“媒体格式识别”后，只检查它是否已经是标准图片。"
                      : "为避免意外运行程序或下载不安全内容，请在资源管理器中自行检查。"}
                  </p>
                </div>
              )}
            </div>

            <dl className="file-details">
              <div>
                <dt>类别</dt>
                <dd>{CATEGORY_META[selected.category].label}</dd>
              </div>
              <div>
                <dt>大小</dt>
                <dd>{formatBytes(selected.bytes)}</dd>
              </div>
              <div>
                <dt>目录月份</dt>
                <dd>{selected.month ?? "未标注"}</dd>
              </div>
              <div>
                <dt>来源</dt>
                <dd>
                  {PRODUCT_LABELS[selected.product]} ·{" "}
                  {sourceLabel(selected.product, selected.source)}
                </dd>
              </div>
              <div className="full-row">
                <dt>相对路径</dt>
                <dd>{selected.displayPath}</dd>
              </div>
            </dl>

            {selected.category === "installer" && (
              <div className="warning-callout">
                安装包可能来自聊天附件。定位后请确认来源，不要直接运行未知程序。
              </div>
            )}

            <footer>
              <button
                className="button primary"
                onClick={() => void revealFile(selected)}
              >
                在资源管理器中定位
              </button>
              <button
                className="button danger"
                disabled={selected.category === "database"}
                onClick={() => setPendingDelete(selected)}
              >
                删除
              </button>
              <button
                className="button secondary"
                onClick={() => setSelected(null)}
              >
                关闭
              </button>
            </footer>
          </section>
        </div>
      )}

      {pendingDelete && (
        <div className="confirm-backdrop" role="presentation">
          <section
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            aria-describedby="delete-description"
          >
            <span className="danger-mark" aria-hidden="true">
              !
            </span>
            <div>
              <p className="eyebrow">RECOVERABLE DELETE</p>
              <h3 id="delete-title">确认删除这个文件？</h3>
              <p id="delete-description">
                文件会移出{PRODUCT_LABELS[pendingDelete.product]}目录，放入同一磁盘的
                <code>.wechat-data-viewer-trash</code>
                工具回收区。对应客户端将无法继续读取它，但仍可手动恢复；此操作不会立即释放磁盘空间。
              </p>
              <strong className="delete-filename">{pendingDelete.name}</strong>
              <div className="confirm-actions">
                <button
                  className="button secondary"
                  disabled={deleting}
                  onClick={() => setPendingDelete(null)}
                >
                  取消
                </button>
                <button
                  className="button danger"
                  disabled={deleting}
                  onClick={() => void deleteFile()}
                >
                  {deleting ? "正在移动…" : "确认删除"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {scanning && !summary && (
        <div className="initial-loader" role="status">
          <span />
          <strong>正在建立本地索引</strong>
          <p>首次扫描已配置的微信与 QQ 目录，可能需要几秒钟。</p>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </main>
  );
}
