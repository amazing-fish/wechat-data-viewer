import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import net from "node:net";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
const nextBin = path.join(
  projectRoot,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);

async function availablePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Unable to allocate a local test port"));
        return;
      }
      const { port } = address;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function waitForServer(baseUrl, child) {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Viewer server exited with code ${child.exitCode}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/summary`);
      if (response.ok) return;
    } catch {
      // The local server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Timed out waiting for the local viewer server");
}

test("WeChat and QQ indexing, format recognition, and recoverable delete enforce safety contracts", async () => {
  const temporaryRoot = mkdtempSync(path.join(tmpdir(), "wechat-viewer-test-"));
  const activeRoot = path.join(temporaryRoot, "active");
  const legacyRoot = path.join(temporaryRoot, "legacy");
  const qqActiveRoot = path.join(temporaryRoot, "qq-active");
  const qqSecondRoot = path.join(temporaryRoot, "qq-second");
  const qqMissingLegacyRoot = path.join(temporaryRoot, "qq-missing-legacy");
  const qqAccountRoot = path.join(qqActiveRoot, "123456789", "FileRecv");
  mkdirSync(activeRoot, { recursive: true });
  mkdirSync(legacyRoot, { recursive: true });
  mkdirSync(qqAccountRoot, { recursive: true });
  mkdirSync(qqSecondRoot, { recursive: true });

  const jpeg = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff,
    0xd9,
  ]);
  const recognizedPath = path.join(activeRoot, "standard-image.dat");
  const unknownPath = path.join(activeRoot, "unknown.dat");
  const textPath = path.join(activeRoot, "remove-me.txt");
  const databasePath = path.join(activeRoot, "message.db");
  const qqImagePath = path.join(qqAccountRoot, "qq-photo.jpg");
  const qqTextPath = path.join(qqAccountRoot, "remove-qq.txt");
  const qqSecondPath = path.join(qqSecondRoot, "second-root.txt");
  writeFileSync(recognizedPath, jpeg);
  writeFileSync(unknownPath, Buffer.from("not a standard image"));
  writeFileSync(textPath, "recoverable delete");
  writeFileSync(databasePath, "protected database");
  writeFileSync(qqImagePath, jpeg);
  writeFileSync(qqTextPath, "recoverable QQ delete");
  writeFileSync(qqSecondPath, "second configured QQ root");

  const port = await availablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: projectRoot,
      env: {
        ...process.env,
        WECHAT_ACTIVE_ROOT: activeRoot,
        WECHAT_LEGACY_ROOT: legacyRoot,
        QQ_ACTIVE_ROOTS: `${qqActiveRoot};${qqSecondRoot}`,
        QQ_LEGACY_ROOTS: qqMissingLegacyRoot,
      },
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  try {
    await waitForServer(baseUrl, child);
    const filesResponse = await fetch(
      `${baseUrl}/api/files?product=wechat&source=all&pageSize=100`,
    );
    assert.equal(filesResponse.status, 200);
    const files = await filesResponse.json();
    const recognized = files.items.find(
      (item) => item.name === "standard-image.dat",
    );
    const unknown = files.items.find((item) => item.name === "unknown.dat");
    const text = files.items.find((item) => item.name === "remove-me.txt");
    const database = files.items.find((item) => item.name === "message.db");
    assert.ok(recognized);
    assert.ok(unknown);
    assert.ok(text);
    assert.ok(database);

    const qqSummaryResponse = await fetch(
      `${baseUrl}/api/summary?product=qq&source=all`,
    );
    assert.equal(qqSummaryResponse.status, 200);
    const qqSummary = await qqSummaryResponse.json();
    assert.equal(qqSummary.viewFileCount, 3);
    assert.equal(
      qqSummary.roots.filter((root) => root.product === "qq").length,
      3,
    );
    assert.equal(
      qqSummary.roots.find((root) => root.id === "qq-legacy-1").exists,
      false,
    );

    const qqFilesResponse = await fetch(
      `${baseUrl}/api/files?product=qq&source=all&pageSize=100`,
    );
    assert.equal(qqFilesResponse.status, 200);
    const qqFiles = await qqFilesResponse.json();
    assert.equal(qqFiles.total, 3);
    assert.equal(qqFiles.items.every((item) => item.product === "qq"), true);
    const qqText = qqFiles.items.find((item) => item.name === "remove-qq.txt");
    assert.ok(qqText);
    assert.doesNotMatch(qqText.displayPath, /123456789/);
    assert.match(qqText.displayPath, /QQ · 本机当前目录账号/);

    const probeResponse = await fetch(
      `${baseUrl}/api/media/${recognized.id}?probe=1`,
    );
    const probe = await probeResponse.json();
    assert.equal(probeResponse.status, 200);
    assert.equal(probe.recognized, true);
    assert.equal(probe.format, "jpeg");

    const mediaResponse = await fetch(
      `${baseUrl}/api/media/${recognized.id}`,
    );
    assert.equal(mediaResponse.status, 200);
    assert.deepEqual(
      Buffer.from(await mediaResponse.arrayBuffer()),
      jpeg,
    );

    const unknownProbeResponse = await fetch(
      `${baseUrl}/api/media/${unknown.id}?probe=1`,
    );
    const unknownProbe = await unknownProbeResponse.json();
    assert.equal(unknownProbeResponse.status, 200);
    assert.equal(unknownProbe.recognized, false);

    const unknownMediaResponse = await fetch(
      `${baseUrl}/api/media/${unknown.id}`,
    );
    assert.equal(unknownMediaResponse.status, 422);

    const crossSiteDelete = await fetch(`${baseUrl}/api/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: text.id, confirmName: text.name }),
    });
    assert.equal(crossSiteDelete.status, 403);
    assert.equal(existsSync(textPath), true);

    const protectedDelete = await fetch(`${baseUrl}/api/delete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
      },
      body: JSON.stringify({
        id: database.id,
        confirmName: database.name,
      }),
    });
    assert.equal(protectedDelete.status, 403);
    assert.equal(existsSync(databasePath), true);

    const deleteResponse = await fetch(`${baseUrl}/api/delete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
      },
      body: JSON.stringify({ id: text.id, confirmName: text.name }),
    });
    const deleteResult = await deleteResponse.json();
    assert.equal(
      deleteResponse.status,
      200,
      deleteResult.error || "recoverable delete failed",
    );
    assert.equal(existsSync(textPath), false);

    const trashRoot = path.join(temporaryRoot, ".wechat-data-viewer-trash");
    const movedItems = readdirSync(
      path.join(trashRoot, "wechat", "wechat-active"),
      {
      withFileTypes: true,
      },
    );
    assert.equal(movedItems.length, 1);
    const itemRoot = path.join(
      trashRoot,
      "wechat",
      "wechat-active",
      movedItems[0].name,
    );
    assert.equal(readFileSync(path.join(itemRoot, "remove-me.txt"), "utf8"), "recoverable delete");
    const restore = JSON.parse(
      readFileSync(path.join(itemRoot, "restore.json"), "utf8"),
    );
    assert.equal(restore.originalPath, textPath);

    const qqDeleteResponse = await fetch(`${baseUrl}/api/delete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
      },
      body: JSON.stringify({ id: qqText.id, confirmName: qqText.name }),
    });
    assert.equal(qqDeleteResponse.status, 200);
    assert.equal(existsSync(qqTextPath), false);
    const qqTrashItems = readdirSync(
      path.join(trashRoot, "qq", "qq-active-1"),
      { withFileTypes: true },
    );
    assert.equal(qqTrashItems.length, 1);
  } catch (error) {
    if (stderr) {
      throw new Error(`${error instanceof Error ? error.message : error}\n${stderr}`);
    }
    throw error;
  } finally {
    child.kill();
    await new Promise((resolve) => {
      if (child.exitCode !== null) {
        resolve();
        return;
      }
      child.once("exit", resolve);
      setTimeout(resolve, 3_000);
    });
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
});
