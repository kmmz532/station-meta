// 坂のトンネルの壁に付ける、深さの標示。地表から1 mごとに、水平な白線と札を付ける。
// 線は水平で、線路は下るため、窓から見ると、電車が下るにつれて線が上へ流れていく。
function stationBuildDepthMarks(context, from, to) {
  const { THREE } = Metaroom, { scene } = context.render, { mouthZ0, mouthZ1, mouthTop } = PLATFORM_TRACK;
  const low = 0.1, high = mouthTop - 0.25, step = 10, size = [0.62, 0.2]; // 線を引く高さの範囲（線路に対して）、札の間隔、札の大きさ
  const walls = [[mouthZ0, 0], [mouthZ1, Math.PI]].map(([z, yaw]) => ({ z, way: yaw ? -1 : 1, turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw) }));
  const paint = new THREE.MeshStandardMaterial({ color: 0xe9e7dc, roughness: 0.7 }), one = new THREE.Vector3(1, 1, 1);
  const place = (geometry, material, spots) => { // spots は [壁, x, y, 壁からの距離]
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    spots.forEach(([{ z, way, turn }, x, y, out], k) => mesh.setMatrixAt(k, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z + way * out), turn, one)));
    scene.add(mesh);
  };
  for (let depth = 0; depth < STATION_CITY.depth; depth += 1) {
    const seen = [];
    for (let x = from; x <= to; x += 0.5) if (-depth - stationTrackY(x) >= low && -depth - stationTrackY(x) <= high) seen.push(x);
    if (seen.length < 8) continue;
    const start = seen[0], end = seen.at(-1);
    place(new THREE.PlaneGeometry(end - start, 0.05), paint, walls.map((wall) => [wall, (start + end) / 2, -depth, 0.012]));
    const map = stationCanvasTexture((g, w, h) => {
      g.fillStyle = '#1d4a7a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f3ec'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(h * 0.7)}px ${STATION_LCD.font}`;
      g.fillText(depth ? `地下${depth} m` : '地表', w / 2, h * 0.54);
    }, 256, ...size);
    const spots = [];
    for (let x = Math.ceil(start / step) * step; x < end - 0.4; x += step) if (x > start + 0.4) for (const wall of walls) spots.push([wall, x, -depth, 0.03]);
    if (spots.length) place(new THREE.BoxGeometry(...size, 0.02), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }), spots);
  }
}
