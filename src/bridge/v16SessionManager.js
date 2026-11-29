import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

export function createV16SessionManager({
  workerPath, spawnFn = spawn, shutdownTimeoutMs = 15000, killTimeoutMs = 2000,
} = {}) {
  let worker;
  let queue = Promise.resolve();
  let nextId = 0;

  function serialize(operation) {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  }

  function startWorker() {
    const child = spawnFn('powershell.exe', [
      '-STA', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', workerPath
    ], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const current = { child, portalId: null, projectPath: null, stderr: '', stopping: false };
    worker = current;
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
    current.closeLines = () => lines.close();

    function fail(error) {
      current.pending?.reject(error);
    }

    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (data) => {
      current.stderr = (current.stderr + data).slice(-4096);
    });
    child.on('error', fail);
    child.stdin.on('error', fail);
    current.closed = new Promise((resolve) => child.once('close', (code) => {
      lines.close();
      if (worker === current) worker = undefined;
      fail(new Error(`V16 worker exited (${code}). ${current.stderr.trim()}`.trim()));
      resolve();
    }));
    lines.on('line', (line) => {
      if (current !== worker || current.stopping || !current.pending) return;
      try {
        const reply = JSON.parse(line);
        if (reply.id !== current.pending.id || !reply.result) {
          throw new Error('Invalid V16 worker reply.');
        }
        current.portalId = reply.portalId;
        current.projectPath = reply.projectPath;
        current.pending.resolve(reply.result);
      } catch (error) {
        fail(error);
      }
    });
    return current;
  }

  async function waitForClose(current, timeoutMs) {
    let timer;
    try {
      return await Promise.race([
        current.closed.then(() => true),
        new Promise((resolve) => { timer = setTimeout(resolve, timeoutMs, false); }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function stopWorker(current, force = false) {
    if (worker !== current) return;
    current.stopping = true;
    const { child } = current;
    if (!(force && current.portalId)) {
      child.stdin.end();
      if (await waitForClose(current, shutdownTimeoutMs)) return;
    }
    child.kill();
    if (await waitForClose(current, killTimeoutMs)) return;
    if (worker === current) worker = undefined;
    current.closeLines();
    child.stdin.destroy();
    child.stdout.destroy();
    child.stderr.destroy();
    child.unref?.();
  }

  function status() {
    return {
      active: Boolean(worker?.portalId),
      workerPid: worker?.child.pid ?? null,
      portalId: worker?.portalId ?? null,
      projectPath: worker?.projectPath ?? null,
    };
  }

  function run(action, parameters = {}, timeoutMs = 120000) {
    return serialize(async () => {
      if (!worker && action !== 'session_start') return null;
      const starting = !worker;
      const current = worker ?? startWorker();
      let timer;
      try {
        const result = await new Promise((resolve, reject) => {
          const id = ++nextId;
          current.pending = { id, resolve, reject };
          timer = setTimeout(() => reject(new Error(`V16 worker timed out executing ${action}.`)), timeoutMs);
          current.child.stdin.write(JSON.stringify({ id, action, parameters }) + '\n');
        });
        if (starting && (!result.ok || !current.portalId)) await stopWorker(current);
        return result;
      } catch (error) {
        await stopWorker(current, true);
        throw error;
      } finally {
        clearTimeout(timer);
        current.pending = undefined;
      }
    });
  }

  return {
    status,
    run,
    close: () => serialize(async () => {
      if (worker) await stopWorker(worker);
      return status();
    }),
  };
}
