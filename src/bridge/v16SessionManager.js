import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

export function createV16SessionManager({ workerPath, spawnFn = spawn } = {}) {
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
    const current = { child, portalId: null, projectPath: null, stderr: '' };
    worker = current;
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });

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
      if (!current.pending) return;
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

  async function stopWorker(current, force = false) {
    if (worker !== current) return;
    if (force && current.portalId) current.child.kill();
    else current.child.stdin.end();
    const timer = setTimeout(() => current.child.kill(), 15000);
    try {
      await current.closed;
    } finally {
      clearTimeout(timer);
    }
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
      const current = worker ?? startWorker();
      let timer;
      try {
        const result = await new Promise((resolve, reject) => {
          const id = ++nextId;
          current.pending = { id, resolve, reject };
          timer = setTimeout(() => reject(new Error(`V16 worker timed out executing ${action}.`)), timeoutMs);
          current.child.stdin.write(JSON.stringify({ id, action, parameters }) + '\n');
        });
        if (action === 'session_start' && !current.portalId) await stopWorker(current);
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
