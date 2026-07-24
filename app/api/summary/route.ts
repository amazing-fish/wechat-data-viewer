import { getSummary } from "@/lib/wechat-index";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";
  try {
    return Response.json(getSummary(forceRefresh));
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "无法建立微信数据索引",
      },
      { status: 500 },
    );
  }
}
