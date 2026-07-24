import { assertLocalMutationRequest } from "@/lib/local-request";
import { getFileById } from "@/lib/storage-index";
import { moveToViewerTrash } from "@/lib/viewer-trash";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertLocalMutationRequest(request);
    const body = (await request.json()) as {
      id?: unknown;
      confirmName?: unknown;
    };
    if (typeof body.id !== "string" || typeof body.confirmName !== "string") {
      return Response.json({ error: "缺少删除确认信息" }, { status: 400 });
    }

    const file = getFileById(body.id);
    if (!file) {
      return Response.json({ error: "文件不存在或索引已更新" }, { status: 404 });
    }
    if (body.confirmName !== file.name) {
      return Response.json({ error: "文件名确认不匹配" }, { status: 409 });
    }

    const result = moveToViewerTrash(file);
    return Response.json({
      ok: true,
      message: "文件已移出客户端目录并放入工具回收区",
      ...result,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "无法删除文件" },
      { status: 403 },
    );
  }
}
