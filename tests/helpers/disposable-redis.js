import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The fixture only accepts an executable. It always creates its own server,
// loopback port and private working directory. No external Redis URL is accepted.
const binary = process.env.AUDIT_TEST_REDIS_SERVER || "redis-server";
const probe = spawnSync(binary, ["--version"], {
  encoding: "utf8",
  windowsHide: true,
});
export const redisAvailable =
  probe.status === 0 && /Redis server v=/.test(probe.stdout);
if (process.env.AUDIT_TEST_REDIS_SERVER && !redisAvailable)
  throw new Error("Requested disposable Redis executable unavailable");

function resp(args) {
  const chunks = [Buffer.from("*" + args.length + "\r\n")];
  for (const arg of args) {
    const b = Buffer.from(String(arg));
    chunks.push(Buffer.from("$" + b.length + "\r\n"), b, Buffer.from("\r\n"));
  }
  return Buffer.concat(chunks);
}

export async function startDisposableRedis() {
  const listener = net.createServer();
  await new Promise((resolve, reject) =>
    listener.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const dir = await mkdtemp(join(tmpdir(), "bimcode-ledger-test-"));
  const child = spawn(
    binary,
    [
      "--bind",
      "127.0.0.1",
      "--port",
      String(port),
      "--save",
      "",
      "--appendonly",
      "no",
      "--databases",
      "512",
    ],
    {
      cwd: dir,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const exited = new Promise((resolve) => child.once("close", resolve));
  const stop = async () => {
    child.kill();
    await exited;
    await rm(dir, { recursive: true, force: true });
  };
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Disposable Redis readiness timed out")),
        10000,
      );
      let log = "";
      child.stdout.on("data", (data) => {
        log = (log + data).slice(-16000);
        if (/Ready to accept connections/i.test(log)) {
          clearTimeout(timer);
          resolve();
        }
      });
      child.once("error", reject);
      child.once("exit", () => {
        clearTimeout(timer);
        reject(new Error("Disposable Redis exited"));
      });
    });
  } catch (err) {
    await stop();
    throw err;
  }
  let database = 0;
  function connection() {
    const db = ++database;
    return (args) =>
      new Promise((resolve, reject) => {
        const socket = net.createConnection({ host: "127.0.0.1", port });
        const fail = (err) => {
          socket.destroy();
          reject(err);
        };
        socket.once("error", fail);
        socket.setTimeout(5000, () => fail(new Error("Local Redis timed out")));
        socket.once("connect", () =>
          socket.write(Buffer.concat([resp(["SELECT", db]), resp(args)])),
        );
        let incoming = Buffer.alloc(0);
        socket.on("data", (data) => {
          incoming = Buffer.concat([incoming, data]);
          if (incoming.length < 6) return;
          if (incoming.subarray(0, 5).toString() !== "+OK\r\n")
            return fail(new Error("Local database selection failed"));
          const end = incoming.indexOf("\r\n", 5);
          if (end < 0) return;
          const type = String.fromCharCode(incoming[5]);
          const line = incoming.subarray(6, end).toString();
          let result;
          if (type === "-") return fail(new Error(line));
          if (type === "$") {
            const length = Number(line);
            if (length >= 0 && incoming.length < end + length + 4) return;
            result =
              length === -1
                ? null
                : incoming.subarray(end + 2, end + 2 + length).toString();
          } else if (type === "+") result = line;
          else if (type === ":") result = Number(line);
          else if (type === "*" && Number(line) === 2) {
            // The interview limiter returns exactly two RESP integers.
            const pair = /^:(\d+)\r\n:(\d+)\r\n/.exec(
              incoming.subarray(end + 2).toString(),
            );
            if (!pair) return;
            result = [Number(pair[1]), Number(pair[2])];
          } else return fail(new Error("Unexpected local Redis reply"));
          socket.destroy();
          resolve(result);
        });
        socket.once("close", () =>
          reject(new Error("Local Redis connection closed")),
        );
      });
  }
  return { connection, stop };
}
