/**
 * TIA Portal 防丢档定时自动保存守护
 * 借鉴 tia_auto_save：支持开关、间隔配置、保存前自动快照与立即触发保存
 */

export function createAutoSaveGuard({
  onSave = null,
  onSnapshot = null,
  onLog = null,
  defaultVersion = '21',
} = {}) {
  let timer = null;
  let saving = false;

  const state = {
    enabled: false,
    intervalMinutes: 10,
    version: String(defaultVersion),
    snapshotBeforeSave: true,
    lastSavedAt: null,
    lastStatus: 'idle',
    lastError: null,
    saveCount: 0,
    nextRunAt: null,
  };

  function log(level, message, meta = {}) {
    if (typeof onLog === 'function') {
      onLog(level, 'autosave', message, meta);
    }
  }

  function scheduleNext() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (!state.enabled) {
      state.nextRunAt = null;
      return;
    }
    const intervalMs = Math.max(1, Number(state.intervalMinutes) || 10) * 60 * 1000;
    state.nextRunAt = new Date(Date.now() + intervalMs).toISOString();
    timer = setInterval(() => {
      state.nextRunAt = new Date(Date.now() + intervalMs).toISOString();
      triggerNow().catch(() => {});
    }, intervalMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  }

  function getStatus() {
    return { ...state };
  }

  function updateConfig({ enabled, intervalMinutes, version, snapshotBeforeSave } = {}) {
    if (enabled !== undefined) {
      state.enabled = Boolean(enabled);
    }
    if (intervalMinutes !== undefined) {
      const mins = Number(intervalMinutes);
      if (!Number.isFinite(mins) || mins < 1 || mins > 1440) {
        throw new Error('自动保存间隔必须在 1 到 1440 分钟之间。');
      }
      state.intervalMinutes = mins;
    }
    if (version !== undefined && String(version).trim()) {
      state.version = String(version).trim();
    }
    if (snapshotBeforeSave !== undefined) {
      state.snapshotBeforeSave = Boolean(snapshotBeforeSave);
    }

    scheduleNext();
    log(
      'info',
      state.enabled
        ? `已开启防丢档自动保存守护（间隔 ${state.intervalMinutes} 分钟，目标版本 V${state.version}）。`
        : '已暂停防丢档自动保存守护。',
      getStatus(),
    );
    return getStatus();
  }

  async function triggerNow({ version, projectPath } = {}) {
    if (saving) {
      return {
        ok: false,
        reason: '上一次自动保存尚未完成，已跳过本次触发。',
        status: getStatus(),
      };
    }

    saving = true;
    const targetVersion = String(version || state.version || '21');
    let snapshot = null;

    try {
      if (state.snapshotBeforeSave && typeof onSnapshot === 'function') {
        snapshot = onSnapshot({
          label: `自动保存前快照 (V${targetVersion})`,
          targetPath: projectPath || null,
          toolName: 'auto_save_guard',
        });
      }

      let result = null;
      if (typeof onSave === 'function') {
        result = await onSave({ version: targetVersion, projectPath });
      } else {
        result = { ok: true, dryRun: true, message: '未挂载 Bridge 保存通道，仅完成状态记录。' };
      }

      state.lastSavedAt = new Date().toISOString();
      state.lastStatus = 'success';
      state.lastError = null;
      state.saveCount += 1;

      log('info', `TIA 工程自动保存成功（版本 V${targetVersion}，累计 ${state.saveCount} 次）。`, {
        version: targetVersion,
        snapshotId: snapshot?.id || null,
      });

      return {
        ok: true,
        savedAt: state.lastSavedAt,
        snapshot,
        result,
        status: getStatus(),
      };
    } catch (err) {
      state.lastStatus = 'error';
      state.lastError = err.message;
      log('error', `TIA 工程自动保存失败：${err.message}`, { version: targetVersion });
      return {
        ok: false,
        error: err.message,
        reason: err.message,
        snapshot,
        status: getStatus(),
      };
    } finally {
      saving = false;
    }
  }

  function dispose() {
    state.enabled = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    state.nextRunAt = null;
  }

  return {
    getStatus,
    updateConfig,
    triggerNow,
    dispose,
  };
}
