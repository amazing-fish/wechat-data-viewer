import { spawn } from "node:child_process";
import {
  assertSafeIndexedPath,
  getFileById,
} from "@/lib/storage-index";
import { assertLocalMutationRequest } from "@/lib/local-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertLocalMutationRequest(request);
    const body = (await request.json()) as { id?: unknown };
    if (typeof body.id !== "string") {
      return Response.json({ error: "缺少文件标识" }, { status: 400 });
    }

    const file = getFileById(body.id);
    if (!file) {
      return Response.json({ error: "文件不存在" }, { status: 404 });
    }
    const fullPath = assertSafeIndexedPath(file);
    const child = spawn("explorer.exe", [`/select,${fullPath}`], {
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    });
    child.unref();
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "无法打开资源管理器",
      },
      { status: 500 },
    );
  }
}
