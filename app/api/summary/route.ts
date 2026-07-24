import { getSummary } from "@/lib/storage-index";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";
  try {
    return Response.json(
      getSummary(forceRefresh, {
        product: url.searchParams.get("product") ?? "all",
        source: url.searchParams.get("source") ?? "all",
      }),
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "无法建立本机数据索引",
      },
      { status: 500 },
    );
  }
}
