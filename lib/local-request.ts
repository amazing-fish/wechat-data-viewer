export function assertLocalMutationRequest(request: Request) {
  const requestUrl = new URL(request.url);
  if (
    requestUrl.hostname !== "127.0.0.1" &&
    requestUrl.hostname !== "localhost"
  ) {
    throw new Error("仅允许从本机查看器执行此操作");
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const originUrl = origin ? new URL(origin) : null;
  if (
    !originUrl ||
    !host ||
    originUrl.host !== host ||
    (originUrl.hostname !== "127.0.0.1" && originUrl.hostname !== "localhost")
  ) {
    throw new Error("已拦截非查看器页面发起的操作");
  }

  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    throw new Error("请求格式不正确");
  }
}
