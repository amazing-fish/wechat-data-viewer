import { queryFiles } from "@/lib/storage-index";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function boundedNumber(value: string | null, fallback: number, max: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  try {
    return Response.json(
      queryFiles({
        product: url.searchParams.get("product") ?? "all",
        source: url.searchParams.get("source") ?? "active",
        category: url.searchParams.get("category") ?? "all",
        month: url.searchParams.get("month") ?? "all",
        query: url.searchParams.get("query") ?? "",
        sort: url.searchParams.get("sort") ?? "sizeDesc",
        page: boundedNumber(url.searchParams.get("page"), 1, 100_000),
        pageSize: boundedNumber(url.searchParams.get("pageSize"), 50, 100),
      }),
    );
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "无法读取文件索引",
      },
      { status: 500 },
    );
  }
}
