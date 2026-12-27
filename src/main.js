// 米田駅（めた駅）の脱出ゲーム。プラグインとして組み立て、操作と進行をまとめる。
// 謎の状態は context.entities に置き、参加者全員で同じ状態になる。
function stationPlugin() {
  return {
    id: 'station',
    setup(context) {
      const S = window.Station;
      const P = S.createPuzzles(Metaroom);
      const UI = S.createUI();
      UI.bindModal(context.ui.modal);
      const sound = S.sound;
      const startedAt = Date.now();
      let trainRunning = false;
      let ready = false;
      let escapedShown = false;
      let trippedOnce = false;
      let hintStep = 0;
      let hintsUsed = 0;
      setTimeout(() => { ready = true; }, 3000); // 参加時に届く既存の状態では演出しない

      const st = (id) => context.entities.get(id)?.state;
      const toast = (text) => UI.toast(text);
      const toastImage = (title, canvas) => {
        const img = document.createElement('img');
        img.src = canvas.toDataURL('image/png');
        img.alt = title;
        const card = UI.el('div', { class: 'modal', role: 'dialog' }, [
          UI.el('div', { class: 'modal-card' }, [
            UI.el('h2', { text: title }), img,
            UI.el('div', { class: 'modal-actions' }, [UI.el('button', { type: 'button', text: '閉じる', on: { click: UI.closeModal } })]),
          ]),
        ]);
        UI.openModal('image', card);
      };
      // 操作を送り、結果の理由を通知する
      async function act(id, op, value, okMsg, okSound) {
        const r = await context.entities.perform(id, op, value);
        if (!r || !r.ok) {
          if (r && r.reason) toast(r.reason);
          return r;
        }
        if (okSound) sound.play(okSound);
        if (okMsg) toast(okMsg);
        return r;
      }

      // ---- 演出（列車） ----
      const world = {};
      function trainPass() {
        if (trainRunning || !world.train) return;
        trainRunning = true;
        sound.play('horn');
        sound.play('rumble');
        world.train.visible = true;
        const t0 = performance.now();
        const dur = 7000;
        const step = (now) => {
          const t = (now - t0) / dur;
          world.train.position.z = 40 - t * 80;
          const flick = Math.sin(now / 45) > 0.3 ? 0.8 : 0.1;
          world.flash.intensity = t < 1 ? 0.6 * flick : 0;
          if (t < 1) requestAnimationFrame(step);
          else {
            world.train.visible = false;
            world.flash.intensity = 0;
            trainRunning = false;
          }
        };
        requestAnimationFrame(step);
        toast('列車が通過した。ホームの照明が揺れる。');
      }

      // ---- 操作 ----
      function openKeypad() {
        const state = st('keypad') || { input: '', solved: false };
        if (state.solved) return toast('解錠済みです。');
        const box = UI.keypad(
          (n) => { act('keypad', 'press', n, null, 'clack').then(() => openKeypad()); },
          () => act('keypad', 'clear', undefined, null, 'clack').then(() => openKeypad()),
          async () => {
            const r = await act('keypad', 'submit', undefined, '解錠した。改札の扉が開く。', 'open');
            if (r && r.ok) UI.closeModal();
            else openKeypad();
          },
          state,
        ).box;
        UI.openModal('keypad', box);
      }

      function openClock() {
        const state = st('clock') || { hour: 0, minute: 0, solved: false };
        if (state.solved) return toast('時計は合っています。');
        const box = UI.clockSetter({ hour: state.hour, minute: state.minute }, async (v) => {
          const r = await act('clock', 'set', v, null, null);
          if (r && r.ok) {
            UI.closeModal();
            if (st('clock').solved) {
              sound.play('ok');
              toast('時計が動き出した。事務室の扉の鍵が外れる音がした。');
            }
          }
        });
        UI.openModal('clock', box);
      }

      function useDoor(id, lockedText) {
        const s = st(id);
        if (!s) return;
        if (!s.open && !isUnlocked(s.need)) return toast(lockedText);
        act(id, 'toggle', undefined, null, 'open');
      }
      function isUnlocked(need) {
        const [id, prop] = (need || '').split('.');
        const s = id ? st(id) : null;
        return !!(s && s[prop]);
      }

      function openCabinet() {
        const s = st('cabinet');
        if (s && s.open) {
          const lines = [
            '・非常シャッターの電源は、路線図で米田に近い駅から順に入れる。',
            '・同じ距離の駅は、駅番号の小さい方から入れる。',
            '・入れ間違えると、全部落ちる。落ちたら最初からやり直す。',
          ];
          const body = lines.map((t) => UI.el('p', { class: 'reading', text: t }));
          const node = UI.el('div', { class: 'modal', role: 'dialog' }, [
            UI.el('div', { class: 'modal-card' }, [
              UI.el('h2', { text: '日誌（事務室）' }),
              ...body,
              UI.el('div', { class: 'modal-actions' }, [UI.el('button', { type: 'button', text: '閉じる', on: { click: UI.closeModal } })]),
            ]),
          ]);
          UI.openModal('diary', node);
          return;
        }
        act('cabinet', 'open', undefined, '棚が開いた。中に日誌がある。', 'open');
      }

      async function flip(i) {
        const before = st('breakers');
        if (before && before.solved) return toast('電源は入っています。');
        const cabinet = st('cabinet');
        if (!cabinet || !cabinet.open) return toast('どの順番か分かりません。');
        const expected = P.BREAKER_ORDER[before ? before.step : 0];
        const r = await act('breakers', 'flip', i, null, 'clack');
        if (r && r.ok && i !== expected) {
          sound.play('trip');
          toast('順番が違う。全部落ちた。');
        }
        return r;
      }

      // ---- 状態が変わったとき（全員の画面で動く） ----
      function onKeypad(obj) {
        if (!obj.state.solved) return;
        if (ready && !trippedOnce) { trippedOnce = true; trainPass(); }
      }
      function onBreakers(obj) {
        if (!obj.state.solved) return;
        if (ready) { sound.play('ok'); toast('分電盤の電源が入った。非常シャッターが動く音がする。'); }
      }
      function onExit(obj) {
        if (!obj.state.escaped || escapedShown) return;
        escapedShown = true;
        sound.play('fanfare');
        UI.ending(Math.round((Date.now() - startedAt) / 1000), hintsUsed);
      }

      // ---- ヒント（状態から、いまの段階を決める） ----
      const HINTS = [
        ['時刻表と路線図を見て、数字を2つ探す。', '路線図の「米田」の駅番号と、時刻表の「最終」の分。', '暗証は「3」と「52」を並べた3けた。'],
        ['改札の時計は止まっている。何時に合わせるかを考える。', '時計には、最終電車の発車時刻を合わせる。', '23時52分に合わせる。'],
        ['事務室の棚は、鍵がかかっている。', '鍵はホームの忘れ物箱の中にある。', '鍵で棚を開けると、日誌がある。'],
        ['分電盤の札は、月見野・青柳台・桜ヶ丘の3つ。', '日誌の決まりを読む。近い駅から。距離は路線図で数える。', '青柳台 → 桜ヶ丘 → 月見野の順に入れる。'],
        ['非常シャッターは、電源が入ると上がる。', 'シャッターを操作する。', '上がったら、通路の奥へ歩いて出口を出る。'],
      ];
      function stage() {
        if (!st('keypad')?.solved) return 0;
        if (!st('clock')?.solved) return 1;
        if (!st('cabinet')?.open) return 2;
        if (!st('breakers')?.solved) return 3;
        return 4;
      }
      function showHint() {
        const s = stage();
        const list = HINTS[s];
        const text = list[Math.min(hintStep, list.length - 1)];
        if (hintStep < list.length) hintsUsed += 1;
        hintStep += 1;
        UI.hintPanel(text);
      }
      UI.hintButton(() => showHint());

      // ---- 世界を作る ----
      const api = {
        P, toast, toastImage, act, openClock, openKeypad, useDoor, openCabinet, flip,
        onKeypad, onBreakers, onExit,
      };
      Object.assign(world, S.buildWorld(context, api));
      window.stationGame = { api, world, act, st, stage, hintsUsed: () => hintsUsed, context };

      // 出口の判定（シャッターが上がった後、通路の奥へ出ると脱出）
      const loop = () => {
        const pos = window.stationPlayer && window.stationPlayer.group && window.stationPlayer.group.position;
        if (pos && st('shutter')?.open && !st('exit')?.escaped && pos.z < -15.5 && Math.abs(pos.x) < 1.8) {
          act('exit', 'escape', undefined, null, null);
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);

      // 題名（タイトル）。はじめるまでは移動できない
      UI.title(() => {
        sound.startAmbience();
        toast('終電は、もう出てしまった。');
      });
    },
  };
}
