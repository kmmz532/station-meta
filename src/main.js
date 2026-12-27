// 米田（めた）駅の脱出ゲーム。プラグインとして組み立て、進行と演出をまとめる。
// 謎の状態は context.entities に置き、参加者全員で同じ状態になる。
// 知らせは context.ui.showToast。画面の表示は駅の中の画面（createScreen）に描く。
function stationPlugin() {
  return {
    id: 'station',
    setup(context) {
      const S = window.Station;
      const P = S.createPuzzles(Metaroom);
      const sound = S.sound;
      const startedAt = Date.now();
      let ready = false;
      let trainRunning = false;
      let trippedOnce = false;
      let escapedShown = false;
      let phoneCalls = 0;
      let hintsUsed = 0;
      setTimeout(() => { ready = true; }, 3000); // 参加時に届く既存の状態では演出しない
      const world = {};
      const st = (id) => context.entities.get(id)?.state;
      const toast = (text) => context.ui.showToast(text);
      const toastLines = (lines, gap = 3800) => lines.forEach((t, i) => setTimeout(() => toast(t), i * gap));

      // 操作を送り、結果を知らせる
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

      // ---- 画面の描画（駅の中の表示面） ----
      // 暗証番号の機械：数字のボタン・消す・決定
      function drawKeypad(screen, state) {
        const shown = state.solved ? '解錠' : (state.input + '___').slice(0, 3);
        const press = (n) => {
          if (n === '消') return act('keypad', 'clear', undefined, null, 'clack');
          if (n === '決') return act('keypad', 'submit', undefined, '解錠した。改札への扉が動く音がする。', 'open');
          return act('keypad', 'press', n, null, 'clack');
        };
        const row = (keys) => ({ type: 'row', children: keys.map((k) => ({ type: 'button', label: String(k), onClick: () => press(k), style: { fill: '#d8d8d0', color: '#222', stroke: '#777', radius: 6 } })) });
        screen.setContent({
          elements: [
            { type: 'text', text: shown, size: 'title', align: 'center', style: { color: state.solved ? '#9dffb0' : '#7dff9b' } },
            row([1, 2, 3]), row([4, 5, 6]), row([7, 8, 9]), row(['消', 0, '決']),
          ],
        });
      }

      // 時計の合わせ画面：ボタンで仮の時刻を動かし、合わせると確定する
      let pending = null;
      function drawClock(screen, state) {
        if (!pending) pending = { hour: state.hour, minute: state.minute };
        const hh = String(pending.hour).padStart(2, '0');
        const mm = String(pending.minute).padStart(2, '0');
        const solved = state.solved;
        const adj = (kind, d) => {
          if (solved) return;
          if (kind === 'h') pending.hour = (pending.hour + d + 24) % 24;
          else pending.minute = (pending.minute + d + 60) % 60;
          drawClock(screen, state);
        };
        const commit = async () => {
          const r = await act('clock', 'set', { hour: pending.hour, minute: pending.minute }, null, null);
          if (r && r.ok && st('clock').solved) {
            sound.play('ok');
            toast('時計が動き出した。事務室の扉の鍵が外れる音がした。');
          }
        };
        screen.setContent({
          elements: [
            { type: 'text', text: solved ? '時刻が合っています' : `${hh}:${mm}`, size: 'title', align: 'center' },
            { type: 'row', children: [
              { type: 'button', label: '時 −', onClick: () => adj('h', -1), style: { fill: '#d8d8d0', color: '#222', stroke: '#777', radius: 6 } },
              { type: 'button', label: '時 ＋', onClick: () => adj('h', 1), style: { fill: '#d8d8d0', color: '#222', stroke: '#777', radius: 6 } },
              { type: 'button', label: '分 −', onClick: () => adj('m', -1), style: { fill: '#d8d8d0', color: '#222', stroke: '#777', radius: 6 } },
              { type: 'button', label: '分 ＋', onClick: () => adj('m', 1), style: { fill: '#d8d8d0', color: '#222', stroke: '#777', radius: 6 } },
            ] },
            { type: 'button', label: '合わせる', onClick: commit, style: { fill: '#d8d8d0', color: '#222', stroke: '#777', radius: 6 } },
          ],
        });
      }

      function drawEnd(screen, info) {
        const elements = info
          ? [
            { type: 'text', text: '地上に出た', size: 'title', align: 'center' },
            { type: 'text', text: `所要時間 約${Math.max(1, Math.round(info.seconds / 60))}分 ／ 電話 ${info.calls} 回`, align: 'center' },
          ]
          : [{ type: 'text', text: '出口', size: 'title', align: 'center' }];
        screen.setContent({ elements });
      }

      // 駅員室の電話：受話器を取ると、今の段階の案内が流れる
      const HINTS = [
        ['駅員の声：「時刻表と路線図を見てください。」', '駅員の声：「路線図の米田の駅番号と、時刻表の最終の分。」', '駅員の声：「暗証は、その二つを並べた3けたです。」'],
        ['駅員の声：「改札の時計は止まったままです。」', '駅員の声：「時計には、最終電車の発車時刻を合わせてください。」', '駅員の声：「23時52分です。」'],
        ['駅員の声：「事務室の棚は、鍵がかかっています。」', '駅員の声：「鍵は、ホームの忘れ物箱の上にありました。」', '駅員の声：「棚には、日誌が入っています。」'],
        ['駅員の声：「分電盤の札は、三つあります。」', '駅員の声：「日誌の決まりを読んでください。近い駅から、距離は路線図で数えます。」', '駅員の声：「順番は、青柳台、桜ヶ丘、月見野です。」'],
        ['駅員の声：「非常シャッターは、電源が入ると上がります。」', '駅員の声：「シャッターを上げて、出口へ向かってください。」', '駅員の声：「出口の先が地上です。」'],
      ];
      function stage() {
        if (!st('keypad')?.solved) return 0;
        if (!st('clock')?.solved) return 1;
        if (!st('cabinet')?.open) return 2;
        if (!st('breakers')?.solved) return 3;
        return 4;
      }
      function callPhone() {
        phoneCalls += 1;
        const s = stage();
        const list = HINTS[s];
        const level = Math.min(Math.floor((phoneCalls - 1) / 1), list.length - 1);
        hintsUsed += 1;
        toastLines([list[level]]);
      }

      // ---- 操作 ----
      function useDoor(id, lockedText) {
        const s = st(id);
        if (!s) return;
        if (!s.open) {
          const [dep, prop] = (s.need || '').split('.');
          const d = dep ? st(dep) : null;
          if (!(d && d[prop])) return toast(lockedText);
        }
        act(id, 'toggle', undefined, null, 'open');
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

      // ---- 演出（列車） ----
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

      // ---- 状態が変わったとき（全員の画面で動く） ----
      function onKeypad(obj) {
        if (!obj.state.solved) return;
        if (ready && !trippedOnce) { trippedOnce = true; trainPass(); }
      }
      function onBreakers(obj) {
        if (!obj.state.solved || !ready) return;
        sound.play('ok');
        toast('分電盤の電源が入った。非常シャッターが動く音がする。');
      }
      function onExit(obj) {
        if (!obj.state.escaped || escapedShown) return;
        escapedShown = true;
        sound.play('fanfare');
        drawEnd(world.endScreen, { seconds: Math.round((Date.now() - startedAt) / 1000), calls: phoneCalls });
        toast('出口を出た。外の空気は冷たい。');
      }

      // ---- 世界を作る ----
      const api = {
        P, act, toast, useDoor, flip, callPhone, onKeypad, onBreakers, onExit,
        drawKeypad, drawClock, drawEnd,
      };
      Object.assign(world, S.buildWorld(context, api));
      api.drawEnd = drawEnd;
      window.stationGame = { api, world, act, st, stage, context, hintsUsed: () => hintsUsed, calls: () => phoneCalls };

      // 毎フレーム：蛍光灯のちらつき、出口の光、日誌の表示、出口の判定
      const loop = (now) => {
        const shutterOpen = !!st('shutter')?.open;
        if (world.props && world.props.flicker) {
          const dim = Math.sin(now / 37) > 0.97 || Math.sin(now / 211) > 0.995;
          world.props.flicker.material.color.setHex(dim ? 0x3a4050 : 0xe9f1ff);
        }
        if (world.exitLight) world.exitLight.intensity = shutterOpen ? 2.4 : 0;
        if (world.diaryMesh) world.diaryMesh.visible = !!st('cabinet')?.open;
        const pos = window.stationPlayer && window.stationPlayer.group && window.stationPlayer.group.position;
        if (pos && shutterOpen && !st('exit')?.escaped && pos.z < -15.5 && Math.abs(pos.x) < 1.8) {
          act('exit', 'escape');
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);

      // 最初の操作で音を始める。始めの案内
      const startAudio = () => {
        sound.startAmbience();
        window.removeEventListener('keydown', startAudio);
        window.removeEventListener('pointerdown', startAudio);
      };
      window.addEventListener('keydown', startAudio);
      window.addEventListener('pointerdown', startAudio);
      toastLines(['終電は、もう出てしまった。', 'W A S D で歩く。E で調べる。ドラッグで見回す。'], 4000);
    },
  };
}
