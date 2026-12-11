import { exportSave, importSave, wipeSave } from '../../core/save';
import { toast, bus } from '../../core/bus';
import { button, div } from '../dom';
import type { ModalHost } from '../Modal';
import type { GameState } from '../../core/types';
import type { Simulation } from '../../core/simulation';

/** 存档导入导出 */
export function openSavePanel(host: ModalHost, state: GameState, sim: Simulation): void {
  const body = div('');
  const hint = div(
    '',
    '存档自动保存在浏览器本地。你也可以导出 JSON 备份，或粘贴他人的存档覆盖当前进度。'
  );
  hint.style.cssText = 'font-size:11.5px;color:var(--ink-soft);line-height:1.6;margin-bottom:8px;';

  const area = document.createElement('textarea');
  area.className = 'save-area';
  area.placeholder = '在此粘贴存档 JSON…';
  area.value = exportSave(state);

  const status = div('', '');
  status.style.cssText = 'font-size:11px;min-height:16px;color:var(--green-dark);margin:6px 0;font-weight:700;';

  const setStatus = (text: string, bad = false) => {
    status.textContent = text;
    status.style.color = bad ? 'var(--red)' : 'var(--green-dark)';
  };

  const exportBtn = button('重新导出', 'btn btn--sm', () => {
    area.value = exportSave(state);
    setStatus('已生成最新存档 JSON');
  });

  const copyBtn = button('复制', 'btn btn--sm btn--blue', async () => {
    if (!area.value.trim()) area.value = exportSave(state);
    try {
      await navigator.clipboard.writeText(area.value);
      setStatus('已复制到剪贴板');
    } catch {
      area.select();
      document.execCommand('copy');
      setStatus('已选中并复制');
    }
  });

  const importBtn = button('导入并覆盖', 'btn btn--sm btn--green', () => {
    try {
      const next = importSave(area.value);
      Object.assign(state, next);
      bus.emit('world:rebuild');
      setStatus('导入成功，牧场已同步');
      toast('存档导入成功', 'good', '💾');
    } catch (err) {
      setStatus(`导入失败：${(err as Error).message}`, true);
      toast('存档格式无效', 'bad');
    }
  });

  const wipeBtn = button('清空存档并重开', 'btn btn--sm', () => {
    if (!window.confirm('确定要清空存档吗？此操作不可恢复。')) return;
    wipeSave();
    window.location.reload();
  });
  wipeBtn.style.background = 'linear-gradient(180deg,#f0a0a0,#d9534f)';

  const row = div('');
  row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
  row.append(exportBtn, copyBtn, importBtn);

  body.append(hint, area, status, row);

  host.open({
    title: '💾 存档管理',
    sub: 'JSON 导入 / 导出',
    body,
    footer: wipeBtn
  });
  void sim;
}
