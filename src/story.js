// 進行に応じた演出（停電の点滅、電源投入と列車の通過、脱出）と、詰まった人へのヒント。
function stationStory(context, api) {
  const ui = context.ui;
  const CFG = STATION_CONFIG;
  const ent = (id) => context.entities.get(id);
  const startedAt = performance.now();
  let flickerUntil = 0;
  let train = null; // { cars, startAt, duration }
  let ended = false;

  function openText(id, title, lines) {
    const body = document.createElement('div');
    for (const line of lines) {
      const p = document.createElement('p');
      p.textContent = line;
      p.style.margin = '0.4em 0';
      body.appendChild(p);
    }
    const close = Object.assign(document.createElement('button'), { className: 'btn', textContent: '閉じる' });
    close.onclick = () => ui.dialog.closeDialog();
    ui.dialog.closeDialog(); // 開いたままの画面があると新しい画面を出せないため
    ui.dialog.openDialog(id, title, body, close);
  }

  api.toast = (message) => ui.showToast(message, 3500);
  api.showCard = () => openText('safe-card', '金庫の中の紙', [
    '機械室の鍵はこの金庫にある。',
    '非常口の暗証番号の作り方:',
    '改札の暗証番号を後ろから読み、先頭の数字をブレーカーの数に替える。',
    'ブレーカーは3つある。'
  ]);
  api.showHint = () => openText('hint', '係員のメモ', [hintText()]);

  function hintText() {
    const gate = ent('lock-gate').state;
    const safe = ent('lock-safe').state;
    const door = ent('door-machine').state;
    const breakers = ent('panel-breaker').state;
    const exit = ent('lock-exit').state;
    if (!gate.unlocked) return '改札の暗証番号は、ホームの発車案内にある最終列車の時刻です。';
    if (!safe.unlocked) return '金庫の番号は、路線図で米田駅を数えた番号と、最終列車の分です。路線図は終点を1番目として数えます。';
    if (!safe.keyTaken) return '金庫の中に機械室の鍵があります。金庫の紙も読んでください。';
    if (!door.open) return '機械室の扉は、鍵で開けられます。扉に向かって操作してください。';
    if (!breakers.powered) return 'ブレーカーは、点検記録に書かれた順に入れます。';
    if (!exit.unlocked) return '非常口の番号は、金庫の紙に書かれた作り方で決まります。';
    return '扉が開きました。出口の奥へ進んでください。';
  }

  function setLights(on) {
    for (const light of api.lights) {
      if (light.emergency) {
        light.intensity = on ? 1.6 : 1.2;
        light.color.setHex(on ? 0xfff1d6 : 0xff6b4a);
      } else {
        light.intensity = on ? 1.8 : 1.4;
      }
    }
  }

  // 電源が入ったとき: 明かりが戻り、通過列車が来る
  api.onPower = () => {
    api.sound.powerUp();
    flickerUntil = performance.now() + 700;
    setTimeout(() => {
      setLights(true);
      api.toast('電源が入りました');
      startTrain();
    }, 700);
  };

  function startTrain() {
    const bodyMat = { surface: 'metal', color: 0x2f6fa8 };
    const cars = [];
    for (let i = 0; i < 3; i++) {
      cars.push(context.objects.addBox({ size: [2.8, 3.2, 15], position: [11, 0.5, 40 - i * 16], collider: false, ...bodyMat }));
    }
    train = { cars, startAt: performance.now(), duration: 7000 };
    api.sound.train(7);
  }

  // 出口の奥へ行ったら脱出
  function ending() {
    ended = true;
    api.sound.chime();
    const sec = Math.round((performance.now() - startedAt) / 1000);
    const min = Math.floor(sec / 60);
    openText('ending', '脱出', [
      '地上の光が見えた。非常口の扉を抜け、米田駅から出た。',
      `かかった時間: ${min}分${sec % 60}秒`,
      '遊び直すには、ページを開き直してください。'
    ]);
  }

  // 停電の点滅（開始時）
  setTimeout(() => {
    flickerUntil = performance.now() + 3200;
    openText('intro', '終電のあと', [
      '23時58分。最後の電車が出たあと、米田駅の改札は閉まっていた。',
      '照明は非常灯だけになっている。扉の番号を見つけて、地上へ出よう。',
      '歩く: W A S D。見回す: マウスのドラッグ。操作: E。',
      '係員のメモは、ホームのベンチの上にある。'
    ]);
  }, 600);

  context.hooks.on('frame', () => {
    const now = performance.now();
    if (now < flickerUntil) {
      for (const light of api.lights) {
        if (light.emergency) light.intensity = Math.random() < 0.4 ? 0.05 : 1.2;
      }
    }
    if (train) {
      const t = (now - train.startAt) / train.duration;
      if (t >= 1) {
        train.cars.forEach((car) => car.dispose());
        train = null;
      } else {
        train.cars.forEach((car, i) => { car.position.z = 40 - t * 110 - i * 16; });
      }
    }
    if (!ended && ent('door-exit')?.state.open && typeof player !== 'undefined' && player.group.position.z < CFG.exitZ) ending();
  }, { active: () => !ended });
}
