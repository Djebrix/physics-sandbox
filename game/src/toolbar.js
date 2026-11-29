// toolbar.js — the build toolbar: tools, their glyphs and keys, and the DOM
// buttons the player clicks. The canvas ghost preview mirrors the selection.
export const TOOLS = [
  { id: 'select', name: 'Select', glyph: '👆', key: '1', hint: 'Drag parts to move them' },
  { id: 'plank', name: 'Plank', glyph: '🪵', key: '2', hint: 'Long timber beam — bridges and decks' },
  { id: 'block', name: 'Block', glyph: '🧱', key: '3', hint: 'Heavy steel block — towers and anchors' },
  { id: 'ball', name: 'Ball', glyph: '🔴', key: '4', hint: 'Bouncy ball — test your build' },
  { id: 'wheel', name: 'Wheel', glyph: '🛞', key: '5', hint: 'Motor wheel — drives itself, builds carts' },
  { id: 'rope', name: 'Rope', glyph: '🪢', key: '6', hint: 'Drag between two points to tie them' },
  { id: 'rocket', name: 'Rocket', glyph: '🚀', key: '7', hint: 'Fires with F — strap it to anything' },
  { id: 'weight', name: 'Weight', glyph: '⚫', key: '8', hint: '5-tonne load — the bridge tester' },
  { id: 'anchor', name: 'Anchor', glyph: '⚓', key: '9', hint: 'Fixed point — tie ropes to it' },
  { id: 'delete', name: 'Delete', glyph: '❌', key: '0', hint: 'Click a part to remove it' },
  { id: 'bomb', name: 'Bomb', glyph: '💣', key: '-', hint: 'Drops a heavy ball that smashes builds — stress test' },
];

export function buildToolbar(container, onSelect) {
  container.innerHTML = '';
  const buttons = new Map();
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.dataset.tool = tool.id;
    btn.title = `${tool.name}: ${tool.hint}`;
    btn.innerHTML = `<span class="glyph">${tool.glyph}</span><span>${tool.name}</span><span class="key">${tool.key}</span>`;
    btn.addEventListener('click', () => onSelect(tool.id));
    container.appendChild(btn);
    buttons.set(tool.id, btn);
  }
  return {
    setActive(id) {
      for (const [toolId, btn] of buttons) btn.classList.toggle('active', toolId === id);
    },
  };
}

/** Ghost preview shape for a tool at a canvas point. */
export function ghostFor(toolId, x, y, angle) {
  const colors = { plank: '#b07a35', block: '#8a97a8', ball: '#d84a4a', wheel: '#2e2e38', rocket: '#e8e4da', weight: '#3f4a5a', bomb: '#1c1c22', anchor: '#6b5a3e' };
  const base = { x, y, angle, color: colors[toolId] || '#888' };
  if (toolId === 'plank') return { ...base, kind: 'box', hw: 55, hh: 7 };
  if (toolId === 'block') return { ...base, kind: 'box', hw: 26, hh: 26 };
  if (toolId === 'rocket') return { ...base, kind: 'box', hw: 12, hh: 26 };
  if (toolId === 'anchor') return { ...base, kind: 'box', hw: 10, hh: 10 };
  if (toolId === 'ball') return { ...base, kind: 'circle', radius: 20 };
  if (toolId === 'wheel') return { ...base, kind: 'circle', radius: 24 };
  if (toolId === 'weight') return { ...base, kind: 'circle', radius: 26 };
  if (toolId === 'bomb') return { ...base, kind: 'circle', radius: 22 };
  return null;
}
