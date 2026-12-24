// Just enough to build a page with.

/** Straight quotes are for typing. */
export const smart = text => text
  .replace(/(^|[\s([—–/])"/g, '$1\u201c').replace(/"/g, '\u201d')
  .replace(/(^|[\s([—–\u201c])'(?=\S)/g, '$1\u2018').replace(/'/g, '\u2019');

/** h('button.option', { onclick }, 'Fight') */
export function h(tag, props = {}, ...children) {
  if (props instanceof Node || typeof props !== 'object' || props === null || Array.isArray(props)) { children.unshift(props); props = {}; }
  const [name, ...classes] = tag.split('.');
  const element = document.createElement(name || 'div');
  if (classes.length) element.className = classes.join(' ');
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key === 'style') Object.assign(element.style, value);
    else if (key === 'vars') for (const [name, v] of Object.entries(value)) element.style.setProperty(`--${name}`, v);
    else if (key === 'data') Object.assign(element.dataset, value);
    else if (key === 'class') element.className += ` ${value}`;
    else if (key === 'value') element.value = value;
    else element.setAttribute(key, value === true ? '' : value);
  }
  add(element, children);
  return element;
}

export function add(element, children) {
  for (const child of [children].flat(Infinity)) {
    if (child === null || child === undefined || child === false || child === '') continue;
    element.append(child instanceof Node ? child : smart(String(child)));
  }
  return element;
}

export const swap = (element, ...children) => { element.replaceChildren(); return add(element, children); };

let names = null;

/** Which words are worth picking out of a sentence: places, mostly. */
export function setNames(list) {
  names = list.length ? new RegExp(`\\b(${list.join('|')})\\b`, 'g') : null;
}

/** Text with the places in it picked out. */
export function rich(text) {
  const holder = document.createDocumentFragment();
  if (!names) { holder.append(smart(text)); return holder; }
  const whole = smart(text);
  let at = 0;
  for (const match of whole.matchAll(names)) {
    holder.append(whole.slice(at, match.index), h('b.name', {}, match[0]));
    at = match.index + match[0].length;
  }
  holder.append(whole.slice(at));
  return holder;
}

export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const narrow = () => matchMedia('(max-width: 860px)').matches;
