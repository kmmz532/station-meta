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
const STATION_EXIT_WORDS = ['私の一日は、', '灯りをともし、進路を開き、', '旋律を鳴らし、忘れ物を預かって', '終わる。　　駅長'];

// 札の絵柄（判子と同じ赤い絵柄を、クリーム色の地に描く）
function stationExitPaint(tex, value) {
  const g = tex.image.getContext('2d');
  const W = tex.image.width, H = tex.image.height;
  g.fillStyle = '#f2ead8';
  g.fillRect(0, 0, W, H);
  stationDrawStamp(g, STATION_EXIT.kinds[value], W / 2, H / 2, W * 0.36);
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
    static actions = {
      flip: { label: '札を回す', reach: 2.4 }
    };

    // 札を1つ回す（0→1→2→3→0）。答えの並びになったら解ける。解けた後は動かさない
    flip(player, k) {
      if (this.state.solved) return;
      const faces = this.state.faces.slice();
      faces[k] = (faces[k] + 1) % STATION_EXIT.kinds.length;
      this.state.faces = faces;
      if (faces.every((value, i) => value === STATION_EXIT.answer[i])) this.state.solved = true;
    }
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
      const metal = new THREE.MeshStandardMaterial({ color: 0x8b9188, metalness: 0.5, roughness: 0.4 });
      this.rimMat = new THREE.MeshStandardMaterial({ color: 0x5a605b, roughness: 0.5, emissive: 0x3ddc84, emissiveIntensity: 0 });
      const plateMat = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.6 });
      box(this, 0.05, 0.42, 1.55, metal, wallX + 0.025, cardY, (zs[0] + zs[3]) / 2); // 受け枠（壁に付ける）
      this.cards = [];
      zs.forEach((z, k) => {
        const group = new THREE.Group();
        group.position.set(wallX + 0.08, cardY, z);
        this.add(group);
        // 札の板と縁（板の厚さ 0.02、縁は板の外に0.02）
        const plate = box(group, 0.02, 0.3, 0.3, plateMat, 0, 0, 0);
        for (const dz of [-0.16, 0.16]) box(group, 0.024, 0.34, 0.02, this.rimMat, 0, 0, dz);
        for (const dy of [-0.16, 0.16]) box(group, 0.024, 0.02, 0.34, this.rimMat, 0, dy, 0);
        const tex = [0, 1].map(() => stationCanvasTexture(() => {}, 512, 0.3, 0.3));
        const faces = tex.map((t, side) => {
          const face = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.6 }));
          face.rotation.y = side === 0 ? Math.PI / 2 : -Math.PI / 2;
          face.position.x = side === 0 ? 0.0105 : -0.0105;
          group.add(face);
          return face;
        });
        const value = pics.state.faces[k];
        stationExitPaint(tex[0], value);
        stationExitPaint(tex[1], (value + 1) % STATION_EXIT.kinds.length); // 裏には次の絵を描いておく
        this.button(plate, 'flip', k, { label: `札${k + 1}`, sound: 'audio/switch' });
        this.cards.push({ group, tex, value, angle: 0, target: 0, flipping: false });
      });
      // 駅長の言葉の板（東の壁、-X を向く）
      box(this, 0.04, board.h, board.w, new THREE.MeshStandardMaterial({ color: 0x8a623c, roughness: 0.7 }), board.x - 0.02, board.y, board.z);
      const words = stationCanvasTexture((g, W, H) => {
        g.fillStyle = '#efe6cf'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#2a1d12'; g.font = `${Math.round(H * 0.12)}px sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left';
        STATION_EXIT_WORDS.forEach((line, i) => g.fillText(line, W * 0.07, H * (0.16 + i * 0.23)));
      }, 1024, board.w, board.h);
      const wordsFace = new THREE.Mesh(new THREE.PlaneGeometry(board.w, board.h), new THREE.MeshStandardMaterial({ map: words, emissiveMap: words, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.7 }));
      wordsFace.rotation.y = -Math.PI / 2;
      wordsFace.position.set(board.x - 0.045, board.y, board.z);
      this.add(wordsFace);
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
      this.rimMat.emissiveIntensity = solved ? 0.9 : 0;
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
  // 扉の上の緑の誘導灯「非常口」（幅 0.6、高さ 0.2。発光する面）
  const draw = (g, W, H) => {
    g.fillStyle = '#1e8a4c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(H * 0.5)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('非常口', W / 2, H / 2);
  };
  const sign = stationCanvasTexture(draw, 512, 0.6, 0.2);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.2), new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.6 }));
  panel.position.set(8, 2.4, -45.005); // 扉の上、踊り場側の壁の面の少し前（5 mm 以上離す）
  context.render.scene.add(panel);
}
