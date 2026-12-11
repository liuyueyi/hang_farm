/** 极简 DOM 构建工具 */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function div(className?: string, text?: string): HTMLDivElement {
  return el('div', className, text);
}

export function span(className?: string, text?: string): HTMLSpanElement {
  return el('span', className, text);
}

export function button(label: string, className = 'btn btn--sm', onClick?: () => void): HTMLButtonElement {
  const b = el('button', className, label);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export function clear(node: HTMLElement): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export interface ListCardOpts {
  thumb: string;
  name: string;
  desc: string;
  actions: HTMLElement[];
  locked?: boolean;
}

export function listCard(o: ListCardOpts): HTMLElement {
  const card = div(`list-card${o.locked ? ' locked' : ''}`);
  const thumb = div('thumb', o.thumb);
  const info = div('info');
  info.appendChild(div('name', o.name));
  const desc = div('desc');
  desc.innerHTML = o.desc;
  info.appendChild(desc);
  const act = div('act');
  for (const a of o.actions) act.appendChild(a);
  card.append(thumb, info, act);
  return card;
}

export function switchEl(on: boolean, onToggle: () => void): HTMLElement {
  const s = div(`switch${on ? ' on' : ''}`);
  s.addEventListener('click', onToggle);
  return s;
}

/** 简易提示：给按钮加 title */
export function tip(node: HTMLElement, text: string): HTMLElement {
  node.title = text;
  return node;
}
