import { statSync } from "node:fs";
import { Readable } from "node:stream";
import {
  createOriginalMediaStream,
  probeMediaFormat,
  recognizedFileName,
} from "@/lib/media-format";
import {
  assertSafeIndexedPath,
  getFileById,
} from "@/lib/storage-index";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const file = getFileById(id);
    if (!file) {
      return Response.json({ error: "文件不存在" }, { status: 404 });
    }

    const probe = probeMediaFormat(file);
    const url = new URL(request.url);
    if (url.searchParams.get("probe") === "1") {
      return Response.json(probe);
    }
    if (!probe.recognized || !probe.mimeType) {
      return Response.json({ error: probe.reason, ...probe }, { status: 422 });
    }

    const fullPath = assertSafeIndexedPath(file);
    const stat = statSync(fullPath);
    const stream = createOriginalMediaStream(file);
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": probe.mimeType,
        "Content-Length": String(stat.size),
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(
          recognizedFileName(file, probe),
        )}`,
        "Cache-Control": "private, no-store",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "无法识别媒体格式" },
      { status: 404 },
    );
  }
}
