// Small inked drawings, each on a 32 by 32 square. Outlines take their colour
// from the page (--line), so they sit on paper and on the night alike.

const INK = 'stroke="var(--line,#241f3a)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"';
const g = inner => `<g fill="none" ${INK}>${inner}</g>`;
const p = (d, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const plain = (d, fill) => `<path d="${d}" fill="${fill}" stroke="none"/>`;
const dot = (x, y, r, fill = 'var(--line,#241f3a)') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;
const disc = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

const STEEL = '#c9ced8';
const DARK_STEEL = '#8d95a8';
const GOLD = '#e8b64c';
const COPPER = '#d98b52';
const WOOD = '#9a6a42';
const LEATHER = '#a9713f';
const RUBY = '#d11f45';
const LIGHT_RUBY = '#ff7f97';
const CREAM = '#f3ead6';
const BONE = '#e9e0c8';
const LEAF = '#5f9150';

const sword = (blade, guard, extra = '') => `<g transform="rotate(45 16 16)">${blade}${extra}${p(guard, GOLD)}${p('M15 24h2v5h-2z', WOOD)}${disc(16, 30, 1.3, GOLD)}</g>`;

const DRAWINGS = {
  // ---- goods ----
  food: g(p('M9 28C6 25 11 14 16 10c2-1 7 3 6 6-4 5-10 14-13 12z', '#e58a3c') + p('M14 17l3 2M12 21l3 2M17 13l2 2') + p('M18 11c-1-4 0-7 1-8 2 2 2 4 1 7M20 12c2-4 5-6 8-6 0 3-3 6-7 7M20 11c1-3 4-6 6-7', LEAF)),
  wheat: g(p('M16 30C16 22 16 14 16 6', 'none', 'stroke="#a5792a"') +
    p('M16 9c-1-3-1-5 0-7 1 2 1 4 0 7z', GOLD) +
    [10, 14.5, 19].map(y => p(`M16 ${y + 4}c-4 0-6-2-6.500-6 4 0 6 2 6.500 6z`, GOLD) + p(`M16 ${y + 4}c4 0 6-2 6.500-6-4 0-6 2-6.500 6z`, '#d79f35')).join('') +
    p('M16 29c-3-1-5-3-6-6M16 29c3-1 5-3 6-6', 'none', 'stroke="#a5792a"')),
  salt: g(p('M7 20c2-6 5-12 9-12s7 6 9 12z', '#ffffff') + p('M4 20h24c0 5-4 8-8 8h-8c-4 0-8-3-8-8z', '#6f86ad') + p('M8 24c1 1.500 2 2 4 2.500', 'none', 'stroke="#a9bbd8"') + dot(13, 15, 0.8, '#b9c3d6') + dot(18, 13, 0.8, '#b9c3d6') + dot(18, 17, 0.8, '#b9c3d6') + dot(6, 8, 0.9, '#ffffff') + dot(25, 11, 0.9, '#ffffff')),
  cloth: g(p('M8 9l16-4c3 0 4 2 4 5s-1 5-3 6L10 20z', '#3f8f94') + p('M10 20v8c5 1 10-2 18-3v-14', '#57aeb0') + `<ellipse cx="8.500" cy="14.500" rx="4.500" ry="5.800" fill="#2f7378"/>` + p('M8.500 18c-2 0-2.800-2-2.800-3.600 0-1.700 1-2.900 2.500-2.900s2.200 1.200 2.200 2.600-.8 2-1.700 2', 'none', 'stroke="#d8f0ee"') + p('M15 21v6M20 20v5.500', 'none', 'stroke="#2f7378"')),
  hide: g(p('M12 4l4 2 4-2 1 4 6-1-1 5-3 2 1 6 4 3-3 4-5-2-4 4-4-4-5 2-3-4 4-3 1-6-3-2-1-5 6 1z', '#b07a48') + p('M16 9v12M12 13l2 1M20 13l-2 1M12.500 18l1.500.5M19.500 18l-1.500.5', 'none', 'stroke="#7d5230"')),
  wine: g(p('M13 3h6v6c3 2 4 4 4 7v11c0 1.500-1 2.500-2.500 2.500h-9C10 29.500 9 28.500 9 27V16c0-3 1-5 4-7z', '#54305f') + p('M9 17h14v7H9z', CREAM) + p('M13 3h6v3h-6z', '#a5324c') + p('M16 19c-1.500 0-1.500 3 0 3s1.500-3 0-3z', '#8c2f52')),
  tools: g(`<g transform="rotate(42 16 16)">${p('M15 9h2.500v20H15z', WOOD)}${p('M9 4h13c1 2 1 5 0 7H9c-1-2-1-5 0-7z', DARK_STEEL)}</g><g transform="rotate(-42 16 16)">${p('M14.500 8H17v21h-2.500z', '#b98752')}${p('M4 11C8 4 24 4 28 11c-7-3.500-17-3.500-24 0z', STEEL)}</g>`),
  furs: g(p('M6 26c-3-5-1-10 3-12l-1-3 4 1c1-4 4-7 8-8l-1 3c4-1 7 0 8 2l-3 1c3 3 2 8-1 11l3 1c-3 3-7 4-11 3l1 3c-4 1-8 0-10-2z', '#d9d3cc') + p('M6 26c-1.500-2.500-1.800-5-1-7 2 1 3 3 5 3-1 2 1 3 1 5.500-2 0-4-.5-5-1.500z', '#8c7466') + p('M13 17c2-3 5-5 8-6M15 21c2-2 5-3 7-4', 'none', 'stroke="#a69a90"')),
  silver: g(p('M11 8h10l2 6H9z', '#e6eaf1') + p('M5 17h10l2 7H3z', STEEL) + p('M18 17h10l2 7H16z', '#d8dde6') + p('M12.500 10.500h6M7 19.500h5.500M20 19.500h5.500', 'none', 'stroke="#ffffff"')),
  spice: g([0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<path transform="rotate(${a} 16 16)" d="M16 15c-2.600-3-3-8 0-12.500 3 4.500 2.600 9.500 0 12.500z" fill="${i % 2 ? '#c4662b' : '#a94c24'}"/>`).join('') + [0, 90, 180, 270].map(a => `<ellipse transform="rotate(${a} 16 16)" cx="16" cy="8.500" rx="1" ry="1.900" fill="#f0c27a" stroke="none"/>`).join('') + disc(16, 16, 2.4, '#7c3318')),
  relics: g(p('M10 28V12c0-6 3-9 6-9s6 3 6 9v16z', '#6d9b8b') + p('M7 28h18v2H7z', '#4e7668') + p('M10 11c4-2 8-2 12 0', 'none') + p('M12 14h3v2h-3zM17 14h3v2h-3z', '#f6d26b') + p('M16 15v5h-1.500M13 24h6', 'none')),
  rubies: g(p('M9 5h14l6 8-13 16L3 13z', RUBY) + plain('M9 5h7l-5 8H3z', '#e8436a') + plain('M16 5h7l6 8h-8z', '#b01638') + plain('M11 13h10l-5 16z', '#f0567a') + plain('M16 5l5 8H11z', LIGHT_RUBY) + p('M9 5h14l6 8-13 16L3 13zM3 13h26M11 13l5 16 5-16-5-8z')),

  // ---- about you ----
  heart: g(p('M16 28C7 21 3 16 3 11c0-4 3-7 6.500-7C12 4 14.500 5.500 16 8c1.500-2.500 4-4 6.500-4C26 4 29 7 29 11c0 5-4 10-13 17z', RUBY) + p('M7.500 11c0-2 1-3 2.500-3', 'none', 'stroke="#ff9db0"')),
  copper: g(disc(16, 16, 12.5, COPPER) + `<circle cx="16" cy="16" r="9" stroke="#a45f2f"/>` + p('M16 10l4 6-4 6-4-6z', '#f3b27a')),
  pack: g(p('M10 9c0-4 2-6 6-6s6 2 6 6', 'none') + p('M7 12c0-3 3-4 9-4s9 1 9 4v14c0 2-1 3-3 3H10c-2 0-3-1-3-3z', LEATHER) + p('M7 14c5 3 13 3 18 0M11 20h10v6H11z', '#c08a54') + p('M15 14h2v4h-2z', GOLD)),
  day: g(disc(16, 16, 6, '#ffd972') + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path transform="rotate(${a} 16 16)" d="M16 6V3" stroke="#ffd972" stroke-width="2.200"/>`).join('')),
  journal: g(p('M7 4h17c1 0 2 1 2 2v20c0 1-1 2-2 2H7c-2 0-3-1-3-3V7c0-2 1-3 3-3z', '#7a2b3f') + p('M8 25h18M4 25c0-2 1-3 3-3h19', CREAM) + p('M12 8h9v6h-9z', GOLD)),
  map: g(p('M3 7l8-3 10 4 8-3v20l-8 3-10-4-8 3z', '#ece3cf') + p('M11 4v20M21 8v20', 'none', 'stroke="#b9a98a"') + p('M6 19c4-5 6 1 9-3s5-3 8-6', 'none', `stroke="${RUBY}" stroke-dasharray="2.500 2.500"`)),
  sound: g(p('M4 12h5l7-6v20l-7-6H4z', CREAM) + p('M20 11c2 3 2 7 0 10M24 8c4 5 4 11 0 16', 'none', 'stroke="currentColor" stroke-width="2"')),
  quiet: g(p('M4 12h5l7-6v20l-7-6H4z', CREAM) + p('M21 12l7 8M28 12l-7 8', 'none', 'stroke="currentColor" stroke-width="2"')),
  menu: g(p('M6 9h20M6 16h20M6 23h20', 'none', 'stroke="currentColor" stroke-width="2.400"')),
  ship: g(p('M4 20h24c-1 5-4 8-8 8h-8c-4 0-7-3-8-8z', WOOD) + p('M15 4v16', 'none') + p('M16.500 5c6 2 9 7 9 12h-9z', CREAM) + p('M13.500 8c-4 2-6 6-6 9h6z', '#d9cfb8')),
  boot: g(p('M10 3h9v13c4 2 8 4 9 7v4H10c-1-7 1-15 0-24z', LEATHER) + p('M10 27h18v2.500H10zM10 7h9', '#5d3c22')),
  cave: g(p('M3 28C4 14 9 5 16 5s12 9 13 23z', '#77738a') + p('M10 28c0-8 2-14 6-14s6 6 6 14z', '#1a1628') + dot(14, 21, 1, '#ffd972') + dot(18, 21, 1, '#ffd972')),
  scroll: g(p('M8 5h17c-2 1-2 3-2 5v14c0 3-1 4-3 4H7c2-1 2-3 2-4V9c0-2 0-3-1-4z', CREAM) + p('M12 11h8M12 15h8M12 19h5', 'none', 'stroke="#8c7a66"')),
  gate: g(p('M5 29V14C5 7 10 3 16 3s11 4 11 11v15h-5V15c0-4-3-6-6-6s-6 2-6 6v14z', '#a9a3bd') + plain('M10 29V15c0-4 3-6 6-6s6 2 6 6v14z', '#ff4d6d') + plain('M13 29V17c0-2 1.500-3.500 3-3.500s3 1.500 3 3.500v12z', '#ffd6de') + p('M10 29V15c0-4 3-6 6-6s6 2 6 6v14')),

  // ---- skills ----
  survival: g(p('M16 3c1 5 8 8 8 16 0 5-4 9-8 9s-8-4-8-9c0-4 2-6 3-9 1 2 2 3 3 3 1-4 0-7 2-10z', '#ee8a3a') + p('M16 16c1 3 4 4 4 7 0 3-2 5-4 5s-4-2-4-5c0-3 3-4 4-7z', '#ffd972')),
  stealth: g(p('M16 3C9 5 6 12 6 20c0 4 1 7 2 9h16c1-2 2-5 2-9 0-8-3-15-10-17z', '#4b4570') + p('M16 10c-4 1-6 4-6 8 0 3 3 6 6 7 3-1 6-4 6-7 0-4-2-7-6-8z', '#17142a') + dot(13.5, 17.5, 1.3, '#ffd972') + dot(18.5, 17.5, 1.3, '#ffd972')),
  swordfighting: g(`<g transform="rotate(45 16 16)">${p('M14.500 3L16 1l1.500 2v19h-3z', STEEL)}${p('M11 22h10v2H11z', GOLD)}${p('M15 24h2v5h-2z', WOOD)}</g><g transform="rotate(-45 16 16)">${p('M14.500 3L16 1l1.500 2v19h-3z', '#e6eaf1')}${p('M11 22h10v2H11z', GOLD)}${p('M15 24h2v5h-2z', WOOD)}</g>`),
  streetwise: g(p('M4 6h17c2 0 3 1 3 3v8c0 2-1 3-3 3h-9l-5 5v-5H4c-1 0-2-1-2-3V9c0-2 1-3 2-3z', CREAM) + disc(23, 22, 7, COPPER) + p('M23 18.500l2 3.500-2 3.500-2-3.500z', '#f3b27a') + p('M7 11h12M7 15h7', 'none', 'stroke="#8c7a66"')),

  // ---- kit ----
  draught: g(p('M13 3h6v7l6 11c2 4-1 8-5 8h-8c-4 0-7-4-5-8l6-11z', '#dfe7ee') + plain('M10 19h12l2 4c1 3-1 5-4 5h-8c-3 0-5-2-4-5z', RUBY) + p('M13 3h6v7l6 11c2 4-1 8-5 8h-8c-4 0-7-4-5-8l6-11z') + p('M12 3h8v3h-8z', WOOD) + dot(14, 23, 1, '#ff9db0') + dot(18, 25, 1.2, '#ff9db0')),
  herring: g(p('M3 16c5-7 13-8 19-2l6-5c-1 5-1 9 0 14l-6-5c-6 6-14 5-19-2z', RUBY) + p('M10 11c2 3 2 7 0 10M15 13l2 1M15 17l2 1', 'none', 'stroke="#ffb3c0"') + dot(7.5, 15, 1.2, CREAM)),
  snake_oil: g(p('M12 3h8v6c3 1 4 3 4 6v11c0 2-1 3-3 3H11c-2 0-3-1-3-3V15c0-3 1-5 4-6z', '#7fae7a') + p('M12 3h8v3h-8z', WOOD) + p('M13 25c5 1 8-2 5-4s-6-2-4-5 5-1 5 0', 'none', 'stroke="#f3ead6" stroke-width="2"') + dot(19, 15.5, 0.8, RUBY)),

  // ---- blades ----
  knife: g(`<g transform="rotate(45 16 16)">${p('M14 8c0-3 1-5 3-6 1 3 1 9 1 17h-4z', STEEL)}${p('M13.500 19h5v9c0 2-5 2-5 0z', WOOD)}${dot(16, 22, 0.7, CREAM)}${dot(16, 26, 0.7, CREAM)}</g>`),
  shortsword: g(sword(p('M14 9l2-3 2 3v14h-4z', STEEL), 'M11 22h10v2H11z')),
  sabre: g(sword(p('M14 23C13 15 14 8 19 2c0 7 0 14-1 21z', STEEL), 'M11 22h9c2 0 3 1 3 3', p('M22 23c1 3-1 6-5 6'))),
  longsword: g(sword(p('M13.800 3L16 0l2.200 3v20h-4.400z', '#e6eaf1'), 'M9 21.500l7 1 7-1v2.500H9z', p('M16 3v16', 'none', `stroke="${DARK_STEEL}"`))),
  damask: g(sword(p('M13.500 3L16-.500 18.500 3v20h-5z', '#aab4cc'), 'M9 21l7 2 7-2v3H9z', p('M14 5c4 1 0 3 4 4M14 10c4 1 0 3 4 4M14 15c4 1 0 3 4 4', 'none', 'stroke="#5d6a8c" stroke-width="1"'))),
  stone: g(p('M4 30c0-6 3-9 7-10h10c4 1 7 4 7 10z', '#8a8799') + p('M14.500 21V8h3v13z', '#e6eaf1') + p('M10 6h12v2.500H10z', GOLD) + p('M15 2h2v4h-2z', WOOD) + p('M9 25l3 1M20 24l3 2', 'none', 'stroke="#5f5c70"')),

  // ---- armour ----
  coat: g(p('M11 3h10l6 5-2 7-2-1v15H9V14l-2 1-2-7z', '#6f6a4c') + p('M16 5v24M13 3l3 4 3-4M12 17h2M18 17h2')),
  jerkin: g(p('M11 4c3 3 7 3 10 0l5 3-2 7v14c-5 2-11 2-16 0V14L6 7z', LEATHER) + p('M16 8v20M14 12l4 2M18 12l-4 2M14 17l4 2M18 17l-4 2', 'none', 'stroke="#e3c08f"')),
  mail: g(p('M11 4c3 3 7 3 10 0l6 4-3 7-1-1v14H9V14l-1 1-3-7z', '#a7afbf') + [12, 16, 20, 24].map(y => p(`M10 ${y}c1.500 2 2.500 2 4 0 1.500 2 2.500 2 4 0 1.500 2 2.500 2 4 0`, 'none', 'stroke="#69718a" stroke-width="1"')).join('')),
  brigandine: g(p('M11 4c3 3 7 3 10 0l5 3-2 7v14c-5 2-11 2-16 0V14L6 7z', '#7a2b3f') + [11, 16, 21, 26].map(y => [11, 14.300, 17.700, 21].map(x => dot(x, y, 0.9, GOLD)).join('')).join('')),
  plate: g(p('M10 4c4 2 8 2 12 0l6 4-3 7-2-1c1 5 0 9-3 14h-8c-3-5-4-9-3-14l-2 1-3-7z', '#d8dde6') + p('M16 6v15M10 15c4 3 8 3 12 0M11 21c3 2 7 2 10 0', 'none', `stroke="${DARK_STEEL}"`)),

  // ---- what carries it ----
  frame: g(p('M8 3v27M24 3v27M8 9h16M8 23h16', 'none', `stroke="${WOOD}" stroke-width="2.500"`) + p('M10 6h12v18H10z', LEATHER) + p('M10 12h12M10 18h12', 'none', 'stroke="#5d3c22"')),
  mule: g(p('M8 13c-3 1-4 6-4 10M9 12h11l3-5 1-5 2 4 2-3v5c1 2 3 5 2 6-2 1-4-1-5 0l-2 6v10h-3v-8h-7l-1 8H9v-8c-2-3-2-7 0-10z', '#8e7f78') + p('M10 10h8v7h-8z', LEATHER) + dot(26, 9, 0.8)),
  cart: g(p('M3 10h22l-2 10H6z', WOOD) + p('M25 13l6 3M8 10l1 10M14 10v10M20 10l-1 10', 'none') + disc(12, 23, 6, '#c08a54') + disc(12, 23, 1.5, CREAM) + p('M12 17v12M6 23h12', 'none')),
  wagon: g(p('M3 17C3 8 7 4 15 4s12 4 12 13z', CREAM) + p('M9 5c-2 3-3 7-3 12M15 4v13M21 5c2 3 3 7 3 12', 'none', 'stroke="#b9a98a"') + p('M2 17h27v5H2z', WOOD) + disc(8, 25, 4.500, '#c08a54') + disc(23, 25, 4.500, '#c08a54') + dot(8, 25, 1) + dot(23, 25, 1)),

  // ---- wonders ----
  bad_penny: g(disc(16, 16, 12.500, '#a5673f') + p('M10 12l3 2M22 12l-3 2M11 22c3-3 7-3 10 0', 'none') + dot(12, 15.500, 1.3) + dot(20, 15.500, 1.3) + p('M6 10l3 3M24 24l2 1', 'none', 'stroke="#5d3c22"')),
  white_elephant: g(p('M8 27v-6c-3-2-4-6-3-10 2-5 8-7 13-6 5 0 8 3 9 7 1 4-1 6 0 10 .5 2 2 2 2 4-3 1-5-1-5-5l-1-4-2 4v6h-4v-5h-5v5z', '#f4f1ec') + p('M15 8c4-1 6 2 5 6-1 3-5 3-6 0-.8-2-.6-4 1-6z', '#ddd6cd') + dot(23, 12, 0.9) + p('M23 18c2 0 3-1 3-2', 'none')),
  gift_horse: g(p('M8 29c-1-9 1-17 8-22l1-4 3 3c4 2 7 7 8 11-1 3-4 3-6 2l-4-2c-2 4 0 8 1 12z', '#3a3448') + p('M16 7c-3 5-4 12-3 22', 'none', 'stroke="#6d6484"') + dot(21, 11, 1, CREAM) + p('M5 19l5 2-5 3zM15 19l-5 2 5 3z', RUBY) + disc(10, 21, 1.500, LIGHT_RUBY)),
  cat: g(p('M11 29c-4-1-4-8-1-11 1-2 1-3 1-5V4l4 3h4l4-3v8c0 3-2 5-2 7 2 3 2 7 1 10z', '#4b4358') + p('M22 28c4 0 6-3 5-7', 'none', 'stroke="#4b4358" stroke-width="3"') + dot(15, 11, 1.200, '#c6e36b') + dot(20, 11, 1.200, '#c6e36b') + p('M16.500 14h2l-1 1z', LIGHT_RUBY)),
  golden_goose: g(p('M9 11c0-5 2-8 5-8 3 0 4 3 3 6-1 4-1 5 2 6 5 0 8-1 10-4 1 8-3 14-10 14-7 0-10-5-10-14z', GOLD) + p('M9 7l-5 2 5 2z', '#e27d35') + dot(12.500, 6.500, 1) + p('M16 25v4M21 25v4M14 29h4M19 29h4', 'none', 'stroke="#e27d35"') + p('M16 18c3 2 7 2 9-1', 'none', 'stroke="#a5792a"')),
  little_bird: g(p('M7 13c0-5 3-8 7-8 4 0 6 2 7 6l7 9-6-1c-1 4-4 6-8 5-5-1-7-6-7-11z', '#5fa3c7') + p('M7 11l-5 2 5 2z', GOLD) + p('M9 18c2 3 5 4 8 3', '#f2d9b0') + dot(11.500, 10.500, 1.100) + p('M13 24v5M16 24v5', 'none', `stroke="${WOOD}"`)),
  grain_of_salt: g(p('M16 5l9 5v11l-9 6-9-6V10z', '#ffffff') + p('M7 10l9 5 9-5M16 15v12', 'none', 'stroke="#9fb0cc"') + p('M27 4v4M25 6h4M4 24v3M2.500 25.500h3', 'none', 'stroke="#ffd972"')),
  skeleton_key: g(p('M14 13l13 13M21.500 21.500l3.500-3.500M25 25l3.500-3.500', 'none', 'stroke-width="6"') + disc(10, 10, 6.5, BONE) + p('M5 6C4 3 1.500 4.500 3.500 8M15 6c1-3 3.500-1.500 1.500 2', BONE) + p('M14 13l13 13M21.500 21.500l3.500-3.500M25 25l3.500-3.500', 'none', `stroke="${BONE}" stroke-width="3.200"`) + dot(7.800, 9.500, 1.500) + dot(12.200, 9.500, 1.500) + p('M9 13.500v1M11 13.500v1', 'none')),
  silver_tongue: g(p('M3 12c4-5 8-6 13-3 5-3 9-2 13 3-3 6-7 9-13 9S6 18 3 12z', '#a5324c') + p('M6 12.500c6 2 14 2 20 0-2 4-5 5.500-10 5.500S8 16.500 6 12.500z', '#4a1224') + p('M12 15c0 7 1 13 4 13s4-6 4-13c-3-1.500-5-1.500-8 0z', '#dfe4ec') + p('M16 17v7', 'none', `stroke="${DARK_STEEL}"`)),
  thick_skin: g(p('M16 3l11 4c0 11-3 18-11 22C8 25 5 18 5 7z', '#b07a48') + p('M10 10l12 12M22 10L10 22', 'none', 'stroke="#e3c08f"') + p('M9 13l3-2M12 16l3-2M16 20l3-2M19 23l2-1M23 13l-3-2M20 16l-3-2', 'none', 'stroke="#e3c08f"')),
  sheeps_clothing: g(p('M7 14c-3-2-2-6 1-6 0-3 4-5 6-3 2-3 6-2 7 0 3-1 6 2 4 5 3 2 2 6-1 6 0 3-3 4-5 3-2 2-5 2-7 0-3 1-6-1-5-5z', '#f4f1ec') + p('M10 15c0-2 2-4 6-4s6 2 6 4c0 5-2 13-6 13s-6-8-6-13z', '#5f5768') + p('M12.500 17l2.500 1M19.500 17L17 18', 'none', 'stroke="#ffd972" stroke-width="2"') + p('M13 24l1 2 1-2 1 2 1-2 1 2 1-2', CREAM)),
  two_rabbits: g(p('M12 13C8 6 8 2 10 2s4 5 5 10c0-6 1-10 4-10 2 0 1 6-1 11 4 1 6 4 6 8 0 5-4 8-9 8s-9-3-9-8c0-4 2-7 6-8z', '#c9b39a') + dot(12, 19, 1.200) + dot(18.500, 19, 1.200) + p('M14.500 22h1.800l-.9 1.200zM15.400 23.200v2', LIGHT_RUBY) + p('M10.500 5c0 3 1 5 2 7', 'none', 'stroke="#e9c9bd"')),
  bakers_dozen: g(p('M4 18c0-7 5-12 12-12s12 5 12 12c0 5-4 8-12 8S4 23 4 18z', '#d99a4e') + p('M10 10l3 4M16 8.500l2 5M22 11l1 4', 'none', 'stroke="#fbe3b5" stroke-width="2.200"') + p('M6 21c5 3 15 3 20 0', 'none', 'stroke="#9a6a2f"')),
  boots: g(p('M7 4h7v13c3 1 6 3 7 6v3H7c-1-7 0-15 0-22z', '#8c3b2f') + p('M7 26h14v2.500H7zM7 8h7', '#4a241b') + p('M20 5l8-2-3 5 4 1-9 4z', GOLD)),
  albatross: g(p('M16 19C12 12 7 8 1 8c5 2 8 6 10 11-1 0-2 1-3 2 3 1 6 1 8 4 2-3 5-3 8-4-1-1-2-2-3-2 2-5 5-9 10-11-6 0-11 4-15 11z', '#f7f4ee') + p('M1 8c4 0 7 1 9 4M31 8c-4 0-7 1-9 4', 'none', 'stroke="#4b4358" stroke-width="2.400"') + p('M16 14l-1.200 4h2.400z', GOLD)),
  albatross_cursed: g(p('M5 3c2 7 6 10 11 10s9-3 11-10', 'none', `stroke="${WOOD}" stroke-width="2"`) + p('M16 13c-3 3-9 5-12 11 4-1 6-1 8-2 0 3 2 5 4 7 2-2 4-4 4-7 2 1 4 1 8 2-3-6-9-8-12-11z', '#ddd8d2') + p('M14 17l1.500 1.500M15.500 17L14 18.500M17 17l1.500 1.500M18.500 17L17 18.500', 'none'))
};
DRAWINGS.stone_sword = DRAWINGS.stone;

export const ICONS = Object.keys(DRAWINGS);

/** @returns {string} markup, for tucking into other markup */
export const drawing = name => `<svg class="icon icon-${name}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${DRAWINGS[name] || ''}</svg>`;

/** @returns {SVGElement} */
export function icon(name) {
  const holder = document.createElement('template');
  holder.innerHTML = drawing(name);
  return holder.content.firstChild;
}
