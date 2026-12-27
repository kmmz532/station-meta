// 画面の上に重ねる部分（題名・メッセージ・暗証の入力・時計の設定・掲示の全文・ヒント・終わり）。
// 開いている間は、ui.modal で移動を止める。
window.Station = window.Station || {};
window.Station.createUI = function () {
  const root = document.getElementById('game-ui');
  const el = (tag, attrs = {}, children = []) => {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'text') node.textContent = v;
      else if (k === 'on') Object.entries(v).forEach(([ev, fn]) => node.addEventListener(ev, fn));
      else node.setAttribute(k, v);
    });
    children.forEach((c) => node.appendChild(c));
    return node;
  };

  const log = el('div', { id: 'log', 'aria-live': 'polite' });
  root.appendChild(log);
  let modalApi = null; // createMetaroom の ui.modal（開閉で移動を止める）
  let currentModal = null;

  function toast(text) {
    const line = el('div', { class: 'log-line', text });
    log.appendChild(line);
    while (log.children.length > 4) log.removeChild(log.firstChild);
    setTimeout(() => line.classList.add('fade'), 4200);
    setTimeout(() => line.remove(), 5200);
  }

  function openModal(id, node) {
    closeModal();
    currentModal = id;
    root.appendChild(node);
    if (modalApi) modalApi.open(id);
  }
  function closeModal() {
    if (currentModal && modalApi) modalApi.close(currentModal);
    currentModal = null;
    document.querySelectorAll('.modal').forEach((m) => m.remove());
  }

  function bindModal(api) { modalApi = api; }

  function panelBox(title, body, actions) {
    const box = el('div', { class: 'modal', role: 'dialog' }, [
      el('div', { class: 'modal-card' }, [
        el('h2', { text: title }),
        ...body,
        el('div', { class: 'modal-actions' }, actions),
      ]),
    ]);
    return box;
  }

  function keypad(onPress, onClear, onSubmit, state) {
    const grid = el('div', { class: 'keypad-grid' });
    const shown = el('div', { class: 'keypad-value', text: state.input ? state.input.padEnd(3, '_') : '___' });
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((n) => {
      grid.appendChild(el('button', { type: 'button', text: String(n), on: { click: () => onPress(n) } }));
    });
    grid.appendChild(el('button', { type: 'button', text: '消去', on: { click: onClear } }));
    grid.appendChild(el('button', { type: 'button', text: '決定', on: { click: onSubmit } }));
    const box = panelBox('改札の扉の暗証番号', [
      el('p', { class: 'hint-text', text: '3けたの番号を入力します。' }),
      shown,
      grid,
    ], [el('button', { type: 'button', text: '閉じる', on: { click: closeModal } })]);
    return { box, shown };
  }

  function clockSetter(initial, onSet) {
    let hour = initial.hour;
    let minute = initial.minute;
    const hourText = el('span', { class: 'stepper-value', text: String(hour).padStart(2, '0') });
    const minText = el('span', { class: 'stepper-value', text: String(minute).padStart(2, '0') });
    const step = (name, delta, max, label) => el('div', { class: 'stepper' }, [
      el('span', { text: label }),
      el('button', { type: 'button', text: '−', on: { click: () => {
        if (name === 'h') { hour = (hour + delta + 24) % 24; hourText.textContent = String(hour).padStart(2, '0'); }
        else { minute = (minute + delta + 60) % 60; minText.textContent = String(minute).padStart(2, '0'); }
      } } }),
      name === 'h' ? hourText : minText,
      el('button', { type: 'button', text: '＋', on: { click: () => {
        if (name === 'h') { hour = (hour + 1) % 24; hourText.textContent = String(hour).padStart(2, '0'); }
        else { minute = (minute + 1) % 60; minText.textContent = String(minute).padStart(2, '0'); }
      } } }),
    ]);
    const box = panelBox('改札の時計', [
      el('p', { class: 'hint-text', text: '時計の時刻を合わせます。' }),
      step('h', 1, 24, '時'),
      step('m', 1, 60, '分'),
    ], [
      el('button', { type: 'button', text: '合わせる', on: { click: () => onSet({ hour, minute }) } }),
      el('button', { type: 'button', text: '閉じる', on: { click: closeModal } }),
    ]);
    return box;
  }

  function reading(title, lines) {
    const body = lines.map((t) => el('p', { class: 'reading', text: t }));
    return panelBox(title, body, [el('button', { type: 'button', text: '閉じる', on: { click: closeModal } })]);
  }

  // 題名・はじめる
  function title(onStart) {
    const node = el('div', { class: 'title-screen', id: 'title-screen' }, [
      el('div', { class: 'title-card' }, [
        el('p', { class: 'title-sub', text: '終電のあと' }),
        el('h1', { text: '米田（めた）駅' }),
        el('p', { class: 'title-text', text: '駅に閉じ込められた。扉・時計・分電盤を順に調べ、地上へ出る。' }),
        el('p', { class: 'title-text small', text: 'W A S D で歩く。ドラッグで見回す。E で調べる・操作する。' }),
        el('button', { type: 'button', class: 'primary', text: 'はじめる', on: { click: () => {
          node.remove();
          onStart();
        } } }),
      ]),
    ]);
    root.appendChild(node);
  }

  // 終わり
  function ending(seconds, hintsUsed) {
    const minutes = Math.max(1, Math.round(seconds / 60));
    const node = el('div', { class: 'title-screen ending', id: 'ending' }, [
      el('div', { class: 'title-card' }, [
        el('p', { class: 'title-sub', text: '脱出' }),
        el('h1', { text: '地上に出た' }),
        el('p', { class: 'title-text', text: `所要時間 約${minutes}分 ／ ヒント ${hintsUsed} 回` }),
        el('p', { class: 'title-text small', text: '外の空気は、もう冷たかった。始発まで、あと少し。' }),
      ]),
    ]);
    root.appendChild(node);
  }

  return {
    el, root, toast, openModal, closeModal, bindModal, keypad, clockSetter, reading, title, ending,
    hintButton(onClick) {
      const b = el('button', { type: 'button', id: 'hint-button', text: 'ヒント', on: { click: onClick } });
      root.appendChild(b);
      return b;
    },
    hintPanel(text, onClose) {
      const node = panelBox('ヒント', [el('p', { class: 'reading', text })],
        [el('button', { type: 'button', text: '閉じる', on: { click: () => { closeModal(); if (onClose) onClose(); } } })]);
      openModal('hint', node);
    },
  };
};
