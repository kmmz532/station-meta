// 非常口の四つの絵（謎11）。線路からの階段を上がった踊り場の、重い扉を、四つの札で開ける。
// 札は押すたびに絵が変わり（裏から次の絵が出る）、答えの並びになると解けて、扉が開く。間違いの表示は出さない。

const STATION_EXIT = Object.freeze({
  kinds: ['light', 'umbrella', 'note', 'signal'], // 0 電球・1 傘・2 音符・3 信号機（点検表の判子と同じ絵柄）
  answer: [0, 3, 2, 1],                          // 左（南）から 電球・信号機・音符・傘
  start: [1, 2, 0, 3],
  wallX: 6.6,                                    // 西の壁の内側の面（札は +X を向く）
  cardY: 1.35,
  zs: [-43.55, -43.92, -44.29, -44.66],          // 左（南）から
  door: [8, 0, -45.1],                           // 扉の床の中央（通路をふさぐ壁の開口）
  board: { x: 9.4, y: 1.45, z: -44.2, w: 1.3, h: 0.85 } // 東の壁の、駅長の言葉の板
});
const STATION_EXIT_WORDS = ['私の一日を、判子の絵で並べよ', '１　灯りをともし', '２　進路を開き', '３　旋律を鳴らし', '４　忘れ物を預かる　　駅長'];

// 札の絵柄（判子と同じ赤い絵柄を、クリーム色の地に描く）
function stationExitPaint(tex, value) {
  const g = tex.image.getContext('2d');
  const W = tex.image.width, H = tex.image.height;
  g.fillStyle = '#6b4526'; // 木の縁
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#c49a52'; // 真鍮の細い線
  g.fillRect(W * 0.055, H * 0.055, W * 0.89, H * 0.89);
  g.fillStyle = '#efe4c8';
  g.fillRect(W * 0.075, H * 0.075, W * 0.85, H * 0.85);
  stationDrawStamp(g, STATION_EXIT.kinds[value], W / 2, H / 2, W * 0.33);
  tex.needsUpdate = true;
}

function stationExitClasses() {
  const { EntityObject, Door, ObjectView, THREE } = Metaroom;
  const box = (parent, w, h, d, material, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  class ExitPictures extends EntityObject {
    static state = { faces: [1, 2, 0, 3], solved: false };
    // 札ごとに操作を分ける（左から1〜4）。どの札を回したかを、案内と操作の両方で分かるようにする
    static actions = Object.fromEntries(STATION_EXIT.zs.map((_, k) => [`flip${k}`, { label: `札${k + 1}を回す`, reach: 2.4 }]));

    // 札を1つ回す（0→1→2→3→0）。答えの並びになったら解ける。解けた後は動かさない
    flip(k) {
      if (this.state.solved) return;
      const faces = this.state.faces.slice();
      faces[k] = (faces[k] + 1) % STATION_EXIT.kinds.length;
      this.state.faces = faces;
      if (faces.every((value, i) => value === STATION_EXIT.answer[i])) this.state.solved = true;
    }

    flip0() { this.flip(0); }

    flip1() { this.flip(1); }

    flip2() { this.flip(2); }

    flip3() { this.flip(3); }
  }

  // 重い扉。札が解けると自分で開き、そのまま開いている（ConcourseShutter と同じ書き方）
  class ExitDoor extends Door {
    awake() {
      return !this.state.open;
    }

    tick() {
      if (!this.state.open && this.world.object('exit.pictures')?.state.solved) this.state.open = true;
    }
  }

  // 札・受け枠・駅長の板。札は縦の軸で180度回り、裏から次の絵が出る
  class PicturesView extends ObjectView {
    constructor(pics) {
      super(pics);
      this.pics = pics;
      const { wallX, cardY, zs, board } = STATION_EXIT;
      // 受け枠（壁に付ける）。解けると緑に光る
      this.glowMat = new THREE.MeshStandardMaterial({ color: 0x8b9188, metalness: 0.5, roughness: 0.4, emissive: 0x3ddc84, emissiveIntensity: 0 });
      const middle = (zs[0] + zs[3]) / 2;
      box(this, 0.03, 0.44, 1.58, new THREE.MeshStandardMaterial({ color: 0x2b2f2c, metalness: 0.4, roughness: 0.6 }), wallX + 0.015, cardY, middle);
      for (const side of [-1, 1]) {
        box(this, 0.09, 0.03, 1.6, this.glowMat, wallX + 0.045, cardY + side * 0.215, middle);
        box(this, 0.09, 0.4, 0.03, this.glowMat, wallX + 0.045, cardY, middle + side * 0.785);
      }
      const wood = new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.7 });
      this.cards = [];
      zs.forEach((z, k) => {
        const group = new THREE.Group();
        group.position.set(wallX + 0.08, cardY, z);
        this.add(group);
        box(group, 0.024, 0.3, 0.3, wood, 0, 0, 0);
        box(this, 0.01, 0.402, 0.01, this.glowMat, wallX + 0.08, cardY, z); // 札を回す軸
        const tex = [0, 1].map(() => stationCanvasTexture(() => {}, 512, 0.3, 0.3));
        const faces = tex.map((t, side) => {
          const face = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.6 }));
          face.rotation.y = side === 0 ? Math.PI / 2 : -Math.PI / 2;
          face.position.x = side === 0 ? 0.016 : -0.016;
          group.add(face);
          return face;
        });
        const value = pics.state.faces[k];
        stationExitPaint(tex[0], value);
        stationExitPaint(tex[1], (value + 1) % STATION_EXIT.kinds.length); // 裏には次の絵を描いておく
        this.button(faces[0], `flip${k}`, null, { label: `札${k + 1}を回す`, sound: 'audio/switch', wheel: true });
        // 札の番号。駅長の言葉の番号と対応する
        const number = new Metaroom.TextObject(String(k + 1), { position: [wallX + 0.012, cardY - 0.31, z], rotationY: Math.PI / 2, width: 0.11, height: 0.11, fontSize: 760, color: '#2a1d12', background: '#efe6cf' });
        this.add(number.mesh);
        stationPart(this, [0.01, 0.126, 0.126], [wallX + 0.005, cardY - 0.31, z], 'brass', 0xa9803c);
        this.cards.push({ group, tex, value, angle: 0, target: 0, flipping: false });
      });
      // 駅長の言葉の板（東の壁、-X を向く）
      box(this, 0.04, board.h + 0.1, board.w + 0.1, new THREE.MeshStandardMaterial({ color: 0x8a623c, roughness: 0.7 }), board.x - 0.02, board.y, board.z);
      const words = stationCanvasTexture((g, W, H) => {
        g.fillStyle = '#efe6cf'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#2a1d12';
        // 一番長い行が板の幅に収まるように、字の大きさを決める
        const longest = Math.max(...STATION_EXIT_WORDS.map((line) => [...line].length));
        g.font = `${Math.round(Math.min(H * 0.115, (W * 0.86) / longest))}px sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left';
        STATION_EXIT_WORDS.forEach((line, i) => g.fillText(line, W * 0.07, H * (0.14 + i * 0.18)));
      }, 1024, board.w, board.h);
      const wordsFace = new THREE.Mesh(new THREE.PlaneGeometry(board.w, board.h), new THREE.MeshStandardMaterial({ map: words, emissiveMap: words, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.7 }));
      wordsFace.rotation.y = -Math.PI / 2;
      wordsFace.position.set(board.x - 0.045, board.y, board.z);
      this.add(wordsFace);
      stationFrame(null, { parent: this.trim = new THREE.Group(), at: [0, 0, 0], size: [board.w - 0.01, board.h - 0.01], bar: 0.05, depth: 0.04, kind: 'wood', color: 0x5a3a22 });
      this.trim.position.set(board.x - 0.035, board.y, board.z);
      this.trim.rotation.y = -Math.PI / 2;
      this.add(this.trim);
      this.solved = false;
      stationAnchorView(this, [8, 0, -44.1]); // 子は絶対座標のまま、原点を立つ位置に置く
    }

    update(dt = 0) {
      const { faces, solved } = this.pics.state;
      for (const [k, card] of this.cards.entries()) {
        if (faces[k] !== card.value) {
          card.value = faces[k];
          card.target += Math.PI;
          card.flipping = true;
        }
        card.angle += (card.target - card.angle) * Math.min(1, dt * 9); // 約0.35秒で回る
        if (Math.abs(card.target - card.angle) < 1e-3) {
          card.angle = card.target;
          if (card.flipping) {
            card.flipping = false;
            // 回り終わったら、手前の面に今の絵、裏の面に次の絵を描き直す
            const front = Math.round(card.target / Math.PI) % 2;
            stationExitPaint(card.tex[front], faces[k]);
            stationExitPaint(card.tex[1 - front], (faces[k] + 1) % STATION_EXIT.kinds.length);
          }
        }
        card.group.rotation.y = card.angle;
      }
      this.glowMat.emissiveIntensity = solved ? 0.9 : 0;
      if (solved !== this.solved) {
        this.solved = solved;
        if (solved) this.playSound('audio/complete', { range: 25 });
      }
    }

    animating() {
      return this.cards.some((card) => card.angle !== card.target);
    }
  }

  return { ExitPictures, ExitDoor, PicturesView };
}

function stationBuildExitPictures(context) {
  const { DoorView, THREE } = Metaroom;
  const { ExitPictures, ExitDoor, PicturesView } = stationExitClasses();
  // 通路をふさぐ壁（踊り場と西の通路の間）。中央に、幅 1.3・高さ 2.2 の開口
  context.objects.addWall({
    from: [STATION_EXIT.wallX, -45.1], to: [9.4, -45.1], height: 2.6, thickness: 0.2, surface: 'concrete',
    openings: [{ at: 0, width: 1.3, height: 2.2 }]
  });
  const pics = new ExitPictures();
  const door = new ExitDoor({ width: 1.3, height: 2.2 });
  context.entities.place('exit.door', door, {
    position: STATION_EXIT.door,
    view: new DoorView(door, { style: 'slide', surface: 'steel', color: 0x5c6b62 }),
    prompts: false
  });
  context.entities.place('exit.pictures', pics, { position: [8, 0, -44.1], view: new PicturesView(pics), label: '札', prompts: () => !pics.state.solved });
  // 扉の上の緑の誘導灯「非常口」。箱形の灯具で、面が発光する
  const draw = (g, W, H) => {
    g.fillStyle = '#1e8a4c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(H * 0.5)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('非常口', W * 0.64, H * 0.53);
    // 出口へ走る人
    g.fillRect(W * 0.05, H * 0.12, W * 0.2, H * 0.76);
    g.fillStyle = '#1e8a4c'; g.strokeStyle = '#1e8a4c'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = H * 0.09;
    g.beginPath(); g.arc(W * 0.165, H * 0.25, H * 0.075, 0, 7); g.fill();
    for (const line of [[[0.155, 0.38], [0.135, 0.58]], [[0.135, 0.58], [0.17, 0.68], [0.16, 0.82]], [[0.135, 0.58], [0.11, 0.7], [0.075, 0.7]], [[0.155, 0.4], [0.195, 0.5], [0.22, 0.46]], [[0.15, 0.4], [0.105, 0.42], [0.09, 0.53]]]) {
      g.beginPath(); line.forEach(([px, py], i) => g[i ? 'lineTo' : 'moveTo'](W * px, H * py)); g.stroke();
    }
  };
  const sign = stationCanvasTexture(draw, 1024, 0.6, 0.2);
  const lamp = stationGroup(context, [8, 2.4, -45], 0);
  stationPart(lamp, [0.66, 0.25, 0.07], [0, 0, 0.035], 'paint', 0xd9d8d0);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.2), new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.6 }));
  panel.position.set(0, 0, 0.074);
  lamp.add(panel);
}
