window.Kaiju3D = window.Kaiju3D || {};

window.Kaiju3D.City = (function () {
  const MathUtil = window.Kaiju3D.Math;

  const BUILDING_TYPES = {
    residential: {
      hp: 75,
      score: 100,
      heightMin: 24,
      heightMax: 44,
      wallColors: [
        [0.33, 0.36, 0.43],
        [0.39, 0.38, 0.34],
        [0.41, 0.33, 0.30],
        [0.29, 0.35, 0.40]
      ],
      roofColors: [
        [0.22, 0.25, 0.32],
        [0.27, 0.24, 0.22],
        [0.31, 0.22, 0.20],
        [0.20, 0.25, 0.30]
      ],
      windowColor: [1.0, 0.88, 0.54]
    },
    commercial: {
      hp: 115,
      score: 180,
      heightMin: 38,
      heightMax: 64,
      wallColors: [
        [0.28, 0.32, 0.40],
        [0.36, 0.30, 0.34],
        [0.34, 0.33, 0.29]
      ],
      roofColors: [
        [0.18, 0.21, 0.28],
        [0.24, 0.20, 0.24],
        [0.22, 0.22, 0.20]
      ],
      windowColor: [0.95, 0.82, 1.0]
    },
    office: {
      hp: 155,
      score: 260,
      heightMin: 60,
      heightMax: 96,
      wallColors: [
        [0.21, 0.29, 0.38],
        [0.24, 0.31, 0.37],
        [0.27, 0.32, 0.40]
      ],
      roofColors: [
        [0.15, 0.20, 0.28],
        [0.16, 0.22, 0.28],
        [0.18, 0.23, 0.30]
      ],
      windowColor: [0.61, 0.91, 1.0]
    },
    skyscraper: {
      hp: 290,
      score: 620,
      heightMin: 112,
      heightMax: 172,
      wallColors: [
        [0.15, 0.24, 0.35],
        [0.13, 0.23, 0.33],
        [0.19, 0.24, 0.36],
        [0.22, 0.27, 0.34]
      ],
      roofColors: [
        [0.10, 0.16, 0.25],
        [0.09, 0.16, 0.23],
        [0.13, 0.17, 0.26],
        [0.15, 0.19, 0.25]
      ],
      windowColor: [0.49, 0.91, 1.0]
    },
    powerplant: {
      hp: 125,
      score: 480,
      heightMin: 36,
      heightMax: 50,
      wallColors: [
        [0.37, 0.28, 0.22],
        [0.40, 0.25, 0.21]
      ],
      roofColors: [
        [0.25, 0.18, 0.14],
        [0.27, 0.17, 0.14]
      ],
      windowColor: [1.0, 0.62, 0.27],
      explosive: true
    },
    warehouse: {
      hp: 90,
      score: 140,
      heightMin: 22,
      heightMax: 34,
      wallColors: [
        [0.28, 0.30, 0.33],
        [0.32, 0.29, 0.27],
        [0.25, 0.31, 0.32]
      ],
      roofColors: [
        [0.20, 0.22, 0.25],
        [0.23, 0.21, 0.20],
        [0.19, 0.23, 0.24]
      ],
      windowColor: [1.0, 0.76, 0.38]
    },
    stadium: {
      hp: 420,
      score: 1200,
      heightMin: 48,
      heightMax: 56,
      wallColors: [
        [0.36, 0.39, 0.44]
      ],
      roofColors: [
        [0.82, 0.85, 0.90]
      ],
      windowColor: [0.74, 0.95, 1.0]
    },
    landmark: {
      hp: 340,
      score: 950,
      heightMin: 158,
      heightMax: 185,
      wallColors: [
        [0.82, 0.24, 0.18]
      ],
      roofColors: [
        [0.92, 0.92, 0.94]
      ],
      windowColor: [1.0, 0.82, 0.38]
    }
  };

  const NEON_COLORS = [
    [0.16, 0.92, 1.0],
    [1.0, 0.32, 0.62],
    [1.0, 0.76, 0.22],
    [0.34, 1.0, 0.62]
  ];

  class CityMap3D {
    constructor(width = 5760, depth = 3810) {
      this.width = width;
      this.depth = depth;
      this.bayDepth = 200;
      this.roadWidth = 54;
      this.blockSize = 210;
      this.cellSize = this.blockSize + this.roadWidth;
      this.gridCols = Math.ceil(this.width / this.cellSize) + 1;
      this.gridRows = Math.ceil(this.depth / this.cellSize) + 1;
      this.grid = [];
      this.treeGrid = [];
      this.rubbleGrid = [];
      this._queryStamp = 1;
      this.buildings = [];
      this.damagedBuildings = [];
      this.roads = [];
      this.parks = [];
      this.trees = [];
      this.rubble = [];
      this.streetProps = [];
      this.streetPropGrid = [];
      this.cars = [];
      this.thrownCars = [];
      this.activeHeldCar = null;
      this.deathcoaster = null;
      this.spawnedCrystals = [];
      this.carLanes = [];
      this.carMemory = {};
      this.parkedSlots = [];
      this.score = 0;
      this.totalBuildings = 0;
      this.destroyedBuildings = 0;
      this.generate();
    }

    generate() {
      this.buildings = [];
      this.damagedBuildings = [];
      this.roads = [];
      this.parks = [];
      this.trees = [];
      this.rubble = [];
      this.streetProps = [];
      this.streetPropGrid = [];
      this.cars = [];
      this.thrownCars = [];
      this.activeHeldCar = null;
      this.deathcoaster = null;
      this.spawnedCrystals = [];
      this.carLanes = [];
      this.carMemory = {};
      this.parkedSlots = [];
      this.score = 0;
      this.destroyedBuildings = 0;

      const cellCount = this.gridCols * this.gridRows;
      this.grid = Array.from({ length: cellCount }, () => []);
      this.treeGrid = Array.from({ length: cellCount }, () => []);
      this.rubbleGrid = Array.from({ length: cellCount }, () => []);

      const step = this.blockSize + this.roadWidth;
      const startX = 60;
      const startZ = 60;
      const playableSouth = this.depth - this.bayDepth - 40;

      for (let x = startX; x < this.width - 40; x += step) {
        this.roads.push({ x: x - this.roadWidth, z: 0, w: this.roadWidth, d: playableSouth + 20, dir: 'v' });
      }
      for (let z = startZ; z < playableSouth; z += step) {
        this.roads.push({ x: 0, z: z - this.roadWidth, w: this.width, d: this.roadWidth, dir: 'h' });
      }

      let blockCol = 0;
      for (let bx = startX; bx + this.blockSize <= this.width - 20; bx += step) {
        let blockRow = 0;
        for (let bz = startZ; bz + this.blockSize <= playableSouth; bz += step) {
          const isSpawnPark = blockCol === 10 && blockRow === 9;
          const isStadiumBlock = (blockCol === 5 && blockRow === 8) || (blockCol === 15 && blockRow === 5) || (blockCol === 9 && blockRow === 2);
          const isTowerBlock = (blockCol === 12 && blockRow === 6) || (blockCol === 5 && blockRow === 4);
          const isRandomPark = !isSpawnPark && !isStadiumBlock && !isTowerBlock && ((blockCol + blockRow * 2) % 7 === 0);

          if (isSpawnPark || isRandomPark) {
            this.parks.push({ x: bx, z: bz, w: this.blockSize, d: this.blockSize, isSpawn: isSpawnPark });
            if (!isSpawnPark) {
              for (let t = 0; t < 7; t++) {
                const tree = {
                  x: bx + 22 + Math.random() * (this.blockSize - 44),
                  z: bz + 22 + Math.random() * (this.blockSize - 44),
                  r: 10 + Math.random() * 5,
                  h: 22 + Math.random() * 14,
                  alive: true
                };
                this.trees.push(tree);
                this._insertTree(tree);
              }
            }
          } else if (isStadiumBlock) {
            this._addLandmarkBuilding(bx, bz, 'stadium');
          } else if (isTowerBlock) {
            this._addLandmarkBuilding(bx, bz, 'landmark');
          } else {
            this._populateBlock(bx, bz, blockCol, blockRow);
          }
          blockRow++;
        }
        blockCol++;
      }

      this.totalBuildings = this.buildings.length;
      this._generateStreetProps();
    }

    _addStreetProp(kind, x, z, yaw = 0, extra = {}) {
      const prop = { kind, x, z, yaw, ...extra };
      this.streetProps.push(prop);
      if (!this.streetPropGrid.length) {
        this.streetPropGrid = Array.from({ length: this.gridCols * this.gridRows }, () => []);
      }
      this.streetPropGrid[this._cellIdx(x, z)].push(prop);
    }

    _generateStreetProps() {
      this.streetProps = [];
      this.streetPropGrid = Array.from({ length: this.gridCols * this.gridRows }, () => []);
      const landDepth = this.depth - this.bayDepth;

      for (let i = 0; i < this.roads.length; i++) {
        const r = this.roads[i];
        if (r.dir === 'v') {
          const left = r.x + 3.2;
          const right = r.x + r.w - 3.2;
          for (let z = 18; z < Math.min(r.d, landDepth - 12); z += 36) {
            this._addStreetProp('lamp', left, z, 0);
            this._addStreetProp('lamp', right, z + 18, Math.PI);
            if (((z / 36) | 0) % 3 === 0) {
              this._addStreetProp('hydrant', right - 1.4, z + 4, 0);
            }
          }
          for (let z = 12; z < Math.min(r.d, landDepth - 8); z += 14) {
            this._addStreetProp('dash', r.x + r.w * 0.5, z, 0);
          }
        } else {
          const near = r.z + 3.2;
          const far = r.z + r.d - 3.2;
          for (let x = 18; x < this.width - 18; x += 36) {
            this._addStreetProp('lamp', x, near, Math.PI * 0.5);
            this._addStreetProp('lamp', x + 18, far, -Math.PI * 0.5);
          }
          for (let x = 12; x < this.width - 12; x += 14) {
            this._addStreetProp('dash', x, r.z + r.d * 0.5, Math.PI * 0.5);
          }
        }
      }

      for (let i = 0; i < this.parks.length; i++) {
        const p = this.parks[i];
        const count = p.isSpawn ? 10 : 4;
        for (let t = 0; t < count; t++) {
          const tx = p.x + 18 + ((t * 37) % Math.max(20, p.w - 36));
          const tz = p.z + 18 + ((t * 53) % Math.max(20, p.d - 36));
          if (p.isSpawn && Math.hypot(tx - (p.x + p.w * 0.5), tz - (p.z + p.d * 0.5)) < 16) continue;
          const tree = {
            x: tx,
            z: tz,
            r: 2.4 + (t % 3) * 0.4,
            h: 7.5 + (t % 4) * 1.1,
            alive: true,
            streetDetail: true
          };
          this.trees.push(tree);
          this._insertTree(tree);
        }
        this._addStreetProp('bench', p.x + 28, p.z + p.d * 0.5, Math.PI * 0.5);
        this._addStreetProp('bench', p.x + p.w - 28, p.z + p.d * 0.5, -Math.PI * 0.5);
        this._addStreetProp('lamp', p.x + 16, p.z + 16, 0);
        this._addStreetProp('lamp', p.x + p.w - 16, p.z + p.d - 16, Math.PI);
        if (p.isSpawn) {
          this._addStreetProp('path', p.x + p.w * 0.5, p.z + p.d * 0.5, 0, { w: 4.2, d: p.d - 18 });
        }
      }

      this._spawnTrafficCars();
    }

    _spawnTrafficCars() {
      this.cars = [];
      this.thrownCars = [];
      this.activeHeldCar = null;
      this.carLanes = [];
      this.carMemory = {};
      this.parkedSlots = [];
      this._carSpawnSerial = 0;
      this._buildParkedSlots();
      this._streamCars(this._viewFocusX || 2805, this._viewFocusZ || 2541, this._carCullRadius || 760);
    }

    _nearCrossing(x, z, road) {
      const pad = 12;
      for (let i = 0; i < this.roads.length; i++) {
        const other = this.roads[i];
        if (other.dir === road.dir) continue;
        if (x >= other.x - pad && x <= other.x + other.w + pad &&
            z >= other.z - pad && z <= other.z + other.d + pad) {
          return true;
        }
      }
      return false;
    }

    _buildParkedSlots() {
      this.parkedSlots = [];
      const landDepth = this.depth - this.bayDepth;
      const spacing = 108;
      const curb = 6.4;
      for (let i = 0; i < this.roads.length; i++) {
        const r = this.roads[i];
        if (r.dir === 'v') {
          const left = r.x + curb;
          const right = r.x + r.w - curb;
          const z0 = 28;
          const z1 = Math.min(r.d, landDepth - 20);
          let slot = 0;
          for (let z = z0; z < z1; z += spacing) {
            const jitter = ((z * 17) % 9) - 4;
            if (!this._nearCrossing(left, z + jitter, r)) {
              this.parkedSlots.push({
                id: `p:${i}:0:${slot}`,
                x: left, z: z + jitter, yaw: 0, roadId: i, hue: ((z * 19) % 7)
              });
            }
            if (!this._nearCrossing(right, z + spacing * 0.5 + jitter, r)) {
              this.parkedSlots.push({
                id: `p:${i}:1:${slot}`,
                x: right, z: z + spacing * 0.5 + jitter, yaw: Math.PI, roadId: i, hue: ((z * 23) % 7)
              });
            }
            slot++;
          }
        } else {
          const near = r.z + curb;
          const far = r.z + r.d - curb;
          let slot = 0;
          for (let x = 28; x < this.width - 28; x += spacing) {
            const jitter = ((x * 13) % 9) - 4;
            if (!this._nearCrossing(x + jitter, near, r)) {
              this.parkedSlots.push({
                id: `p:${i}:0:${slot}`,
                x: x + jitter, z: near, yaw: Math.PI * 0.5, roadId: i, hue: ((x * 29) % 7)
              });
            }
            if (!this._nearCrossing(x + spacing * 0.5 + jitter, far, r)) {
              this.parkedSlots.push({
                id: `p:${i}:1:${slot}`,
                x: x + spacing * 0.5 + jitter, z: far, yaw: -Math.PI * 0.5, roadId: i, hue: ((x * 31) % 7)
              });
            }
            slot++;
          }
        }
      }
    }

    _rememberCar(car) {
      if (!car || !car.id) return;
      if (car.alive && car.hp >= car.maxHp) {
        delete this.carMemory[car.id];
        return;
      }
      this.carMemory[car.id] = {
        hp: car.hp,
        alive: car.alive,
        x: car.x,
        z: car.z,
        yaw: car.yaw,
        parked: Boolean(car.parked),
        roadId: car.roadId,
        lane: car.lane,
        dir: car.dir,
        speed: car.speed,
        hue: car.hue
      };
    }

    _localRoadBounds(road, focusX, focusZ, radius, landDepth) {
      if (road.dir === 'v') {
        const rcx = road.x + road.w * 0.5;
        if (Math.abs(rcx - focusX) > radius + road.w) return null;
        const min = Math.max(18, focusZ - radius);
        const max = Math.min(road.d, landDepth - 12, focusZ + radius);
        if (max - min < 36) return null;
        return { min, max };
      }
      const rcz = road.z + road.d * 0.5;
      if (Math.abs(rcz - focusZ) > radius + road.d) return null;
      const min = Math.max(18, focusX - radius);
      const max = Math.min(this.width - 18, focusX + radius);
      if (max - min < 36) return null;
      return { min, max };
    }

    isDestroyedArea(x, z, pad = 36, vfx = this._lastVfx) {
      // 1. Collapsed building rubble blocks & adjacent lane perimeter
      const reach = pad + 110;
      const c0 = MathUtil.clamp(Math.floor((x - reach) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((x + reach) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((z - reach) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((z + reach) / this.cellSize), 0, this.gridRows - 1);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const list = this.rubbleGrid[row * this.gridCols + col];
          for (let i = 0; i < list.length; i++) {
            const rb = list[i];
            if (Math.abs(x - rb.cx) <= rb.w * 0.5 + pad && Math.abs(z - rb.cz) <= rb.d * 0.5 + pad) {
              return true;
            }
          }
        }
      }

      // 2. Explosion scorches / craters & toxic pools
      if (vfx) {
        const decals = vfx.decals;
        if (decals) {
          for (let i = 0; i < decals.length; i++) {
            const d = decals[i];
            if (!d.active || d.radius < 3.5) continue;
            const rLim = d.radius + 10;
            const dx = x - d.x;
            const dz = z - d.z;
            if (dx * dx + dz * dz <= rLim * rLim) return true;
          }
        }
        const pools = vfx.poisonPools;
        if (pools) {
          for (let i = 0; i < pools.length; i++) {
            const p = pools[i];
            if (!p.active) continue;
            const rLim = p.radius + 8;
            const dx = x - p.x;
            const dz = z - p.z;
            if (dx * dx + dz * dz <= rLim * rLim) return true;
          }
        }
        const craters = vfx.gammaCraters;
        if (craters) {
          for (let i = 0; i < craters.length; i++) {
            const c = craters[i];
            if (!c.active) continue;
            const rLim = c.radius + 10;
            const dx = x - c.x;
            const dz = z - c.z;
            if (dx * dx + dz * dz <= rLim * rLim) return true;
          }
        }
      }
      return false;
    }

    _trafficSpotClear(roadId, lane, x, z) {
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive || car.parked || car.roadId !== roadId || car.lane !== lane) continue;
        if (Math.hypot(car.x - x, car.z - z) < 14) return false;
      }
      return true;
    }

    _fillLocalTraffic(focusX, focusZ, spawnR) {
      const landDepth = this.depth - this.bayDepth;
      const spacing = 152;
      for (let i = 0; i < this.roads.length; i++) {
        const road = this.roads[i];
        const bounds = this._localRoadBounds(road, focusX, focusZ, spawnR, landDepth);
        if (!bounds) continue;
        const target = Math.max(1, Math.floor((bounds.max - bounds.min) / spacing));
        for (let lane = 0; lane < 2; lane++) {
          let count = 0;
          for (let c = 0; c < this.cars.length; c++) {
            const car = this.cars[c];
            if (!car.alive || car.parked || car.roadId !== i || car.lane !== lane) continue;
            if (Math.hypot(car.x - focusX, car.z - focusZ) > spawnR + 20) continue;
            const along = road.dir === 'v' ? car.z : car.x;
            if (along >= bounds.min - 8 && along <= bounds.max + 8) count++;
          }
          let guard = 0;
          while (count < target && guard < target + 2) {
            guard++;
            const dir = lane === 0 ? 1 : -1;
            const along = dir > 0 ? bounds.min + 10 + (count * 18) : bounds.max - 10 - (count * 18);
            const x = road.dir === 'v' ? road.x + road.w * (lane === 0 ? 0.32 : 0.68) : along;
            const z = road.dir === 'v' ? along : road.z + road.d * (lane === 0 ? 0.32 : 0.68);
            const yaw = road.dir === 'v' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
            if (Math.hypot(x - focusX, z - focusZ) > spawnR || !this._trafficSpotClear(i, lane, x, z) || this.isDestroyedArea(x, z, 36)) {
              count++;
              continue;
            }
            const serial = this._carSpawnSerial++;
            const id = `t:${i}:${lane}:${serial}`;
            const speed = 8.6 + (serial % 5) * 0.28;
            this._addCar(x, z, yaw, i, lane, dir, speed, serial % 7, false, id);
            count++;
          }
        }
      }
    }

    _streamCars(focusX, focusZ, cullRadius) {
      this._viewFocusX = focusX;
      this._viewFocusZ = focusZ;
      this._carCullRadius = cullRadius;
      const spawnR = cullRadius + 40;
      const keepR = spawnR + 80;
      this._carSpawnRadius = spawnR;
      const spawnSq = spawnR * spawnR;
      const keepSq = keepR * keepR;
      const kept = [];
      const liveIds = {};
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        const dx = car.x - focusX;
        const dz = car.z - focusZ;
        if (!car.alive || dx * dx + dz * dz > keepSq) {
          this._rememberCar(car);
          continue;
        }
        kept.push(car);
        if (car.id) liveIds[car.id] = true;
      }
      this.cars = kept;

      for (let i = 0; i < this.parkedSlots.length; i++) {
        const slot = this.parkedSlots[i];
        if (liveIds[slot.id]) continue;
        const dx = slot.x - focusX;
        const dz = slot.z - focusZ;
        if (dx * dx + dz * dz > spawnSq) continue;
        const mem = this.carMemory[slot.id];
        if (mem && !mem.alive) continue;
        this._addCar(slot.x, slot.z, slot.yaw, slot.roadId, -1, 0, 0, slot.hue, true, slot.id);
        const car = this.cars[this.cars.length - 1];
        if (mem) car.hp = mem.hp;
        liveIds[slot.id] = true;
      }

      const memoryIds = Object.keys(this.carMemory);
      for (let i = 0; i < memoryIds.length; i++) {
        const id = memoryIds[i];
        const mem = this.carMemory[id];
        if (!mem || mem.parked || liveIds[id] || !mem.alive) continue;
        const dx = mem.x - focusX;
        const dz = mem.z - focusZ;
        if (dx * dx + dz * dz > spawnSq) continue;
        if (this.isDestroyedArea(mem.x, mem.z, 36)) continue;
        this._addCar(mem.x, mem.z, mem.yaw, mem.roadId, mem.lane, mem.dir, mem.speed, mem.hue, false, id);
        this.cars[this.cars.length - 1].hp = mem.hp;
        liveIds[id] = true;
      }

      this._fillLocalTraffic(focusX, focusZ, spawnR);
      this._rebuildCarLanes();
    }

    _rebuildCarLanes() {
      const lanes = [];
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (car.parked) continue;
        const key = car.roadId * 2 + car.lane;
        if (!lanes[key]) lanes[key] = [];
        lanes[key].push(car);
      }
      this.carLanes = lanes;
    }

    _addCar(x, z, yaw, roadId, lane, dir, speed, hue, parked = false, id = '') {
      this.cars.push({
        id,
        x, z, yaw,
        roadId, lane, dir,
        speed: parked ? 0 : speed,
        hue,
        parked: Boolean(parked),
        hp: 40,
        maxHp: 40,
        alive: true,
        smokeTimer: 0,
        hitFlash: 0,
        avoidCooldown: 0
      });
    }

    _cellIdx(cx, cz) {
      const col = MathUtil.clamp(Math.floor(cx / this.cellSize), 0, this.gridCols - 1);
      const row = MathUtil.clamp(Math.floor(cz / this.cellSize), 0, this.gridRows - 1);
      return row * this.gridCols + col;
    }

    _insertBuilding(b) {
      const c0 = MathUtil.clamp(Math.floor(b.x / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((b.x + b.w) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor(b.z / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((b.z + b.d) / this.cellSize), 0, this.gridRows - 1);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          this.grid[r * this.gridCols + c].push(b);
        }
      }
    }

    _insertTree(tree) {
      this.treeGrid[this._cellIdx(tree.x, tree.z)].push(tree);
    }

    _insertRubble(rb) {
      this.rubbleGrid[this._cellIdx(rb.cx, rb.cz)].push(rb);
    }

    _addLandmarkBuilding(bx, bz, typeKey) {
      const spec = BUILDING_TYPES[typeKey];
      const margin = typeKey === 'stadium' ? 14 : 36;
      const x = bx + margin;
      const z = bz + margin;
      const w = this.blockSize - margin * 2;
      const d = this.blockSize - margin * 2;
      const height = spec.heightMin + Math.random() * (spec.heightMax - spec.heightMin);
      const b = {
        id: `b_${this.buildings.length}`,
        type: typeKey,
        variant: 0,
        x, z, w, d,
        cx: x + w * 0.5,
        cz: z + d * 0.5,
        height,
        curHeight: height,
        hp: spec.hp,
        maxHp: spec.hp,
        score: spec.score,
        wallColor: spec.wallColors[0],
        roofColor: spec.roofColors[0],
        windowColor: spec.windowColor,
        neonColor: NEON_COLORS[0],
        explosive: false,
        hitFlash: 0,
        smokeTimer: 0,
        moltenCuts: null,
        inDamagedList: false,
        destroyed: false,
        _qId: 0
      };
      this.buildings.push(b);
      this._insertBuilding(b);
    }

    _populateBlock(bx, bz, col, row) {
      const pad = 10;
      const inner = this.blockSize - pad * 2;
      const subCols = 2;
      const subRows = 2;
      const cellW = (inner - 12) / subCols;
      const cellD = (inner - 12) / subRows;
      const distDowntown = Math.hypot(col - 10.0, row - 5.5);
      const distSubHub = Math.hypot(col - 15.5, row - 8.2);
      const isHarborOrIndustrial = row >= 11 || col <= 1 || col >= 19;

      for (let sc = 0; sc < subCols; sc++) {
        for (let sr = 0; sr < subRows; sr++) {
          if (Math.random() < 0.08) continue;

          const margin = 4 + Math.random() * 5;
          const w = cellW - margin * 2;
          const d = cellD - margin * 2;
          const x = bx + pad + sc * (cellW + 12) + margin;
          const z = bz + pad + sr * (cellD + 12) + margin;

          let typeKey = 'residential';
          const roll = Math.random();
          if ((distDowntown < 3.4 || distSubHub < 2.1) && roll < 0.60) {
            typeKey = 'skyscraper';
          } else if (isHarborOrIndustrial) {
            if (roll < 0.34) typeKey = 'warehouse';
            else if (roll < 0.52) typeKey = 'powerplant';
            else if (roll < 0.72) typeKey = 'commercial';
            else if (roll < 0.86) typeKey = 'office';
          } else {
            if (roll < 0.11) typeKey = 'powerplant';
            else if (roll < 0.25) typeKey = 'commercial';
            else if (roll < 0.49) typeKey = 'office';
            else if (roll < 0.65) typeKey = 'skyscraper';
            else if (roll < 0.73) typeKey = 'warehouse';
          }

          const spec = BUILDING_TYPES[typeKey];
          const wallColor = spec.wallColors[Math.floor(Math.random() * spec.wallColors.length)];
          const roofColor = spec.roofColors[Math.floor(Math.random() * spec.roofColors.length)];
          const height = spec.heightMin + Math.random() * (spec.heightMax - spec.heightMin);
          const variantCount = typeKey === 'skyscraper' ? 4 : (typeKey === 'powerplant' || typeKey === 'warehouse') ? 2 : 3;
          const b = {
            id: `b_${this.buildings.length}`,
            type: typeKey,
            variant: Math.floor(Math.random() * variantCount),
            x, z, w, d,
            cx: x + w * 0.5,
            cz: z + d * 0.5,
            height,
            curHeight: height,
            hp: spec.hp,
            maxHp: spec.hp,
            score: spec.score,
            wallColor,
            roofColor,
            windowColor: spec.windowColor,
            neonColor: NEON_COLORS[(col + row + sc + sr) % NEON_COLORS.length],
            explosive: Boolean(spec.explosive),
            hitFlash: 0,
            smokeTimer: 0,
            moltenCuts: null,
            inDamagedList: false,
            destroyed: false,
            _qId: 0
          };
          this.buildings.push(b);
          this._insertBuilding(b);
        }
      }
    }

    findBuildingAtCircle(x, z, radius) {
      const c0 = MathUtil.clamp(Math.floor((x - radius) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((x + radius) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((z - radius) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((z + radius) / this.cellSize), 0, this.gridRows - 1);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const list = this.grid[r * this.gridCols + c];
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (b.destroyed) continue;
            if (x + radius > b.x && x - radius < b.x + b.w && z + radius > b.z && z - radius < b.z + b.d) {
              return b;
            }
          }
        }
      }
      return null;
    }

    _forEachBuildingSolid(b, fn) {
      const h = b.curHeight;
      if (b.type === 'stadium') {
        const drumH = h * 0.65;
        fn('cyl', b.cx, drumH * 0.5, b.cz, b.w * 0.92, drumH, b.d * 0.92);
        fn('cyl', b.cx, drumH + 2.5, b.cz, b.w * 0.96, 5, b.d * 0.96);
        fn('sphere', b.cx, drumH + 2, b.cz, b.w * 0.88, h * 0.72, b.d * 0.88);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const px = b.cx + sx * b.w * 0.42;
            const pz = b.cz + sz * b.d * 0.42;
            fn('cyl', px, drumH * 0.6 + 8, pz, 4.5, 22, 4.5);
            fn('box', px, drumH * 0.6 + 19, pz, 12, 5, 5);
          }
        }
        for (const ez of [-1, 1]) {
          fn('box', b.cx, 6, b.cz + ez * b.d * 0.49, b.w * 0.34, 12, 10);
        }
        return;
      }

      if (b.type === 'landmark') {
        const baseH = h * 0.40;
        const midH = h * 0.32;
        const topH = h * 0.28;
        fn('box', b.cx, baseH * 0.5, b.cz, b.w * 0.82, baseH, b.d * 0.82);
        fn('box', b.cx, baseH + 4, b.cz, b.w * 0.96, 8, b.d * 0.96);
        fn('box', b.cx, baseH + midH * 0.5, b.cz, b.w * 0.46, midH, b.d * 0.46);
        fn('box', b.cx, baseH + midH + 3.5, b.cz, b.w * 0.60, 7, b.d * 0.60);
        fn('cyl', b.cx, baseH + midH + topH * 0.5, b.cz, 8, topH, 8);
        fn('sphere', b.cx, h + 4, b.cz, 5.2, 5.2, 5.2);
        for (const px of [-1, 1]) {
          for (const pz of [-1, 1]) {
            fn('box', b.cx + px * b.w * 0.42, baseH * 0.24, b.cz + pz * b.d * 0.42, 12, baseH * 0.48, 12);
          }
        }
        return;
      }

      if (b.type === 'skyscraper' && b.variant === 1) {
        const tier1H = h * 0.72;
        const tier2H = h * 0.28;
        const rad = Math.min(b.w, b.d) * 0.88;
        fn('cyl', b.cx, tier1H * 0.5, b.cz, rad, tier1H, rad);
        fn('cyl', b.cx, tier1H + tier2H * 0.5, b.cz, rad * 0.70, tier2H, rad * 0.70);
        fn('cyl', b.cx, h + 2, b.cz, rad * 0.62, 4, rad * 0.62);
        fn('cyl', b.cx, tier1H, b.cz, rad * 1.04, 4.0, rad * 1.04);
        fn('cyl', b.cx, h + 15, b.cz, 2.5, 24, 2.5);
        fn('sphere', b.cx, h + 27, b.cz, 4.0, 4.0, 4.0);
        return;
      }

      if (b.type === 'skyscraper' && b.variant === 2) {
        const h1 = h * 0.52;
        const h2 = h * 0.30;
        const h3 = h * 0.18;
        fn('box', b.cx, h1 * 0.5, b.cz, b.w, h1, b.d);
        fn('box', b.cx, h1 + h2 * 0.5, b.cz, b.w * 0.76, h2, b.d * 0.76);
        fn('box', b.cx, h1 + h2 + h3 * 0.5, b.cz, b.w * 0.48, h3, b.d * 0.48);
        fn('box', b.cx, h + 1.5, b.cz, b.w * 0.52, 3, b.d * 0.52);
        fn('cyl', b.cx, h + 14, b.cz, 2.4, 24, 2.4);
        fn('sphere', b.cx, h + 26, b.cz, 4.0, 4.0, 4.0);
        return;
      }

      if (b.type === 'skyscraper' && b.variant === 3) {
        const shaftH = h * 0.84;
        const crownH = h * 0.16;
        fn('box', b.cx, shaftH * 0.5, b.cz, b.w, shaftH, b.d);
        fn('pyr', b.cx, shaftH, b.cz, b.w, crownH, b.d);
        for (const sx of [-1, 1]) {
          fn('cyl', b.cx + sx * b.w * 0.24, shaftH + 14, b.cz, 2.0, 28, 2.0);
          fn('sphere', b.cx + sx * b.w * 0.24, shaftH + 28, b.cz, 3.4, 3.4, 3.4);
        }
        return;
      }

      if (b.type === 'warehouse') {
        if (b.variant === 1) {
          const hallW = b.w * 0.68;
          const hallX = b.cx - b.w * 0.14;
          fn('box', hallX, h * 0.5, b.cz, hallW, h, b.d);
          fn('box', hallX, h + 3, b.cz, hallW * 0.52, 6, b.d * 0.78);
          const tankR = Math.min(b.w * 0.26, b.d * 0.34);
          const tx = b.cx + b.w * 0.30;
          fn('cyl', tx, 3.5, b.cz, tankR * 0.55, 7, tankR * 0.55);
          fn('sphere', tx, tankR * 0.88 + 4, b.cz, tankR * 1.45, tankR * 1.35, tankR * 1.45);
          return;
        }
        fn('box', b.cx, h * 0.5, b.cz, b.w, h, b.d);
        fn('pyr', b.cx - b.w * 0.24, h, b.cz, b.w * 0.52, 10, b.d + 1);
        fn('pyr', b.cx + b.w * 0.24, h, b.cz, b.w * 0.52, 10, b.d + 1);
        fn('cyl', b.cx + b.w * 0.28, h + 11, b.cz - b.d * 0.22, 4.4, 22, 4.4);
        fn('cyl', b.cx + b.w * 0.28, h + 20, b.cz - b.d * 0.22, 4.8, 3.2, 4.8);
        fn('box', b.cx, h * 0.36, b.cz + b.d * 0.51, b.w * 0.72, 2.2, 5);
        return;
      }

      if (b.type === 'powerplant') {
        const hallH = b.variant === 1 ? h * 0.66 : h;
        fn('box', b.cx, hallH * 0.5, b.cz, b.w, hallH, b.d);
        fn('box', b.cx, hallH + 1.2, b.cz, b.w + 2, 2.4, b.d + 2);
        if (b.variant === 1) {
          const dRad = Math.min(b.w, b.d) * 0.44;
          fn('sphere', b.cx - b.w * 0.10, hallH + 2, b.cz, dRad * 1.45, h * 0.68, dRad * 1.45);
          fn('cyl', b.cx + b.w * 0.28, hallH + 12, b.cz - b.d * 0.20, 4.2, 24, 4.2);
        } else {
          const stackR = Math.min(b.w, b.d) * 0.30;
          fn('cyl', b.cx - b.w * 0.18, h + 9, b.cz, stackR, 16, stackR);
          fn('cyl', b.cx - b.w * 0.18, h + 17.5, b.cz, stackR * 1.06, 2.2, stackR * 1.06);
          fn('cyl', b.cx + b.w * 0.18, h + 7.5, b.cz, stackR * 0.86, 13, stackR * 0.86);
          fn('cyl', b.cx + b.w * 0.18, h + 14.5, b.cz, stackR * 0.90, 2.0, stackR * 0.90);
        }
        fn('box', b.cx, hallH + 14.5, b.cz - b.d * 0.22, Math.min(b.w, b.d) * 0.26, 2.2, Math.min(b.w, b.d) * 0.26);
        return;
      }

      if (b.type === 'commercial') {
        const podH = h * 0.32;
        const upH = h - podH;
        const offX = (b.variant === 1 ? -1 : b.variant === 2 ? 1 : 0) * b.w * 0.08;
        fn('box', b.cx, podH * 0.5, b.cz, b.w, podH, b.d);
        fn('box', b.cx + offX, podH + upH * 0.5, b.cz, b.w * 0.78, upH, b.d * 0.78);
        fn('box', b.cx + offX, h + 1.2, b.cz, b.w * 0.82, 2.4, b.d * 0.82);
        if (b.variant === 1) {
          fn('box', b.cx + offX + b.w * 0.42, podH + upH * 0.52, b.cz + b.d * 0.24, 3.2, upH * 0.65, 5.2);
        } else if (b.variant === 2) {
          fn('box', b.cx + offX, h + 4.5, b.cz, b.w * 0.50, 4.2, b.d * 0.50);
        } else {
          fn('box', b.cx, 5.0, b.cz + b.d * 0.52, b.w * 0.62, 2.6, 5.5);
        }
        return;
      }

      if (b.type === 'office' && b.variant === 2) {
        const wingW = b.w * 0.36;
        const offX = b.w * 0.28;
        fn('box', b.cx - offX, h * 0.5, b.cz, wingW, h, b.d);
        fn('box', b.cx + offX, h * 0.5, b.cz, wingW, h, b.d);
        fn('box', b.cx, h * 0.58, b.cz, b.w * 0.36, 12, b.d * 0.58);
        fn('box', b.cx - offX, h + 1.2, b.cz, wingW + 2, 2.4, b.d + 2);
        fn('box', b.cx + offX, h + 1.2, b.cz, wingW + 2, 2.4, b.d + 2);
        return;
      }

      if (b.type === 'residential' && b.variant === 2) {
        const lowH = h * 0.58;
        const highW = b.w * 0.60;
        const offX = -b.w * 0.16;
        fn('box', b.cx, lowH * 0.5, b.cz, b.w, lowH, b.d);
        fn('box', b.cx + offX, h * 0.5, b.cz, highW, h, b.d * 0.82);
        fn('box', b.cx + offX, h + 1.2, b.cz, highW + 1.6, 2.2, b.d * 0.84);
        fn('box', b.cx + b.w * 0.22, lowH + 2.5, b.cz, 9, 4, 8);
        return;
      }

      // Standard tower massing + roof parapet + extra rooftop architecture
      fn('box', b.cx, h * 0.5, b.cz, b.w, h, b.d);
      fn('box', b.cx, h + 1.2, b.cz, b.w + 2, 2.4, b.d + 2);
      if (b.type === 'skyscraper') {
        fn('box', b.cx, h + 6, b.cz, b.w * 0.52, 8, b.d * 0.52);
        fn('cyl', b.cx, h + 19, b.cz, 2.5, 20, 2.5);
        fn('sphere', b.cx, h + 29, b.cz, 4.2, 4.2, 4.2);
      } else if (b.type === 'residential' && b.variant === 1) {
        fn('pyr', b.cx, h + 2.4, b.cz, b.w + 1, 9, b.d + 1);
        fn('box', b.cx + b.w * 0.24, h + 9, b.cz - b.d * 0.18, 5, 7, 5);
      } else if (b.type === 'office' && b.variant === 1) {
        const hr = Math.min(b.w, b.d);
        fn('cyl', b.cx, h + 2.8, b.cz, hr * 0.52, 1.6, hr * 0.52);
        fn('cyl', b.cx, h + 3.8, b.cz, hr * 0.34, 0.8, hr * 0.34);
      } else {
        fn('box', b.cx - b.w * 0.18, h + 4, b.cz - b.d * 0.15, 10, 4, 8);
        if (b.type === 'office') {
          fn('box', b.cx + b.w * 0.16, h + 3.2, b.cz + b.d * 0.16, 8, 2.6, 8);
          fn('box', b.cx, 5.2, b.cz + b.d * 0.51, b.w * 0.48, 2.6, 5);
        } else {
          fn('cyl', b.cx + b.w * 0.20, h + 6.5, b.cz + b.d * 0.18, 4.4, 7.2, 4.4);
        }
      }
    }

    _solidSupportAt(x, z, radius, kind, cx, cy, cz, sx, sy, sz) {
      if (kind === 'box') {
        const hx = sx * 0.5, hz = sz * 0.5;
        const clX = Math.max(cx - hx, Math.min(x, cx + hx));
        const clZ = Math.max(cz - hz, Math.min(z, cz + hz));
        const dx = x - clX, dz = z - clZ;
        if (dx * dx + dz * dz >= radius * radius) return null;
        return cy + sy * 0.5;
      }
      if (kind === 'cyl') {
        const rx = sx * 0.5, rz = sz * 0.5;
        const dx = x - cx, dz = z - cz;
        const erx = rx + radius, erz = rz + radius;
        if ((dx * dx) / (erx * erx) + (dz * dz) / (erz * erz) >= 1) return null;
        return cy + sy * 0.5;
      }
      if (kind === 'sphere') {
        const rx = sx * 0.5, ry = sy * 0.5, rz = sz * 0.5;
        const dx = x - cx, dz = z - cz;
        const erx = rx + radius, erz = rz + radius;
        if ((dx * dx) / (erx * erx) + (dz * dz) / (erz * erz) >= 1) return null;
        const u = Math.max(0, Math.min(1, Math.hypot(dx / rx, dz / rz) - radius / Math.max(1, Math.min(rx, rz))));
        return cy + ry * Math.sqrt(Math.max(0, 1 - u * u));
      }
      if (kind === 'pyr') {
        const hx = sx * 0.5, hz = sz * 0.5;
        const dxF = Math.max(0, Math.abs(x - cx) - radius);
        const dzF = Math.max(0, Math.abs(z - cz) - radius);
        if (dxF > hx || dzF > hz) return null;
        const m = Math.max(dxF / hx, dzF / hz);
        return cy + sy * (1 - m);
      }
      return null;
    }

    _pushCircleOutOfSolid(nx, nz, radius, feet, prevFeet, kind, cx, cy, cz, sx, sy, sz) {
      const minY = kind === 'pyr' ? cy : cy - sy * 0.5;
      const maxY = kind === 'pyr' ? cy + sy : cy + sy * 0.5;
      if (feet + 1.85 <= minY + 0.05) return null;

      if (kind === 'box') {
        if (feet >= maxY - 0.16 || prevFeet >= maxY - 0.05) return null;
        const clear = this._pushCircleOutOfAabb(nx, nz, radius, cx - sx * 0.5, cz - sz * 0.5, cx + sx * 0.5, cz + sz * 0.5);
        return clear.hit ? clear : null;
      }

      if (kind === 'cyl') {
        if (feet >= maxY - 0.16 || prevFeet >= maxY - 0.05) return null;
        const rx = sx * 0.5, rz = sz * 0.5;
        const dx = nx - cx, dz = nz - cz;
        const erx = rx + radius, erz = rz + radius;
        const q = (dx * dx) / (erx * erx) + (dz * dz) / (erz * erz);
        if (q >= 1) return null;
        const d = Math.hypot(dx / erx, dz / erz);
        if (d > 1e-5) {
          const inv = 1 / d;
          return { x: cx + dx * inv, z: cz + dz * inv, hit: true };
        }
        return { x: cx + erx, z: nz, hit: true };
      }

      if (kind === 'sphere') {
        if (feet >= maxY - 0.12 || prevFeet >= maxY - 0.05) return null;
        const rx = sx * 0.5, ry = sy * 0.5, rz = sz * 0.5;
        const dx = nx - cx, dz = nz - cz;
        const erx = rx + radius, erz = rz + radius;
        const q = (dx * dx) / (erx * erx) + (dz * dz) / (erz * erz);
        if (q >= 1) return null;
        if (feet >= cy - 0.25) {
          const surf = this._solidSupportAt(nx, nz, radius, kind, cx, cy, cz, sx, sy, sz);
          if (surf !== null && feet >= surf - 0.85) return null;
        }
        const d = Math.hypot(dx / erx, dz / erz);
        if (d > 1e-5) {
          const inv = 1 / d;
          return { x: cx + dx * inv, z: cz + dz * inv, hit: true };
        }
        return { x: cx + erx, z: nz, hit: true };
      }

      if (kind === 'pyr') {
        if (feet >= maxY - 0.12 || prevFeet >= maxY - 0.05) return null;
        const surf = this._solidSupportAt(nx, nz, radius, kind, cx, cy, cz, sx, sy, sz);
        if (surf !== null && feet >= surf - 0.85) return null;
        const clear = this._pushCircleOutOfAabb(nx, nz, radius, cx - sx * 0.5, cz - sz * 0.5, cx + sx * 0.5, cz + sz * 0.5);
        return clear.hit ? clear : null;
      }

      return null;
    }

    resolveHumanoidBuildingCollision(x, z, radius, feetY, prevFeetY) {
      let nx = x;
      let nz = z;
      const feet = feetY ?? 0;
      const prevFeet = prevFeetY ?? feet;
      const pad = radius + 4.5;
      for (let pass = 0; pass < 3; pass++) {
        const c0 = MathUtil.clamp(Math.floor((nx - pad) / this.cellSize), 0, this.gridCols - 1);
        const c1 = MathUtil.clamp(Math.floor((nx + pad) / this.cellSize), 0, this.gridCols - 1);
        const r0 = MathUtil.clamp(Math.floor((nz - pad) / this.cellSize), 0, this.gridRows - 1);
        const r1 = MathUtil.clamp(Math.floor((nz + pad) / this.cellSize), 0, this.gridRows - 1);
        const qId = ++this._queryStamp;
        let pushed = false;
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const list = this.grid[r * this.gridCols + c];
            for (let i = 0; i < list.length; i++) {
              const b = list[i];
              if (b.destroyed || b._qId === qId) continue;
              b._qId = qId;
              if (nx + pad < b.x || nx - pad > b.x + b.w || nz + pad < b.z || nz - pad > b.z + b.d) continue;
              this._forEachBuildingSolid(b, (kind, cx, cy, cz, sx, sy, sz) => {
                const res = this._pushCircleOutOfSolid(nx, nz, radius, feet, prevFeet, kind, cx, cy, cz, sx, sy, sz);
                if (res && res.hit) {
                  nx = res.x;
                  nz = res.z;
                  pushed = true;
                }
              });
            }
          }
        }
        if (!pushed) break;
      }
      return { x: nx, z: nz };
    }

    resolveCircleCollision(x, z, radius) {
      let nx = x;
      let nz = z;
      for (let pass = 0; pass < 3; pass++) {
        const c0 = MathUtil.clamp(Math.floor((nx - radius) / this.cellSize), 0, this.gridCols - 1);
        const c1 = MathUtil.clamp(Math.floor((nx + radius) / this.cellSize), 0, this.gridCols - 1);
        const r0 = MathUtil.clamp(Math.floor((nz - radius) / this.cellSize), 0, this.gridRows - 1);
        const r1 = MathUtil.clamp(Math.floor((nz + radius) / this.cellSize), 0, this.gridRows - 1);
        let pushed = false;
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const list = this.grid[r * this.gridCols + c];
            for (let i = 0; i < list.length; i++) {
              const b = list[i];
              if (b.destroyed) continue;
              const closestX = Math.max(b.x, Math.min(nx, b.x + b.w));
              const closestZ = Math.max(b.z, Math.min(nz, b.z + b.d));
              const dx = nx - closestX;
              const dz = nz - closestZ;
              const distSq = dx * dx + dz * dz;
              if (distSq >= radius * radius) continue;
              if (distSq > 1e-8) {
                const dist = Math.sqrt(distSq);
                const overlap = radius - dist;
                nx += (dx / dist) * overlap;
                nz += (dz / dist) * overlap;
              } else {
                const left = Math.abs(nx - b.x);
                const right = Math.abs(b.x + b.w - nx);
                const top = Math.abs(nz - b.z);
                const bottom = Math.abs(b.z + b.d - nz);
                const m = Math.min(left, right, top, bottom);
                if (m === left) nx = b.x - radius;
                else if (m === right) nx = b.x + b.w + radius;
                else if (m === top) nz = b.z - radius;
                else nz = b.z + b.d + radius;
              }
              pushed = true;
            }
          }
        }
        if (!pushed) break;
      }
      return { x: nx, z: nz };
    }

    getStreetGroundY(x, z) {
      let y = 0;
      for (let i = 0; i < this.roads.length; i++) {
        const r = this.roads[i];
        if (x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.d) y = Math.max(y, 0.4);
      }
      for (let i = 0; i < this.parks.length; i++) {
        const p = this.parks[i];
        if (x >= p.x && x <= p.x + p.w && z >= p.z && z <= p.z + p.d) y = Math.max(y, 0.7);
      }
      if (this.streetPropGrid.length) {
        const c0 = MathUtil.clamp(Math.floor((x - 3) / this.cellSize), 0, this.gridCols - 1);
        const c1 = MathUtil.clamp(Math.floor((x + 3) / this.cellSize), 0, this.gridCols - 1);
        const r0 = MathUtil.clamp(Math.floor((z - 3) / this.cellSize), 0, this.gridRows - 1);
        const r1 = MathUtil.clamp(Math.floor((z + 3) / this.cellSize), 0, this.gridRows - 1);
        for (let row = r0; row <= r1; row++) {
          for (let col = c0; col <= c1; col++) {
            const list = this.streetPropGrid[row * this.gridCols + col] || [];
            for (let i = 0; i < list.length; i++) {
              const p = list[i];
              if (p.kind !== 'path') continue;
              const hw = (p.w || 4) * 0.5;
              const hd = (p.d || 40) * 0.5;
              if (Math.abs(x - p.x) <= hw && Math.abs(z - p.z) <= hd) y = Math.max(y, 0.76);
            }
          }
        }
      }
      return y;
    }

    _pushCircleOutOfAabb(x, z, radius, minX, minZ, maxX, maxZ) {
      const closestX = Math.max(minX, Math.min(x, maxX));
      const closestZ = Math.max(minZ, Math.min(z, maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq >= radius * radius) return { x, z, hit: false };
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        return { x: x + (dx / dist) * overlap, z: z + (dz / dist) * overlap, hit: true };
      }
      const left = Math.abs(x - minX);
      const right = Math.abs(maxX - x);
      const top = Math.abs(z - minZ);
      const bottom = Math.abs(maxZ - z);
      const m = Math.min(left, right, top, bottom);
      if (m === left) return { x: minX - radius, z, hit: true };
      if (m === right) return { x: maxX + radius, z, hit: true };
      if (m === top) return { x, z: minZ - radius, hit: true };
      return { x, z: maxZ + radius, hit: true };
    }

    _carAabb(p) {
      const c = Math.abs(Math.cos(p.yaw || 0));
      const s = Math.abs(Math.sin(p.yaw || 0));
      const hx = 0.5 * (2.28 * c + 4.62 * s);
      const hz = 0.5 * (2.28 * s + 4.62 * c);
      return { minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz, top: 1.72 };
    }

    _chunkAabb(c) {
      const rot = c.rot || 0;
      const cs = Math.abs(Math.cos(rot));
      const sn = Math.abs(Math.sin(rot));
      const hx = 0.5 * (c.sx * cs + c.sz * sn);
      const hz = 0.5 * (c.sx * sn + c.sz * cs);
      return { minX: c.x - hx, maxX: c.x + hx, minZ: c.z - hz, maxZ: c.z + hz, top: c.sy };
    }

    _forEachHumanoidObstacle(x, z, radius, fn) {
      const pad = radius + 1.2;
      if (this.cars.length) {
        for (let i = 0; i < this.cars.length; i++) {
          const car = this.cars[i];
          if (!car.alive) continue;
          if (Math.abs(car.x - x) > pad + 4 || Math.abs(car.z - z) > pad + 4) continue;
          fn(this._carAabb(car));
        }
      }
      const c0 = MathUtil.clamp(Math.floor((x - pad - 40) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((x + pad + 40) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((z - pad - 40) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((z + pad + 40) / this.cellSize), 0, this.gridRows - 1);
      const qId = ++this._queryStamp;
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const list = this.rubbleGrid[row * this.gridCols + col];
          for (let i = 0; i < list.length; i++) {
            const rb = list[i];
            if (rb._qId === qId) continue;
            rb._qId = qId;
            fn({
              minX: rb.cx - rb.w * 0.5,
              maxX: rb.cx + rb.w * 0.5,
              minZ: rb.cz - rb.d * 0.5,
              maxZ: rb.cz + rb.d * 0.5,
              top: rb.molten ? 1.1 : 1.0
            });
            for (let j = 0; j < rb.chunks.length; j++) fn(this._chunkAabb(rb.chunks[j]));
          }
        }
      }
    }

    resolveHumanoidObstacles(x, z, radius, feetY, stepHeight = 0.48) {
      let nx = x;
      let nz = z;
      for (let pass = 0; pass < 3; pass++) {
        let pushed = false;
        this._forEachHumanoidObstacle(nx, nz, radius, (box) => {
          if (feetY >= box.top - stepHeight) return;
          const clear = this._pushCircleOutOfAabb(nx, nz, radius, box.minX, box.minZ, box.maxX, box.maxZ);
          if (clear.hit) {
            nx = clear.x;
            nz = clear.z;
            pushed = true;
          }
        });
        if (!pushed) break;
      }
      return { x: nx, z: nz };
    }

    getHumanoidSupportY(x, z, radius, feetY, prevFeetY) {
      let support = this.getStreetGroundY(x, z);
      const checkFeet = Math.max(feetY ?? 0, prevFeetY ?? (feetY ?? 0));
      this._forEachHumanoidObstacle(x, z, radius, (box) => {
        if (x + radius < box.minX || x - radius > box.maxX || z + radius < box.minZ || z - radius > box.maxZ) return;
        if (checkFeet >= box.top - 0.25) support = Math.max(support, box.top);
      });
      const pad = radius + 4.5;
      const c0 = MathUtil.clamp(Math.floor((x - pad) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((x + pad) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((z - pad) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((z + pad) / this.cellSize), 0, this.gridRows - 1);
      const qId = ++this._queryStamp;
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const list = this.grid[r * this.gridCols + c];
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (b.destroyed || b._qId === qId) continue;
            b._qId = qId;
            if (x + pad < b.x || x - pad > b.x + b.w || z + pad < b.z || z - pad > b.z + b.d) continue;
            this._forEachBuildingSolid(b, (kind, cx, cy, cz, sx, sy, sz) => {
              const top = this._solidSupportAt(x, z, radius, kind, cx, cy, cz, sx, sy, sz);
              if (top === null) return;
              const snapTol = (kind === 'sphere' || kind === 'pyr') ? 0.90 : 0.65;
              if (checkFeet >= top - snapTol) support = Math.max(support, top);
            });
          }
        }
      }
      return support;
    }

    _raycastSolidBuilding(b, ox, oy, oz, dx, dy, dz) {
      let bestT = 1e9;
      let hitPart = null;
      this._forEachBuildingSolid(b, (kind, cx, cy, cz, sx, sy, sz) => {
        const minY = kind === 'pyr' ? cy : cy - sy * 0.5;
        const maxY = kind === 'pyr' ? cy + sy : cy + sy * 0.5;
        const t = MathUtil.rayIntersectsBox3D(
          ox, oy, oz, dx, dy, dz,
          cx - sx * 0.5, minY, cz - sz * 0.5, cx + sx * 0.5, maxY, cz + sz * 0.5
        );
        if (t >= 0 && t < bestT) {
          bestT = t;
          hitPart = { minX: cx - sx * 0.5, minY, minZ: cz - sz * 0.5, maxX: cx + sx * 0.5, maxY, maxZ: cz + sz * 0.5 };
        }
      });
      return bestT < 1e9 ? { t: bestT, part: hitPart } : null;
    }

    raycastBuildings(ox, oy, oz, dx, dy, dz, maxDist = 2600) {
      const ex = ox + dx * maxDist;
      const ez = oz + dz * maxDist;
      const minX = Math.min(ox, ex);
      const maxX = Math.max(ox, ex);
      const minZ = Math.min(oz, ez);
      const maxZ = Math.max(oz, ez);
      const c0 = MathUtil.clamp(Math.floor(minX / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor(maxX / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor(minZ / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor(maxZ / this.cellSize), 0, this.gridRows - 1);

      const qId = ++this._queryStamp;
      let bestT = 1e9;
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const list = this.grid[r * this.gridCols + c];
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (b.destroyed || b._qId === qId) continue;
            b._qId = qId;
            const broadT = MathUtil.rayIntersectsBox3D(
              ox, oy, oz, dx, dy, dz,
              b.x - 4.5, 0, b.z - 4.5, b.x + b.w + 4.5, b.curHeight + 36, b.z + b.d + 4.5
            );
            if (broadT < 0 || broadT >= bestT) continue;
            const hit = this._raycastSolidBuilding(b, ox, oy, oz, dx, dy, dz);
            if (hit && hit.t < bestT) bestT = hit.t;
          }
        }
      }
      return bestT;
    }

    raycastBuildingHit(ox, oy, oz, dx, dy, dz, maxDist = 2600) {
      const ex = ox + dx * maxDist;
      const ez = oz + dz * maxDist;
      const minX = Math.min(ox, ex);
      const maxX = Math.max(ox, ex);
      const minZ = Math.min(oz, ez);
      const maxZ = Math.max(oz, ez);
      const c0 = MathUtil.clamp(Math.floor(minX / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor(maxX / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor(minZ / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor(maxZ / this.cellSize), 0, this.gridRows - 1);

      const qId = ++this._queryStamp;
      let bestT = 1e9;
      let best = null;
      let bestPart = null;
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const list = this.grid[r * this.gridCols + c];
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (b.destroyed || b._qId === qId) continue;
            b._qId = qId;
            const broadT = MathUtil.rayIntersectsBox3D(
              ox, oy, oz, dx, dy, dz,
              b.x - 4.5, 0, b.z - 4.5, b.x + b.w + 4.5, b.curHeight + 36, b.z + b.d + 4.5
            );
            if (broadT < 0 || broadT >= bestT) continue;
            const hit = this._raycastSolidBuilding(b, ox, oy, oz, dx, dy, dz);
            if (hit && hit.t < bestT) {
              bestT = hit.t;
              best = b;
              bestPart = hit.part;
            }
          }
        }
      }
      if (!best) return null;
      const x = ox + dx * bestT;
      const y = oy + dy * bestT;
      const z = oz + dz * bestT;
      const face = this.buildingFaceNormal(best, x, y, z, bestPart);
      return { t: bestT, building: best, x, y, z, nx: face.nx, ny: face.ny, nz: face.nz };
    }

    buildingFaceNormal(b, x, y, z, box = null) {
      const minX = box ? box.minX : b.x;
      const maxX = box ? box.maxX : b.x + b.w;
      const minZ = box ? box.minZ : b.z;
      const maxZ = box ? box.maxZ : b.z + b.d;
      const maxY = box ? box.maxY : b.curHeight;
      const dx0 = Math.abs(x - minX);
      const dx1 = Math.abs(x - maxX);
      const dz0 = Math.abs(z - minZ);
      const dz1 = Math.abs(z - maxZ);
      const dy1 = Math.abs(y - maxY);
      let best = dx0;
      let nx = -1, ny = 0, nz = 0;
      if (dx1 < best) { best = dx1; nx = 1; ny = 0; nz = 0; }
      if (dz0 < best) { best = dz0; nx = 0; ny = 0; nz = -1; }
      if (dz1 < best) { best = dz1; nx = 0; ny = 0; nz = 1; }
      if (dy1 < best) { nx = 0; ny = 1; nz = 0; }
      return { nx, ny, nz };
    }

    snapToBuildingFace(b, x, y, z) {
      const face = this.buildingFaceNormal(b, x, y, z);
      let mx = x;
      let my = Math.max(0.08, Math.min(b.curHeight - 0.04, y));
      let mz = z;
      if (face.ny > 0.5) {
        my = b.curHeight;
        mx = Math.max(b.x + 0.06, Math.min(b.x + b.w - 0.06, x));
        mz = Math.max(b.z + 0.06, Math.min(b.z + b.d - 0.06, z));
      } else if (Math.abs(face.nx) > 0.5) {
        mx = face.nx < 0 ? b.x : b.x + b.w;
        mz = Math.max(b.z + 0.06, Math.min(b.z + b.d - 0.06, z));
      } else {
        mz = face.nz < 0 ? b.z : b.z + b.d;
        mx = Math.max(b.x + 0.06, Math.min(b.x + b.w - 0.06, x));
      }
      return { x: mx, y: my, z: mz, nx: face.nx, ny: face.ny, nz: face.nz };
    }

    getSpawnPoint() {
      const spawnPark = this.parks.find((p) => p.isSpawn);
      if (spawnPark) {
        return { x: spawnPark.x + spawnPark.w * 0.5, z: spawnPark.z + spawnPark.d * 0.5 };
      }
      return { x: this.width * 0.5, z: (this.depth - this.bayDepth) * 0.5 };
    }

    getDestructionPercent() {
      if (this.totalBuildings === 0) return 0;
      return Math.round((this.destroyedBuildings / this.totalBuildings) * 100);
    }

    getCurrentHeight(b) {
      return b.curHeight;
    }

    damageBuilding(building, amount, vfx) {
      if (building.destroyed || amount <= 0) return false;
      building.hp = Math.max(0, building.hp - amount);
      const ratio = building.hp / Math.max(1, building.maxHp);
      // Keep the shell standing through early hits; only shear the top once the structure is badly wrecked.
      building.curHeight = ratio >= 0.52
        ? building.height
        : building.height * (0.68 + 0.32 * (ratio / 0.52));
      if (!building.inDamagedList) {
        building.inDamagedList = true;
        this.damagedBuildings.push(building);
      }

      if (vfx.sfx) vfx.sfx.playBuildingHit();
      vfx.spawnRubbleBurst(building.cx, building.curHeight * 0.65, building.cz, Math.min(8, Math.ceil(amount / 14)));

      if (building.hp <= 0) {
        this._destroyBuilding(building, vfx);
        return true;
      }
      return false;
    }

    _destroyBuilding(building, vfx) {
      building.destroyed = true;
      this.destroyedBuildings += 1;
      this.score += building.score;

      const scale = building.type === 'stadium' ? 1.95 : (building.type === 'skyscraper' || building.type === 'landmark') ? 1.45 : building.type === 'powerplant' ? 1.75 : 1.0;
      vfx.spawnExplosion(building.cx, building.height * 0.4, building.cz, scale);
      vfx.spawnFloatingText(building.cx, building.height * 0.6 + 18, building.cz, `+${building.score}`, '#ffd166');

      const chunks = new Array(6);
      for (let i = 0; i < 6; i++) {
        chunks[i] = {
          x: building.cx + (Math.random() - 0.5) * building.w * 0.75,
          z: building.cz + (Math.random() - 0.5) * building.d * 0.75,
          sx: 8 + Math.random() * 12,
          sy: 4 + Math.random() * 7,
          sz: 8 + Math.random() * 12,
          rot: Math.random() * Math.PI,
          c: i % 2 === 0 ? 0.24 : 0.16
        };
      }
      const wasMolten = Boolean(building.moltenCuts && building.moltenCuts.length > 0);
      const rb = {
        cx: building.cx,
        cz: building.cz,
        w: building.w,
        d: building.d,
        molten: wasMolten,
        moltenHeat: wasMolten ? 1.0 : 0,
        chunks
      };
      this.rubble.push(rb);
      this._insertRubble(rb);

      if (building.explosive) {
        vfx.spawnFloatingText(building.cx, building.height + 28, building.cz, 'REACTOR BLAST!', '#ff6b35');
        const c0 = MathUtil.clamp(Math.floor((building.cx - 175) / this.cellSize), 0, this.gridCols - 1);
        const c1 = MathUtil.clamp(Math.floor((building.cx + 175) / this.cellSize), 0, this.gridCols - 1);
        const r0 = MathUtil.clamp(Math.floor((building.cz - 175) / this.cellSize), 0, this.gridRows - 1);
        const r1 = MathUtil.clamp(Math.floor((building.cz + 175) / this.cellSize), 0, this.gridRows - 1);
        const qId = ++this._queryStamp;
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const list = this.grid[r * this.gridCols + c];
            for (let i = 0; i < list.length; i++) {
              const other = list[i];
              if (other.destroyed || other === building || other._qId === qId) continue;
              other._qId = qId;
              const d = MathUtil.dist2D(building.cx, building.cz, other.cx, other.cz);
              if (d <= 160) {
                const chainDmg = Math.round(115 * (1 - d / 175));
                this.damageBuilding(other, chainDmg, vfx);
              }
            }
          }
        }
      }
    }

    damageInBeam3D(ax, ay, az, bx, by, bz, radius, dmg, vfx) {
      let hits = 0;
      const pad = radius + 12;
      const c0 = MathUtil.clamp(Math.floor((Math.min(ax, bx) - pad) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((Math.max(ax, bx) + pad) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((Math.min(az, bz) - pad) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((Math.max(az, bz) + pad) / this.cellSize), 0, this.gridRows - 1);
      const qId = ++this._queryStamp;

      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const bList = this.grid[r * this.gridCols + c];
          for (let i = 0; i < bList.length; i++) {
            const b = bList[i];
            if (b.destroyed || b._qId === qId) continue;
            b._qId = qId;
            const h = this.getCurrentHeight(b);
            if (MathUtil.segmentIntersectsBox3D(ax, ay, az, bx, by, bz, b.x, 0, b.z, b.x + b.w, h, b.z + b.d, radius)) {
              this.damageBuilding(b, dmg, vfx);
              hits++;
            }
          }
          const tList = this.treeGrid[r * this.gridCols + c];
          for (let i = 0; i < tList.length; i++) {
            const t = tList[i];
            if (!t.alive) continue;
            if (MathUtil.pointToSegmentDist3D(t.x, t.h * 0.5, t.z, ax, ay, az, bx, by, bz) <= radius + t.r) {
              t.alive = false;
              vfx.spawnRubbleBurst(t.x, 8, t.z, 4, 0.35, 0.25, 0.18);
            }
          }
        }
      }
      return hits;
    }

    /**
     * Carve glowing melted molten laser scars into every building Shin Godzilla's purple
     * Photon Thermal Ray slices through or grazes over (facade cuts & rooftop trenches).
     */
    carveMoltenScar3D(ax, ay, az, bx, by, bz, radius, dt, vfx) {
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      const pad = radius * 0.65;
      const c0 = MathUtil.clamp(Math.floor((Math.min(ax, bx) - pad - 16) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((Math.max(ax, bx) + pad + 16) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((Math.min(az, bz) - pad - 16) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((Math.max(az, bz) + pad + 16) / this.cellSize), 0, this.gridRows - 1);
      const qId = ++this._queryStamp;
      let carved = 0;

      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const bList = this.grid[r * this.gridCols + c];
          for (let i = 0; i < bList.length; i++) {
            const b = bList[i];
            if (b.destroyed || b._qId === qId) continue;
            b._qId = qId;
            const h = this.getCurrentHeight(b);

            // Exact 3D ray-vs-AABB slab interval [tMin, tMax] clipped to beam segment [0, 1]
            let tMin = 0.0;
            let tMax = 1.0;
            const minX = b.x - pad, maxX = b.x + b.w + pad;
            const minY = -2,        maxY = h + pad;
            const minZ = b.z - pad, maxZ = b.z + b.d + pad;

            if (Math.abs(dx) < 1e-6) {
              if (ax < minX || ax > maxX) continue;
            } else {
              let t1 = (minX - ax) / dx, t2 = (maxX - ax) / dx;
              if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
              if (t1 > tMin) tMin = t1;
              if (t2 < tMax) tMax = t2;
              if (tMin > tMax) continue;
            }
            if (Math.abs(dy) < 1e-6) {
              if (ay < minY || ay > maxY) continue;
            } else {
              let t1 = (minY - ay) / dy, t2 = (maxY - ay) / dy;
              if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
              if (t1 > tMin) tMin = t1;
              if (t2 < tMax) tMax = t2;
              if (tMin > tMax) continue;
            }
            if (Math.abs(dz) < 1e-6) {
              if (az < minZ || az > maxZ) continue;
            } else {
              let t1 = (minZ - az) / dz, t2 = (maxZ - az) / dz;
              if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
              if (t1 > tMin) tMin = t1;
              if (t2 < tMax) tMax = t2;
              if (tMin > tMax) continue;
            }

            const p0x = MathUtil.clamp(ax + dx * tMin, b.x, b.x + b.w);
            const p0y = ay + dy * tMin;
            const p0z = MathUtil.clamp(az + dz * tMin, b.z, b.z + b.d);
            const p1x = MathUtil.clamp(ax + dx * tMax, b.x, b.x + b.w);
            const p1y = ay + dy * tMax;
            const p1z = MathUtil.clamp(az + dz * tMax, b.z, b.z + b.d);

            const midY = (p0y + p1y) * 0.5;
            const isRoof = midY >= h - 6;
            const yFrac = MathUtil.clamp(midY / Math.max(12, h), 0.10, 0.92);
            const horizSpan = Math.max(12, Math.hypot(p1x - p0x, p1z - p0z));
            const cutPitch = MathUtil.clamp((p1y - p0y) / horizSpan, -0.35, 0.35);

            if (!b.moltenCuts) b.moltenCuts = [];
            let existing = null;
            for (let k = 0; k < b.moltenCuts.length; k++) {
              const mc = b.moltenCuts[k];
              if (mc.isRoof === isRoof && (isRoof || Math.abs(mc.yFrac - yFrac) * h < 16)) {
                existing = mc;
                break;
              }
            }

            if (existing) {
              existing.heat = 1.0;
              existing.width = Math.min(5.8, existing.width + dt * 2.8);
              existing.yFrac = existing.yFrac * 0.8 + yFrac * 0.2;
              existing.p0x = p0x; existing.p0z = p0z;
              existing.p1x = p1x; existing.p1z = p1z;
            } else {
              if (b.moltenCuts.length >= 3) b.moltenCuts.shift();
              b.moltenCuts.push({
                isRoof,
                yFrac,
                heat: 1.0,
                width: 3.0,
                pitch: cutPitch,
                p0x, p0z,
                p1x, p1z,
                emberTimer: 0.08
              });
            }

            if (!b.inDamagedList) {
              b.inDamagedList = true;
              this.damagedBuildings.push(b);
            }

            // Dripping molten orange-gold slag sparks falling down the freshly sliced facade
            if (vfx && Math.random() < 0.55) {
              const sY = isRoof ? h + 1.5 : MathUtil.clamp(midY, 6, h - 2);
              const pickExit = Math.random() < 0.5;
              const sx = pickExit ? p0x : p1x;
              const sz = pickExit ? p0z : p1z;
              vfx.spawnParticle({
                x: sx + (Math.random() - 0.5) * 8,
                y: sY,
                z: sz + (Math.random() - 0.5) * 8,
                vx: (Math.random() - 0.5) * 75,
                vy: 25 + Math.random() * 55,
                vz: (Math.random() - 0.5) * 75,
                gravity: 320,
                size: 4.2 + Math.random() * 3.8,
                endSize: 1.0,
                r: 1.0,
                g: 0.46 + Math.random() * 0.34,
                b: 0.08,
                a: 0.96,
                emissive: 1.0,
                life: 0.42 + Math.random() * 0.26
              });
            }
            carved++;
          }
        }
      }
      return carved;
    }

    damageInCone3D(ox, oy, oz, yaw, halfConeRad, range, verticalReach, damage, vfx, outHits = null) {
      let hits = 0;
      const pad = range + 140;
      const c0 = MathUtil.clamp(Math.floor((ox - pad) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((ox + pad) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((oz - pad) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((oz + pad) / this.cellSize), 0, this.gridRows - 1);
      const qId = ++this._queryStamp;

      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const bList = this.grid[r * this.gridCols + c];
          for (let i = 0; i < bList.length; i++) {
            const b = bList[i];
            if (b.destroyed || b._qId === qId) continue;
            b._qId = qId;
            const h = this.getCurrentHeight(b);
            if (oy > h + verticalReach) continue;

            const rectR = Math.hypot(b.w * 0.5, b.d * 0.5);
            const dist = MathUtil.dist2D(ox, oz, b.cx, b.cz);
            if (dist > range + rectR * 0.75) continue;

            if (dist < rectR * 0.65 || MathUtil.angleDiff(yaw, Math.atan2(b.cx - ox, b.cz - oz)) <= halfConeRad + 0.18) {
              this.damageBuilding(b, damage, vfx);
              if (outHits) outHits.push(b);
              hits++;
            }
          }
          const tList = this.treeGrid[r * this.gridCols + c];
          for (let i = 0; i < tList.length; i++) {
            const t = tList[i];
            if (!t.alive || oy > t.h + verticalReach) continue;
            const dist = MathUtil.dist2D(ox, oz, t.x, t.z);
            if (dist <= range && MathUtil.angleDiff(yaw, Math.atan2(t.x - ox, t.z - oz)) <= halfConeRad + 0.18) {
              t.alive = false;
              vfx.spawnRubbleBurst(t.x, 8, t.z, 4, 0.29, 0.49, 0.32);
            }
          }
        }
      }
      return hits;
    }

    damageAlongRay3D(ox, oz, dx, dz, maxDist, radius, damage, vfx, outHits = null) {
      const len = Math.hypot(dx, dz) || 1;
      const nx = dx / len;
      const nz = dz / len;
      let hits = 0;
      const cellSize = this.cellSize || 264;
      const step = Math.max(80, radius * 0.85);
      const qId = ++this._queryStamp;
      const radSq = radius * radius;

      for (let d = 0; d <= maxDist; d += step) {
        const sx = ox + nx * d;
        const sz = oz + nz * d;
        const pad = radius + 95;
        const c0 = MathUtil.clamp(Math.floor((sx - pad) / cellSize), 0, this.gridCols - 1);
        const c1 = MathUtil.clamp(Math.floor((sx + pad) / cellSize), 0, this.gridCols - 1);
        const r0 = MathUtil.clamp(Math.floor((sz - pad) / cellSize), 0, this.gridRows - 1);
        const r1 = MathUtil.clamp(Math.floor((sz + pad) / cellSize), 0, this.gridRows - 1);

        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const bList = this.grid[r * this.gridCols + c];
            for (let i = 0; i < bList.length; i++) {
              const b = bList[i];
              if (b.destroyed || b._qId === qId) continue;
              b._qId = qId;
              const rx = b.cx - ox;
              const rz = b.cz - oz;
              const proj = rx * nx + rz * nz;
              if (proj < -60 || proj > maxDist + 90) continue;
              const px = ox + nx * proj;
              const pz = oz + nz * proj;
              const closestX = Math.max(b.x, Math.min(px, b.x + b.w));
              const closestZ = Math.max(b.z, Math.min(pz, b.z + b.d));
              const distX = px - closestX;
              const distZ = pz - closestZ;
              if (distX * distX + distZ * distZ <= radSq) {
                this.damageBuilding(b, damage, vfx);
                if (outHits) outHits.push(b);
                hits++;
              }
            }
            const tList = this.treeGrid[r * this.gridCols + c];
            for (let i = 0; i < tList.length; i++) {
              const t = tList[i];
              if (!t.alive) continue;
              const rx = t.x - ox;
              const rz = t.z - oz;
              const proj = rx * nx + rz * nz;
              if (proj < 0 || proj > maxDist + 60) continue;
              const perpX = t.x - (ox + nx * proj);
              const perpZ = t.z - (oz + nz * proj);
              if (perpX * perpX + perpZ * perpZ <= (radius + (t.r || 12)) * (radius + (t.r || 12))) {
                t.alive = false;
                if (vfx) vfx.spawnRubbleBurst(t.x, 8, t.z, 4, 0.29, 0.49, 0.32);
              }
            }
          }
        }
      }
      return hits;
    }

    crushTreesCircle(cx, cy, cz, r, vfx) {
      const c0 = MathUtil.clamp(Math.floor((cx - r - 20) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((cx + r + 20) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((cz - r - 20) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((cz + r + 20) / this.cellSize), 0, this.gridRows - 1);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const list = this.treeGrid[row * this.gridCols + col];
          for (let i = 0; i < list.length; i++) {
            const t = list[i];
            if (!t.alive || cy > t.h + 8) continue;
            if (MathUtil.dist2D(cx, cz, t.x, t.z) <= r + t.r) {
              t.alive = false;
              vfx.spawnRubbleBurst(t.x, 8, t.z, 4, 0.29, 0.49, 0.32);
            }
          }
        }
      }
    }

    _explodeCar(car, vfx) {
      if (!car || !car.alive) return;
      car.alive = false;
      car.hp = 0;
      this._rememberCar(car);
      if (vfx) {
        if (typeof vfx.spawnCarExplosion === 'function') vfx.spawnCarExplosion(car.x, 0.85, car.z);
        else vfx.spawnExplosion(car.x, 1.1, car.z, 0.12);
      }
    }

    damageCar(car, amount, vfx) {
      if (!car || !car.alive || amount <= 0) return false;
      car.hp = Math.max(0, car.hp - amount);
      car.hitFlash = 0.12;
      this._rememberCar(car);
      if (car.hp <= 0) {
        this._explodeCar(car, vfx);
        return true;
      }
      return false;
    }

    findNearestCar(x, z, maxRange = 4.6) {
      let best = null;
      let bestD = maxRange;
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive) continue;
        const d = Math.hypot(car.x - x, car.z - z);
        if (d <= bestD) {
          bestD = d;
          best = car;
        }
      }
      return best;
    }

    pickupCar(car) {
      if (!car || !car.alive) return null;
      car.alive = false;
      car.hp = 0;
      this._rememberCar(car);
      return {
        x: car.x,
        y: 0.4,
        z: car.z,
        yaw: car.yaw,
        pitch: 0,
        roll: 0,
        hue: car.hue || 0,
        hp: Math.max(10, car.maxHp || 40),
        maxHp: car.maxHp || 40,
        alive: true,
        hitFlash: 0
      };
    }

    throwCar(car, vx, vy, vz) {
      if (!car) return;
      car.vx = vx;
      car.vy = vy;
      car.vz = vz;
      car.vPitch = 8.2 + Math.random() * 2.6;
      car.vRoll = (Math.random() < 0.5 ? -1 : 1) * (4.6 + Math.random() * 2.4);
      car.vYaw = (Math.random() - 0.5) * 2.8;
      car.alive = true;
      this.thrownCars.push(car);
    }

    updateThrownCars(dt, world) {
      if (!this.thrownCars || this.thrownCars.length === 0) return;
      const vfx = world ? world.vfx : null;
      const soldiers = world ? world.soldiers : null;
      for (let i = this.thrownCars.length - 1; i >= 0; i--) {
        const car = this.thrownCars[i];
        car.vy -= 21 * dt;
        car.x += car.vx * dt;
        car.y += car.vy * dt;
        car.z += car.vz * dt;
        car.pitch += (car.vPitch || 0) * dt;
        car.roll += (car.vRoll || 0) * dt;
        car.yaw += (car.vYaw || 0) * dt;

        let impact = false;
        const hitB = this.findBuildingAtCircle(car.x, car.z, 2.2);
        if (hitB) {
          const bH = this.getCurrentHeight(hitB);
          if (car.y <= bH + 1.4) {
            this.damageBuilding(hitB, 42, vfx);
            impact = true;
          }
        }
        if (!impact) {
          for (let j = 0; j < this.cars.length; j++) {
            const other = this.cars[j];
            if (!other.alive) continue;
            if (Math.hypot(other.x - car.x, other.z - car.z) <= 2.9 && car.y <= 2.6) {
              this.damageCar(other, 60, vfx);
              impact = true;
              break;
            }
          }
        }
        if (!impact && soldiers && typeof soldiers.findNearest === 'function') {
          const hitUnit = soldiers.findNearest(car.x, car.z, 2.8, false, true);
          if (hitUnit && car.y <= (hitUnit.height || 2.0) + 1.8) {
            impact = true;
          }
        }
        const groundY = typeof this.getStreetGroundY === 'function' ? this.getStreetGroundY(car.x, car.z) : 0;
        if (car.y <= groundY + 0.35) {
          car.y = groundY + 0.35;
          impact = true;
        }
        if (impact) {
          if (soldiers && typeof soldiers.damageInRadius === 'function') {
            soldiers.damageInRadius(car.x, Math.max(0.5, car.y), car.z, 7.2, 95, world, 16);
          }
          this._explodeCar(car, vfx);
          if (vfx) {
            vfx.addShake(2.8, 0.24);
            vfx.spawnShockwave(car.x, Math.max(0.2, car.y), car.z, 6.8, 1.0, 0.56, 0.16, 0.34);
          }
          this.thrownCars.splice(i, 1);
        }
      }
    }

    damageCarsInArc(x, z, yaw, range, arcRadians, amount, vfx) {
      let hits = 0;
      const half = (arcRadians ?? 1.1) * 0.5;
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive) continue;
        const dx = car.x - x;
        const dz = car.z - z;
        const dist = Math.hypot(dx, dz);
        if (dist > range + 2.1) continue;
        if (MathUtil.angleDiff(yaw, Math.atan2(dx, dz)) > half) continue;
        this.damageCar(car, amount, vfx);
        hits++;
      }
      return hits;
    }

    raycastCar(ox, oy, oz, dx, dy, dz, range) {
      let best = null;
      let bestT = range;
      const reach = range + 4;
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive) continue;
        if (Math.abs(car.x - ox) > reach || Math.abs(car.z - oz) > reach) continue;
        const box = this._carAabb(car);
        const minY = 0.35;
        const maxY = 1.74;
        let tmin = 0;
        let tmax = bestT;
        const axes = [
          [ox, dx, box.minX, box.maxX],
          [oy, dy, minY, maxY],
          [oz, dz, box.minZ, box.maxZ]
        ];
        let hit = true;
        for (let a = 0; a < 3; a++) {
          const o = axes[a][0], d = axes[a][1], mn = axes[a][2], mx = axes[a][3];
          if (Math.abs(d) < 1e-8) {
            if (o < mn || o > mx) { hit = false; break; }
            continue;
          }
          let t1 = (mn - o) / d;
          let t2 = (mx - o) / d;
          if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) { hit = false; break; }
        }
        if (!hit || tmin < 0.15 || tmin >= bestT) continue;
        bestT = tmin;
        best = car;
      }
      if (!best) return null;
      return { car: best, t: bestT, x: ox + dx * bestT, y: oy + dy * bestT, z: oz + dz * bestT };
    }

    destroyCarsInRadius(x, z, radius, vfx) {
      let hits = 0;
      const rSq = radius * radius;
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive) continue;
        const dx = car.x - x;
        const dz = car.z - z;
        if (dx * dx + dz * dz > rSq) continue;
        this._explodeCar(car, vfx);
        hits++;
      }
      return hits;
    }

    destroyCarsInCone(x, z, yaw, halfConeRad, range, vfx) {
      let hits = 0;
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive) continue;
        const dx = car.x - x;
        const dz = car.z - z;
        const d = Math.hypot(dx, dz);
        if (d > range + 2) continue;
        if (d > 28 && MathUtil.angleDiff(yaw, Math.atan2(dx, dz)) > halfConeRad + 0.22) continue;
        this._explodeCar(car, vfx);
        hits++;
      }
      return hits;
    }

    destroyCarsInBeam(ax, ay, az, bx, by, bz, radius, vfx) {
      let hits = 0;
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive) continue;
        if (MathUtil.pointToSegmentDist3D(car.x, 0.9, car.z, ax, ay, az, bx, by, bz) <= radius + 2.2) {
          this._explodeCar(car, vfx);
          hits++;
        }
      }
      return hits;
    }

    _updateCars(dt, vfx) {
      const landDepth = this.depth - this.bayDepth;
      const lanes = this.carLanes || [];
      const focusX = this._viewFocusX || 0;
      const focusZ = this._viewFocusZ || 0;
      let lanesDirty = false;
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive) continue;
        if (car.driver) continue;
        if (car.hitFlash > 0) car.hitFlash = Math.max(0, car.hitFlash - dt);
        if (car.avoidCooldown > 0) car.avoidCooldown = Math.max(0, car.avoidCooldown - dt);
        if (car.parked) {
          const nearParked = Math.abs(car.x - focusX) < 240 && Math.abs(car.z - focusZ) < 240;
          if (nearParked && car.hp < car.maxHp * 0.55 && vfx) {
            car.smokeTimer -= dt;
            if (car.smokeTimer <= 0) {
              car.smokeTimer = 0.16 + Math.random() * 0.14;
              const fiery = car.hp < car.maxHp * 0.28;
              vfx.spawnParticle({
                x: car.x + (Math.random() - 0.5) * 0.6,
                y: 1.25,
                z: car.z + (Math.random() - 0.5) * 0.6,
                vx: (Math.random() - 0.5) * 1.4,
                vy: 2.8 + Math.random() * 1.8,
                vz: (Math.random() - 0.5) * 1.4,
                size: fiery ? 0.62 : 0.48,
                endSize: fiery ? 1.35 : 1.15,
                r: fiery ? 1.0 : 0.32,
                g: fiery ? 0.42 : 0.32,
                b: fiery ? 0.16 : 0.32,
                a: 0.62,
                emissive: fiery ? 0.85 : 0,
                life: 0.72,
                drag: 0.96
              });
            }
          }
          continue;
        }
        const road = this.roads[car.roadId];
        if (!road) continue;
        let blocked = false;
        const laneCars = lanes[car.roadId * 2 + car.lane] || this.cars;
        for (let j = 0; j < laneCars.length; j++) {
          const other = laneCars[j];
          if (other === car || !other.alive) continue;
          const ahead = road.dir === 'v'
            ? (other.z - car.z) * car.dir
            : (other.x - car.x) * car.dir;
          if (ahead > 0.4 && ahead < 8.5) {
            blocked = true;
            break;
          }
        }

        // Look ahead for destroyed buildings, rubble, and blast craters; U-turn away if clear or stop before entering
        if (this.rubble.length > 0 || (vfx && ((vfx.decals && vfx.decals.length > 0) || (vfx.poisonPools && vfx.poisonPools.length > 0)))) {
          const fx = Math.sin(car.yaw);
          const fz = Math.cos(car.yaw);
          const inHazardNow = this.isDestroyedArea(car.x, car.z, 32, vfx);
          const hazardAhead =
            this.isDestroyedArea(car.x + fx * 16, car.z + fz * 16, 36, vfx) ||
            this.isDestroyedArea(car.x + fx * 30, car.z + fz * 30, 36, vfx);
          if (hazardAhead) {
            const newLane = 1 - car.lane;
            const oppX = road.dir === 'v' ? road.x + road.w * (newLane === 0 ? 0.32 : 0.68) : car.x;
            const oppZ = road.dir === 'v' ? car.z : road.z + road.d * (newLane === 0 ? 0.32 : 0.68);
            const backClear = !this.isDestroyedArea(oppX - fx * 24, oppZ - fz * 24, 34, vfx);
            if (car.avoidCooldown <= 0 && backClear && this._trafficSpotClear(car.roadId, newLane, oppX, oppZ)) {
              car.lane = newLane;
              car.dir = -car.dir;
              car.yaw = road.dir === 'v'
                ? (car.dir > 0 ? 0 : Math.PI)
                : (car.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
              car.x = oppX;
              car.z = oppZ;
              car.speed = Math.max(car.speed, 11.4);
              car.avoidCooldown = 2.0;
              lanesDirty = true;
            } else if (!inHazardNow) {
              blocked = true;
            }
          }
        }

        if (!blocked) {
          const step = car.speed * dt;
          car.x += Math.sin(car.yaw) * step;
          car.z += Math.cos(car.yaw) * step;
        }
        const bounds = this._localRoadBounds(road, focusX, focusZ, this._carSpawnRadius || 800, landDepth);
        if (road.dir === 'v') {
          const z0 = bounds ? bounds.min : 18;
          const z1 = bounds ? bounds.max : Math.min(road.d, landDepth - 12);
          if (car.z > z1) {
            if (!this.isDestroyedArea(car.x, z0, 36, vfx)) car.z = z0;
            else car.z = z1;
          }
          if (car.z < z0) {
            if (!this.isDestroyedArea(car.x, z1, 36, vfx)) car.z = z1;
            else car.z = z0;
          }
          if (Math.hypot(car.x - focusX, car.z - focusZ) > (this._carSpawnRadius || 800) + 40) {
            const clampedZ = MathUtil.clamp(focusZ, z0, z1);
            if (!this.isDestroyedArea(car.x, clampedZ, 36, vfx)) car.z = clampedZ;
          }
        } else {
          const x0 = bounds ? bounds.min : 18;
          const x1 = bounds ? bounds.max : this.width - 18;
          if (car.x > x1) {
            if (!this.isDestroyedArea(x0, car.z, 36, vfx)) car.x = x0;
            else car.x = x1;
          }
          if (car.x < x0) {
            if (!this.isDestroyedArea(x1, car.z, 36, vfx)) car.x = x1;
            else car.x = x0;
          }
          if (Math.hypot(car.x - focusX, car.z - focusZ) > (this._carSpawnRadius || 800) + 40) {
            const clampedX = MathUtil.clamp(focusX, x0, x1);
            if (!this.isDestroyedArea(clampedX, car.z, 36, vfx)) car.x = clampedX;
          }
        }
        const nearView = Math.abs(car.x - focusX) < 240 && Math.abs(car.z - focusZ) < 240;
        if (nearView && car.hp < car.maxHp * 0.55 && vfx) {
          car.smokeTimer -= dt;
          if (car.smokeTimer <= 0) {
            car.smokeTimer = 0.16 + Math.random() * 0.14;
            const fiery = car.hp < car.maxHp * 0.28;
            vfx.spawnParticle({
              x: car.x + (Math.random() - 0.5) * 0.6,
              y: 1.25,
              z: car.z + (Math.random() - 0.5) * 0.6,
              vx: (Math.random() - 0.5) * 1.4,
              vy: 2.8 + Math.random() * 1.8,
              vz: (Math.random() - 0.5) * 1.4,
              size: fiery ? 0.62 : 0.48,
              endSize: fiery ? 1.35 : 1.15,
              r: fiery ? 1.0 : 0.32,
              g: fiery ? 0.42 : 0.32,
              b: fiery ? 0.16 : 0.32,
              a: 0.62,
              emissive: fiery ? 0.85 : 0,
              life: 0.72,
              drag: 0.96
            });
          }
        }
      }
      if (lanesDirty) this._rebuildCarLanes();

      if (this.deathcoaster && this.deathcoaster.alive && !this.deathcoaster.driver) {
        this._updateParkedOrFallingCar(this.deathcoaster, dt, vfx, focusX, focusZ);
      }
    }

    summonDeathcoaster(x, z, yaw = 0, dropHeight = 16.5, onLand = null) {
      const clear = this.resolveCircleCollision(x, z, 2.2);
      const groundY = typeof this.getStreetGroundY === 'function' ? this.getStreetGroundY(clear.x, clear.z) : 0;
      const dc = this.deathcoaster || {
        id: 'deathcoaster',
        isDeathcoaster: true,
        custom: true
      };
      dc.x = clear.x;
      dc.z = clear.z;
      dc.y = groundY + dropHeight;
      dc.yaw = yaw;
      dc.vx = 0;
      dc.vy = -5.5;
      dc.vz = 0;
      dc.speed = 0;
      dc.steerAngle = 0;
      dc.wheelSpin = 0;
      dc.bladeSpin = 0;
      dc.pitch = 0.14;
      dc.roll = 0.14;
      dc.suspY = 0;
      dc.suspVy = 0;
      dc.suspPitch = 0.14;
      dc.suspPitchVel = 0;
      dc.suspRoll = 0.14;
      dc.suspRollVel = 0;
      dc.falling = true;
      dc.driver = null;
      dc.parked = true;
      dc.alive = true;
      dc.hp = 2400;
      dc.maxHp = 2400;
      dc.smokeTimer = 0;
      dc.hitFlash = 0;
      dc.onLandCallback = onLand;
      this.deathcoaster = dc;
      return dc;
    }

    findNearestDrivableCar(x, z, maxDist = 4.6) {
      let best = null;
      let bestD = maxDist;
      if (this.deathcoaster && this.deathcoaster.alive && !this.deathcoaster.falling && !this.deathcoaster.driver) {
        const d = Math.hypot(this.deathcoaster.x - x, this.deathcoaster.z - z);
        if (d <= bestD) {
          bestD = d;
          best = this.deathcoaster;
        }
      }
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive || car.driver) continue;
        const d = Math.hypot(car.x - x, car.z - z);
        if (d <= bestD) {
          bestD = d;
          best = car;
        }
      }
      return best;
    }

    _stepCarSuspension(car, dt) {
      const kY = 58;
      const cY = 4.2;
      const kRot = 46;
      const cRot = 4.6;
      car.suspVy = (car.suspVy || 0) + (-kY * (car.suspY || 0) - cY * (car.suspVy || 0)) * dt;
      car.suspY = MathUtil.clamp((car.suspY || 0) + car.suspVy * dt, -0.36, 0.42);
      car.suspPitchVel = (car.suspPitchVel || 0) + (-kRot * (car.suspPitch || 0) - cRot * (car.suspPitchVel || 0)) * dt;
      car.suspPitch = MathUtil.clamp((car.suspPitch || 0) + car.suspPitchVel * dt, -0.34, 0.34);
      car.suspRollVel = (car.suspRollVel || 0) + (-kRot * (car.suspRoll || 0) - cRot * (car.suspRollVel || 0)) * dt;
      car.suspRoll = MathUtil.clamp((car.suspRoll || 0) + car.suspRollVel * dt, -0.34, 0.34);
      car.pitch = car.suspPitch;
      car.roll = car.suspRoll;
    }

    _updateParkedOrFallingCar(car, dt, vfx, focusX, focusZ) {
      if (car.hitFlash > 0) car.hitFlash = Math.max(0, car.hitFlash - dt);
      const groundY = typeof this.getStreetGroundY === 'function' ? this.getStreetGroundY(car.x, car.z) : 0;
      if (car.falling) {
        car.vy = (car.vy || 0) - 28 * dt;
        car.y += car.vy * dt;
        car.bladeSpin = (car.bladeSpin || 0) + dt * 14;
        if (car.y <= groundY) {
          car.y = groundY;
          car.vy = 0;
          car.falling = false;
          // Comically violent suspension bounce upon slamming onto street from 50ft portal!
          car.suspY = -0.32;
          car.suspVy = 7.6;
          car.suspPitch = -0.22;
          car.suspPitchVel = 4.6;
          car.suspRoll = (Math.random() > 0.5 ? 1 : -1) * 0.24;
          car.suspRollVel = -5.2;
          if (vfx) {
            vfx.addShake(4.2, 0.28);
            if (typeof vfx.spawnShockwave === 'function') {
              vfx.spawnShockwave(car.x, groundY + 0.14, car.z, 7.2, 0.92, 0.78, 0.42, 0.38, 1.4);
            }
            for (let k = 0; k < 12; k++) {
              const a = (k / 12) * Math.PI * 2;
              vfx.spawnParticle({
                x: car.x + Math.cos(a) * 1.4,
                y: groundY + 0.2,
                z: car.z + Math.sin(a) * 1.4,
                vx: Math.cos(a) * (4.2 + Math.random() * 2.5),
                vy: 1.8 + Math.random() * 2.2,
                vz: Math.sin(a) * (4.2 + Math.random() * 2.5),
                size: 0.26, endSize: 0.62,
                r: k % 3 === 0 ? 1.0 : 0.58, g: k % 3 === 0 ? 0.78 : 0.54, b: k % 3 === 0 ? 0.32 : 0.48,
                a: 0.85, emissive: k % 3 === 0 ? 1.2 : 0, life: 0.42
              });
            }
          }
          if (typeof car.onLandCallback === 'function') {
            const cb = car.onLandCallback;
            car.onLandCallback = null;
            cb(car);
          }
        }
        return;
      }

      this._stepCarSuspension(car, dt);
      car.y = groundY;
      car.bladeSpin = (car.bladeSpin || 0) + dt * 4.5;
      if (car.isDeathcoaster && vfx && Math.hypot(car.x - focusX, car.z - focusZ) < 120) {
        car.smokeTimer -= dt;
        if (car.smokeTimer <= 0) {
          car.smokeTimer = 0.24;
          const stk = this._carLocal(car, 0.32, -1.48);
          vfx.spawnParticle({
            x: stk.x, y: groundY + 1.55 + (car.suspY || 0), z: stk.z,
            vx: (Math.random() - 0.5) * 0.8, vy: 2.2 + Math.random() * 1.0, vz: (Math.random() - 0.5) * 0.8,
            size: 0.22, endSize: 0.54,
            r: 0.82, g: 0.84, b: 0.88, a: 0.45, life: 0.55, drag: 0.96
          });
        }
      }
    }

    updateDrivenCar(car, dt, input, world) {
      if (!car || !car.alive) return;
      car.parked = true;
      if (car.hitFlash > 0) car.hitFlash = Math.max(0, car.hitFlash - dt);

      const sinY = Math.sin(car.yaw);
      const cosY = Math.cos(car.yaw);
      let fwd = (car.vx || 0) * sinY + (car.vz || 0) * cosY;
      let lat = (car.vx || 0) * cosY - (car.vz || 0) * sinY;

      const gasInput = MathUtil.clamp(input.forward || 0, -1, 1);
      const steerInput = MathUtil.clamp(input.turn || 0, -1, 1);
      const handbrake = Boolean(input.handbrake);
      const isDC = Boolean(car.isDeathcoaster);
      const maxFwd = isDC ? 33 : 25;
      const maxRev = -12;

      let braking = false;
      if (gasInput > 0.05) {
        fwd += (isDC ? 28 : 21) * gasInput * dt;
        car.suspPitchVel = (car.suspPitchVel || 0) - 0.72 * gasInput * dt;
      } else if (gasInput < -0.05) {
        if (fwd > 1.2) {
          braking = true;
          fwd = Math.max(0, fwd - 40 * (-gasInput) * dt);
          car.suspPitchVel = (car.suspPitchVel || 0) + 1.55 * (-gasInput) * dt;
        } else {
          fwd += 16 * gasInput * dt;
          car.suspPitchVel = (car.suspPitchVel || 0) + 0.5 * (-gasInput) * dt;
        }
      } else {
        const drag = Math.exp(-2.1 * dt);
        fwd *= drag;
      }
      if (handbrake && Math.abs(fwd) > 0.5) {
        braking = true;
        fwd *= Math.exp(-2.8 * dt);
      }
      fwd = MathUtil.clamp(fwd, maxRev, maxFwd);

      const targetSteer = steerInput * 0.52;
      car.steerAngle = MathUtil.lerp(car.steerAngle || 0, targetSteer, Math.min(1, dt * 11));

      const speedAbs = Math.abs(fwd);
      const driftTurn = Math.abs(steerInput) > 0.45 && speedAbs > 11;
      const isDrifting = (handbrake || driftTurn) && speedAbs > 6.5;

      if (speedAbs > 0.45) {
        const revSign = fwd >= -0.2 ? 1 : -1;
        const speedScale = Math.min(1, speedAbs / 5.2);
        const turnRate = (isDC ? 2.45 : 2.2) * (isDrifting ? 1.28 : 1.0) * speedScale;
        const dYaw = steerInput * turnRate * revSign * dt;
        car.yaw = Math.atan2(Math.sin(car.yaw + dYaw), Math.cos(car.yaw + dYaw));
        // Build sideways drift inertia when tossing the wheel cleanly
        if (Math.abs(steerInput) > 0.15) {
          lat += -steerInput * revSign * (isDrifting ? 8.5 : 3.2) * speedScale * dt;
          car.suspRollVel = (car.suspRollVel || 0) + steerInput * revSign * speedScale * (isDrifting ? 2.4 : 1.15) * dt;
        }
      }

      const latGrip = handbrake ? 2.2 : (isDrifting ? 3.8 : 9.2);
      lat *= Math.exp(-latGrip * dt);

      const nSinY = Math.sin(car.yaw);
      const nCosY = Math.cos(car.yaw);
      car.vx = nSinY * fwd + nCosY * lat;
      car.vz = nCosY * fwd - nSinY * lat;
      car.speed = fwd;
      car.wheelSpin = (car.wheelSpin || 0) + fwd * dt * 2.8;
      car.bladeSpin = (car.bladeSpin || 0) + dt * (isDC ? (6.5 + speedAbs * 1.45) : 0);

      const nextX = car.x + car.vx * dt;
      const nextZ = car.z + car.vz * dt;
      const hitB = this.findBuildingAtCircle(nextX, nextZ, 1.45);
      const resolved = this.resolveCircleCollision(nextX, nextZ, 1.45);
      if (hitB || Math.hypot(resolved.x - nextX, resolved.z - nextZ) > 0.04) {
        if (speedAbs > 7.5) {
          car.suspPitchVel = (car.suspPitchVel || 0) + 2.8;
          if (world && world.sfx && typeof world.sfx.playCarImpact === 'function') world.sfx.playCarImpact(true);
          if (world && world.vfx) world.vfx.addShake(Math.min(2.2, speedAbs * 0.09), 0.16);
          if (hitB && isDC && speedAbs > 10) this.damageBuilding(hitB, 14 + speedAbs * 1.2, world ? world.vfx : null);
        }
        car.vx *= 0.45;
        car.vz *= 0.45;
      }
      car.x = MathUtil.clamp(resolved.x, 4, this.width - 4);
      car.z = MathUtil.clamp(resolved.z, 4, this.depth - this.bayDepth - 4);
      const groundY = typeof this.getStreetGroundY === 'function' ? this.getStreetGroundY(car.x, car.z) : 0;
      car.y = groundY;
      this._stepCarSuspension(car, dt);

      const slipRatio = Math.abs(lat) / Math.max(5.5, speedAbs);
      if (world && world.sfx && typeof world.sfx.updateCarEngine === 'function') {
        world.sfx.updateCarEngine(speedAbs, gasInput, slipRatio, braking || isDrifting);
      }

      // Tire smoke & asphalt skid trails when drifting or hard braking!
      if (world && world.vfx && (slipRatio > 0.24 || (braking && speedAbs > 7.0))) {
        if (Math.random() < dt * 28) {
          for (const side of [-0.95, 0.95]) {
            const wPos = this._carLocal(car, side, -1.35);
            world.vfx.spawnParticle({
              x: wPos.x, y: groundY + 0.18, z: wPos.z,
              vx: -car.vx * 0.08 + (Math.random() - 0.5) * 1.2,
              vy: 0.9 + Math.random() * 0.8,
              vz: -car.vz * 0.08 + (Math.random() - 0.5) * 1.2,
              size: 0.24, endSize: 0.68,
              r: 0.78, g: 0.78, b: 0.80, a: 0.46, life: 0.42, drag: 0.94
            });
            if (typeof world.vfx.spawnSurfaceMark === 'function') {
              world.vfx.spawnSurfaceMark({
                kind: 'scuff',
                x: wPos.x, y: groundY + 0.03, z: wPos.z,
                nx: 0, ny: 1, nz: 0, life: 7.5
              });
            }
          }
        }
      }

      // Boiler steam plume from Deathcoaster stack
      if (isDC && world && world.vfx && Math.random() < dt * 8) {
        const stk = this._carLocal(car, 0.32, -1.48);
        world.vfx.spawnParticle({
          x: stk.x, y: groundY + 1.55 + (car.suspY || 0), z: stk.z,
          vx: car.vx * 0.18 + (Math.random() - 0.5) * 0.8,
          vy: 2.2 + Math.random() * 1.2,
          vz: car.vz * 0.18 + (Math.random() - 0.5) * 0.8,
          size: 0.18, endSize: 0.48,
          r: 0.86, g: 0.88, b: 0.90, a: 0.40, life: 0.48, drag: 0.95
        });
      }

      // Massive vehicular ram & Deathcoaster front blade shredding vs enemies
      if (speedAbs > 3.2 && world && world.soldiers && typeof world.soldiers.damageInRadius === 'function') {
        const frontPos = this._carLocal(car, 0, isDC ? 1.85 : 1.45);
        const hitRad = isDC ? 2.65 : 1.85;
        const dmg = (isDC ? 150 : 90) + speedAbs * 8.5;
        const hits = world.soldiers.damageInRadius(frontPos.x, groundY + 0.7, frontPos.z, hitRad, dmg, world, Math.max(18, speedAbs * 1.35));
        const bodyHits = world.soldiers.damageInRadius(car.x, groundY + 0.7, car.z, isDC ? 1.95 : 1.65, dmg * 0.75, world, Math.max(14, speedAbs));
        if (hits > 0 || bodyHits > 0) {
          car.suspPitchVel = (car.suspPitchVel || 0) + 0.85;
          if (world.sfx && typeof world.sfx.playCarImpact === 'function') world.sfx.playCarImpact(true);
          if (world.vfx) world.vfx.addShake(0.85, 0.12);
        }
      }
    }

    update(dt, vfx, focusX, focusZ, cullRadius) {
      this._lastVfx = vfx || null;
      this._streamCars(
        focusX ?? this._viewFocusX ?? 2805,
        focusZ ?? this._viewFocusZ ?? 2541,
        cullRadius ?? this._carCullRadius ?? 760
      );
      this._updateCars(dt, vfx);
      for (let i = this.damagedBuildings.length - 1; i >= 0; i--) {
        const b = this.damagedBuildings[i];
        if (b.destroyed) {
          this.damagedBuildings.splice(i, 1);
          continue;
        }
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
        // Cool glowing molten laser scars gradually from white-hot -> magma-orange -> permanent smoldering red embers
        if (b.moltenCuts && b.moltenCuts.length > 0) {
          const curH = this.getCurrentHeight(b);
          for (let m = 0; m < b.moltenCuts.length; m++) {
            const mc = b.moltenCuts[m];
            if (mc.heat > 0.18) {
              mc.heat = Math.max(0.18, mc.heat - dt * 0.048);
            }
            mc.emberTimer -= dt;
            if (mc.emberTimer <= 0 && mc.heat > 0.22) {
              mc.emberTimer = 0.22 + (1 - mc.heat) * 0.55 + Math.random() * 0.25;
              const sy = mc.isRoof ? curH + 2 : MathUtil.clamp(curH * mc.yFrac, 5, curH - 2);
              const ex = mc.p0x + (mc.p1x - mc.p0x) * Math.random();
              const ez = mc.p0z + (mc.p1z - mc.p0z) * Math.random();
              vfx.spawnParticle({
                x: ex + (Math.random() - 0.5) * 6,
                y: sy,
                z: ez + (Math.random() - 0.5) * 6,
                vx: (Math.random() - 0.5) * 18,
                vy: -12 + Math.random() * 28,
                vz: (Math.random() - 0.5) * 18,
                gravity: 65,
                size: 3.4 + mc.heat * 2.6,
                endSize: 0.8,
                r: 1.0,
                g: 0.24 + mc.heat * 0.44,
                b: 0.05,
                a: 0.88,
                emissive: 1.0,
                life: 0.48 + Math.random() * 0.24
              });
            }
          }
        }
        if (b.hp < b.maxHp * 0.55) {
          b.smokeTimer -= dt;
          if (b.smokeTimer <= 0) {
            b.smokeTimer = 0.26 + Math.random() * 0.24;
            const curH = this.getCurrentHeight(b);
            const fiery = b.hp < b.maxHp * 0.25;
            vfx.spawnParticle({
              x: b.cx + (Math.random() - 0.5) * b.w * 0.5,
              y: curH + 4,
              z: b.cz + (Math.random() - 0.5) * b.d * 0.5,
              vx: (Math.random() - 0.5) * 14,
              vy: 26 + Math.random() * 22,
              vz: (Math.random() - 0.5) * 14,
              size: 8,
              endSize: 18,
              r: fiery ? 1.0 : 0.29,
              g: fiery ? 0.48 : 0.31,
              b: fiery ? 0.22 : 0.36,
              a: 0.52,
              emissive: fiery ? 0.7 : 0,
              life: 0.85,
              drag: 0.98
            });
          }
        }
      }
    }

    render3D(renderer, time, focusX, focusZ, cullRadius, streetDetail = false, silhouetteRadius = 0) {
      this._viewFocusX = focusX;
      this._viewFocusZ = focusZ;
      const cullSq = cullRadius * cullRadius;
      const heroDetailCullSq = (cullRadius * 0.58) * (cullRadius * 0.58);
      const windowCullSq = (cullRadius * 0.74) * (cullRadius * 0.74);
      const detailCullSq = (cullRadius * 0.88) * (cullRadius * 0.88);
      const silRadius = Math.max(cullRadius, silhouetteRadius || 0);
      const silSq = silRadius * silRadius;
      const landDepth = this.depth - this.bayDepth;
      const queryPad = silRadius > cullRadius ? 80 : 120;

      const c0 = MathUtil.clamp(Math.floor((focusX - cullRadius - 120) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((focusX + cullRadius + 120) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((focusZ - cullRadius - 120) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((focusZ + cullRadius + 120) / this.cellSize), 0, this.gridRows - 1);
      const sc0 = MathUtil.clamp(Math.floor((focusX - silRadius - queryPad) / this.cellSize), 0, this.gridCols - 1);
      const sc1 = MathUtil.clamp(Math.floor((focusX + silRadius + queryPad) / this.cellSize), 0, this.gridCols - 1);
      const sr0 = MathUtil.clamp(Math.floor((focusZ - silRadius - queryPad) / this.cellSize), 0, this.gridRows - 1);
      const sr1 = MathUtil.clamp(Math.floor((focusZ + silRadius + queryPad) / this.cellSize), 0, this.gridRows - 1);

      // Ground slab
      renderer.pushBox(this.width * 0.5, -2, landDepth * 0.5, this.width, 4, landDepth, 0.13, 0.15, 0.19, 1, 0);

      // Roads (culled)
      for (let i = 0; i < this.roads.length; i++) {
        const r = this.roads[i];
        const rcx = r.x + r.w * 0.5;
        const rcz = r.z + r.d * 0.5;
        const rx = Math.max(0, Math.abs(rcx - focusX) - r.w * 0.5);
        const rz = Math.max(0, Math.abs(rcz - focusZ) - r.d * 0.5);
        if (rx * rx + rz * rz > cullSq) continue;
        renderer.pushBox(rcx, 0.2, rcz, r.w, 0.4, r.d, 0.08, 0.10, 0.13, 1, 0);
      }

      // Parks
      for (let i = 0; i < this.parks.length; i++) {
        const p = this.parks[i];
        const pcx = p.x + p.w * 0.5;
        const pcz = p.z + p.d * 0.5;
        const dx = pcx - focusX, dz = pcz - focusZ;
        if (dx * dx + dz * dz > (cullRadius + 160) * (cullRadius + 160)) continue;
        renderer.pushBox(pcx, 0.35, pcz, p.w, 0.7, p.d, 0.14, 0.25, 0.17, 1, 0);
      }

      // 3D Destructible Buildings via spatial grid (with stamp deduplication + 3-tier LOD)
      const qId = ++this._queryStamp;
      const fog = renderer.atmosphere && renderer.atmosphere.fog ? renderer.atmosphere.fog : [0.055, 0.08, 0.125];
      for (let row = sr0; row <= sr1; row++) {
        for (let col = sc0; col <= sc1; col++) {
          const bList = this.grid[row * this.gridCols + col];
          for (let i = 0; i < bList.length; i++) {
            const b = bList[i];
            if (b.destroyed || b._qId === qId) continue;
            b._qId = qId;
            const dx = b.cx - focusX, dz = b.cz - focusZ;
            const dSq = dx * dx + dz * dz;
            if (dSq > silSq) continue;

            if (dSq <= cullSq) {
              const dmg = 1 - b.hp / Math.max(1, b.maxHp);
              this._renderBuilding3D(renderer, time, b, dSq <= windowCullSq && dmg < 0.58, dSq <= detailCullSq, dSq <= heroDetailCullSq);
              if (dmg > 0.04) this._renderBuildingWounds3D(renderer, b, dSq <= detailCullSq);
              if (b.moltenCuts && b.moltenCuts.length > 0) {
                this._renderMoltenScars3D(renderer, time, b);
              }
            } else {
              this._renderBuildingSilhouette3D(renderer, b, Math.sqrt(dSq), cullRadius, silRadius, fog);
            }
          }
        }
      }

      if (streetDetail) this._renderStreetProps3D(renderer, focusX, focusZ, cullRadius);
      this._renderCars3D(renderer, focusX, focusZ, cullRadius, streetDetail, time);
      this._renderSpawnedCrystals3D(renderer, time, focusX, focusZ, Math.max(cullRadius, silRadius));

      // Bay water + seawall
      if (focusZ + cullRadius >= landDepth - 30) {
        const wave = Math.sin(time * 1.8) * 1.2;
        renderer.pushBox(this.width * 0.5, -2.5 + wave * 0.3, landDepth + this.bayDepth * 0.5, this.width, 3, this.bayDepth, 0.06, 0.18, 0.30, 1, 0.05);
        renderer.pushBox(this.width * 0.5, 1.5, landDepth - 4, this.width, 4, 10, 0.24, 0.27, 0.33, 1, 0);
      }

      // Visible Rubble & Trees via spatial grid
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const cell = row * this.gridCols + col;
          const rList = this.rubbleGrid[cell];
          for (let i = 0; i < rList.length; i++) {
            const rb = rList[i];
            const dx = rb.cx - focusX, dz = rb.cz - focusZ;
            if (dx * dx + dz * dz > cullSq) continue;
            if (rb.molten) {
              // Collapsed skyscraper sliced by Shin Godzilla's laser glows with molten slag cracks
              const glow = 0.38 + 0.16 * Math.sin(time * 3.8 + rb.cx);
              renderer.pushBox(rb.cx, 0.55, rb.cz, rb.w, 1.1, rb.d, 0.09, 0.05, 0.05, 1, 0);
              renderer.pushBox(rb.cx, 1.05, rb.cz, rb.w * 0.72, 0.9, rb.d * 0.36, 0.96, 0.26, 0.05, 1, glow, 0.32);
              renderer.pushBox(rb.cx, 1.05, rb.cz, rb.w * 0.34, 0.9, rb.d * 0.68, 0.92, 0.22, 0.04, 1, glow * 0.9, -0.45);
              for (let j = 0; j < rb.chunks.length; j++) {
                const c = rb.chunks[j];
                const isSlag = (j % 2 === 0);
                renderer.pushBox(c.x, c.sy * 0.5, c.z, c.sx, c.sy, c.sz,
                  isSlag ? 0.86 : c.c * 0.6, isSlag ? 0.22 : c.c * 0.45, isSlag ? 0.05 : c.c * 0.45,
                  1, isSlag ? glow * 0.95 : 0, c.rot);
              }
            } else {
              renderer.pushBox(rb.cx, 0.5, rb.cz, rb.w, 1.0, rb.d, 0.10, 0.11, 0.14, 1, 0);
              for (let j = 0; j < rb.chunks.length; j++) {
                const c = rb.chunks[j];
                renderer.pushBox(c.x, c.sy * 0.5, c.z, c.sx, c.sy, c.sz, c.c, c.c + 0.02, c.c + 0.05, 1, 0, c.rot);
              }
            }
          }
          const tList = this.treeGrid[cell];
          for (let i = 0; i < tList.length; i++) {
            const t = tList[i];
            if (!t.alive) continue;
            if (t.streetDetail && !streetDetail) continue;
            const dx = t.x - focusX, dz = t.z - focusZ;
            if (dx * dx + dz * dz > cullSq) continue;
            renderer.pushCylinder(t.x, t.h * 0.24, t.z, 0, 0, 0, t.r * 0.45, t.h * 0.48, t.r * 0.45, 0.34, 0.23, 0.15, 1, 0);
            renderer.pushSphere(t.x, t.h * 0.65, t.z, t.r * 1.9, t.h * 0.58, t.r * 1.9, 0.19, 0.44, 0.24, 1, 0);
          }
        }
      }
    }

    _renderBuildingSilhouette3D(renderer, b, dist, nearRadius, farRadius, fog) {
      const h = Math.max(4, b.curHeight || b.height || 24);
      const span = Math.max(1, farRadius - nearRadius);
      const fade = MathUtil.clamp((dist - nearRadius) / span, 0, 1);
      const haze = 0.28 + fade * 0.52;
      const wr = b.wallColor[0] + (fog[0] - b.wallColor[0]) * haze;
      const wg = b.wallColor[1] + (fog[1] - b.wallColor[1]) * haze;
      const wb = b.wallColor[2] + (fog[2] - b.wallColor[2]) * haze;
      renderer.pushBox(b.cx, h * 0.5, b.cz, b.w, h, b.d, wr, wg, wb, 1, 0);
    }

    _renderStreetProps3D(renderer, focusX, focusZ, cullRadius) {
      const cullSq = cullRadius * cullRadius;
      const carColors = [
        [0.62, 0.16, 0.14],
        [0.18, 0.28, 0.52],
        [0.72, 0.72, 0.74],
        [0.16, 0.16, 0.18],
        [0.22, 0.42, 0.28],
        [0.78, 0.62, 0.18],
        [0.42, 0.22, 0.48]
      ];
      const c0 = MathUtil.clamp(Math.floor((focusX - cullRadius) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((focusX + cullRadius) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((focusZ - cullRadius) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((focusZ + cullRadius) / this.cellSize), 0, this.gridRows - 1);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const list = this.streetPropGrid[row * this.gridCols + col] || [];
          for (let i = 0; i < list.length; i++) {
            const p = list[i];
            const dx = p.x - focusX;
            const dz = p.z - focusZ;
            if (dx * dx + dz * dz > cullSq) continue;
            if (p.kind === 'lamp') {
              renderer.pushCylinder(p.x, 2.3, p.z, 0, 0, 0, 0.12, 4.6, 0.12, 0.22, 0.24, 0.28, 1, 0);
              renderer.pushBox(p.x + Math.sin(p.yaw) * 0.55, 4.55, p.z + Math.cos(p.yaw) * 0.55, 0.18, 0.12, 0.7, 0.28, 0.30, 0.34, 1, 0, p.yaw);
              renderer.pushSphere(p.x + Math.sin(p.yaw) * 0.85, 4.42, p.z + Math.cos(p.yaw) * 0.85, 0.22, 0.16, 0.22, 1.0, 0.92, 0.62, 1, 0.85);
            } else if (p.kind === 'hydrant') {
              renderer.pushCylinder(p.x, 0.38, p.z, 0, 0, 0, 0.18, 0.76, 0.18, 0.72, 0.12, 0.10, 1, 0);
              renderer.pushSphere(p.x, 0.78, p.z, 0.16, 0.12, 0.16, 0.78, 0.16, 0.12, 1, 0);
            } else if (p.kind === 'dash') {
              renderer.pushBox(p.x, 0.42, p.z, 0.18, 0.04, 2.4, 0.86, 0.82, 0.55, 1, 0, p.yaw);
            } else if (p.kind === 'bench') {
              renderer.pushBox(p.x, 0.42, p.z, 1.6, 0.12, 0.48, 0.38, 0.26, 0.16, 1, 0, p.yaw);
              renderer.pushBox(p.x, 0.72, p.z - Math.cos(p.yaw) * 0.18, 1.6, 0.42, 0.10, 0.34, 0.23, 0.14, 1, 0, p.yaw);
            } else if (p.kind === 'path') {
              renderer.pushBox(p.x, 0.72, p.z, p.w || 4, 0.08, p.d || 40, 0.42, 0.38, 0.30, 1, 0, p.yaw);
            }
          }
        }
      }
    }

    _renderCars3D(renderer, focusX, focusZ, cullRadius, streetDetail, time = 0) {
      const cullSq = cullRadius * cullRadius;
      const detailSq = (streetDetail ? cullRadius : Math.min(cullRadius, 180)) * (streetDetail ? cullRadius : Math.min(cullRadius, 180));
      const carColors = [
        [0.62, 0.16, 0.14],
        [0.18, 0.28, 0.52],
        [0.72, 0.72, 0.74],
        [0.16, 0.16, 0.18],
        [0.22, 0.42, 0.28],
        [0.78, 0.62, 0.18],
        [0.42, 0.22, 0.48]
      ];
      for (let i = 0; i < this.cars.length; i++) {
        const car = this.cars[i];
        if (!car.alive) continue;
        const dx = car.x - focusX;
        const dz = car.z - focusZ;
        const dSq = dx * dx + dz * dz;
        if (dSq > cullSq) continue;
        this._renderCar3D(renderer, car, carColors[(car.hue || 0) % carColors.length], dSq <= detailSq, streetDetail, time);
      }
      if (this.deathcoaster && this.deathcoaster.alive) {
        const dc = this.deathcoaster;
        const dx = dc.x - focusX;
        const dz = dc.z - focusZ;
        if (dx * dx + dz * dz <= cullSq) {
          this._renderDeathcoaster3D(renderer, dc, time);
        }
      }
      if (this.activeHeldCar) {
        const hc = this.activeHeldCar;
        this._renderCar3D(renderer, hc, carColors[(hc.hue || 0) % carColors.length], true, true, time);
      }
      if (this.thrownCars && this.thrownCars.length > 0) {
        for (let i = 0; i < this.thrownCars.length; i++) {
          const tc = this.thrownCars[i];
          this._renderCar3D(renderer, tc, carColors[(tc.hue || 0) % carColors.length], true, true, time);
        }
      }
    }

    clearSpawnedCrystals(vfx = null) {
      if (!this.spawnedCrystals || this.spawnedCrystals.length === 0) return;
      if (vfx) {
        for (let i = 0; i < this.spawnedCrystals.length; i++) {
          const c = this.spawnedCrystals[i];
          vfx.spawnShockwave(c.x, 12, c.z, c.curRadius * 1.4, 0.45, 0.92, 1.0, 0.40);
          for (let p = 0; p < 5; p++) {
            const ang = (p / 5) * Math.PI * 2 + Math.random() * 0.4;
            vfx.spawnParticle({
              x: c.x + Math.cos(ang) * 14, y: 24 + Math.random() * 48, z: c.z + Math.sin(ang) * 14,
              vx: Math.cos(ang) * 120, vy: 110 + Math.random() * 110, vz: Math.sin(ang) * 120,
              gravity: 300, size: 9, endSize: 2, r: 0.68, g: 0.95, b: 1.0, a: 0.92, emissive: 0.9,
              life: 0.55, shape: 'box'
            });
          }
        }
      }
      this.spawnedCrystals.length = 0;
    }

    damageSpawnedCrystal(crystal, amount, vfx = null) {
      if (!crystal || crystal.hp <= 0) return false;
      crystal.hp = Math.max(0, crystal.hp - amount);
      crystal.hitFlash = 0.22;
      if (vfx) {
        for (let p = 0; p < 3; p++) {
          const ang = Math.random() * Math.PI * 2;
          vfx.spawnParticle({
            x: crystal.x + Math.cos(ang) * (crystal.curRadius * 0.55),
            y: 16 + Math.random() * Math.min(60, crystal.curHeight * 0.45),
            z: crystal.z + Math.sin(ang) * (crystal.curRadius * 0.55),
            vx: Math.cos(ang) * (65 + Math.random() * 75),
            vy: 60 + Math.random() * 90,
            vz: Math.sin(ang) * (65 + Math.random() * 75),
            gravity: 320,
            size: 6.5, endSize: 1.5,
            r: 0.72, g: 0.96, b: 1.0, a: 0.92, emissive: 0.95, life: 0.42, shape: 'box'
          });
        }
      }
      if (crystal.hp <= 0) {
        if (vfx) {
          vfx.spawnShockwave(crystal.x, 12, crystal.z, Math.max(70, crystal.curRadius * 1.9), 0.48, 0.94, 1.0, 0.44);
          vfx.spawnRubbleBurst(crystal.x, 16, crystal.z, 10, 0.48, 0.88, 1.0);
          vfx.addShake(4.5, 0.22);
        }
        const idx = this.spawnedCrystals.indexOf(crystal);
        if (idx >= 0) this.spawnedCrystals.splice(idx, 1);
        return true;
      }
      return false;
    }

    updateSpawnedCrystals(dt, world) {
      if (!this.spawnedCrystals || this.spawnedCrystals.length === 0) return;
      const vfx = world ? world.vfx : null;
      if (this.totalBuildings > 0 && this.destroyedBuildings >= this.totalBuildings) {
        this.clearSpawnedCrystals(vfx);
        return;
      }
      for (let i = this.spawnedCrystals.length - 1; i >= 0; i--) {
        const c = this.spawnedCrystals[i];
        if (c.hp <= 0) {
          this.spawnedCrystals.splice(i, 1);
          continue;
        }
        if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
        c.age += dt;
        const eruptT = Math.min(1, c.age / Math.max(0.05, c.eruptDuration || 0.28));
        const eruptEase = 1 - Math.pow(1 - eruptT, 3);
        const growSpan = Math.max(1, (c.growthDuration || 60) - (c.eruptDuration || 0.28));
        const growT = c.age <= (c.eruptDuration || 0.28)
          ? 0
          : Math.min(1, (c.age - (c.eruptDuration || 0.28)) / growSpan);
        const prevScale = c.curScale || 0.1;
        c.curScale = eruptEase * (1.0 + growT * ((c.maxScale || 1.5) - 1.0));
        c.curHeight = c.baseHeight * c.curScale;
        c.curWidth = c.baseWidth * c.curScale;
        c.curRadius = c.baseRadius * c.curScale;

        // While growing over the 1-minute span, expanding crystal crushes anything it grows into or against
        const growing = c.age >= (c.eruptDuration || 0.28) && growT < 1.0;
        if (growing) {
          c.growTick = (c.growTick || 0) - dt;
          if (c.growTick <= 0) {
            c.growTick = 0.35;
            const sinY = Math.sin(c.yaw), cosY = Math.cos(c.yaw);
            const slantDist = Math.sin(c.tilt) * c.curHeight * 0.42;
            const sx = c.x + sinY * slantDist;
            const sz = c.z + cosY * slantDist;
            const growDmg = 34 + (c.curScale - 1.0) * 44;
            let hits = this.damageInCone3D(c.x, 0, c.z, 0, Math.PI, c.curRadius + 14, c.curHeight + 16, growDmg, vfx);
            if (slantDist > 6) {
              hits += this.damageInCone3D(sx, 0, sz, 0, Math.PI, c.curRadius * 0.82 + 12, c.curHeight + 16, growDmg * 0.85, vfx);
            }
            this.crushTreesCircle(c.x, 0, c.z, c.curRadius + 12, vfx);
            this.damageCarsInArc(c.x, c.z, 0, c.curRadius + 14, Math.PI * 2, 28, vfx);
            if (world && world.military && typeof world.military.destroyInRadius3D === 'function') {
              world.military.destroyInRadius3D(c.x, 34, c.z, c.curRadius + 24, c.curHeight + 16, world);
            }
            if (world && world.junior && world.junior.active && world.junior.state !== 'fleeing') {
              const jd = Math.hypot(world.junior.x - c.x, world.junior.z - c.z);
              if (jd < c.curRadius + world.junior.radius * 0.65 && (c.curScale - prevScale) > 0) {
                const jdx = (world.junior.x - c.x) / (jd || 1);
                const jdz = (world.junior.z - c.z) / (jd || 1);
                world.junior.takeHit(10, jdx * 165, jdz * 165, 24, 0.25, world);
              }
            }
            if (hits > 0 && vfx) {
              vfx.spawnRubbleBurst(c.x, 12, c.z, 4, 0.56, 0.86, 0.98);
            }
          }
          if (vfx) {
            c.moteTick = (c.moteTick || 0) - dt;
            if (c.moteTick <= 0) {
              c.moteTick = 0.26;
              const ang = Math.random() * Math.PI * 2;
              const mr = c.curRadius * (0.4 + Math.random() * 0.6);
              vfx.spawnParticle({
                x: c.x + Math.cos(ang) * mr,
                y: 8 + Math.random() * (c.curHeight * 0.55),
                z: c.z + Math.sin(ang) * mr,
                vx: (Math.random() - 0.5) * 14,
                vy: 28 + Math.random() * 24,
                vz: (Math.random() - 0.5) * 14,
                size: 5.5, endSize: 1.5,
                r: 0.64, g: 0.96, b: 1.0, a: 0.85, emissive: 0.9, life: 0.62
              });
            }
          }
        }
      }
    }

    _renderSpawnedCrystals3D(renderer, time, focusX, focusZ, cullRadius) {
      if (!this.spawnedCrystals || this.spawnedCrystals.length === 0) return;
      const pushCry = renderer.pushCrystal ? renderer.pushCrystal.bind(renderer) : renderer.pushWedge.bind(renderer);
      const pushGlowCyl = renderer.pushGlowCylinder ? renderer.pushGlowCylinder.bind(renderer) : renderer.pushCylinder.bind(renderer);
      const pushGlowSph = renderer.pushGlowSphere ? renderer.pushGlowSphere.bind(renderer) : renderer.pushSphere.bind(renderer);
      const cullSq = (cullRadius + 240) * (cullRadius + 240);
      for (let i = 0; i < this.spawnedCrystals.length; i++) {
        const c = this.spawnedCrystals[i];
        if (c.hp <= 0) continue;
        const dx = c.x - focusX, dz = c.z - focusZ;
        if (dx * dx + dz * dz > cullSq) continue;
        const h = Math.max(4, c.curHeight);
        const w = Math.max(3, c.curWidth);
        const flash = c.hitFlash > 0 ? Math.min(1, c.hitFlash / 0.22) : 0;
        const growFrac = Math.min(1, Math.max(0, (c.age - (c.eruptDuration || 0.28)) / 59.7));
        const dmgRatio = 1 - Math.max(0, c.hp) / Math.max(1, c.maxHp);
        const pulse = 0.72 + Math.sin(time * 2.8 + c.x * 0.05) * 0.14 + (growFrac < 1 ? 0.12 : 0);
        const em = Math.min(1.15, pulse + flash * 0.45);
        const cr = Math.min(1, 0.74 + flash * 0.26 - dmgRatio * 0.10);
        const cg = Math.max(0.28, 0.94 - dmgRatio * 0.34 - flash * 0.22);
        const cb = Math.min(1.0, 1.0 - dmgRatio * 0.06);

        // Dark volcanic crystal socket collar rooted flush into the street
        renderer.pushSphere(c.x, 1.8, c.z, w * 1.18, 8.5 * c.curScale, w * 1.18, 0.12, 0.17, 0.25, 1, 0, c.yaw);
        // Primary towering slanted crystal spire akin to SpaceGodzilla's shoulder monoliths
        pushCry(c.x, 0, c.z, c.yaw, c.tilt, c.roll || 0, w, h, w * 1.04, cr, cg, cb, 1, em);
        // Fractured mineral collar & flanking side crystals around the base
        if (c.shards) {
          for (let s = 0; s < c.shards.length; s++) {
            const sh = c.shards[s];
            const ox = c.x + Math.cos(sh.ang) * (w * sh.distFrac);
            const oz = c.z + Math.sin(sh.ang) * (w * sh.distFrac);
            pushCry(ox, 0, oz, sh.ang + 1.57, sh.pitch, sh.roll,
              w * sh.wFrac, h * sh.hFrac, w * sh.wFrac * 1.05,
              cr * sh.shade, cg * 0.94, cb, 1, em * 0.88);
          }
        }
        // Internal translucent crystal core & icy ground radiance
        const sinY = Math.sin(c.yaw), cosY = Math.cos(c.yaw);
        const coreOff = Math.sin(c.tilt) * h * 0.42;
        pushGlowCyl(
          c.x + sinY * coreOff, Math.cos(c.tilt) * h * 0.42, c.z + cosY * coreOff,
          c.yaw, c.tilt, c.roll || 0,
          w * 0.26, h * 0.68, w * 0.26,
          0.42 + flash * 0.5, 0.92 - flash * 0.3, 1.0, 0.34, 2.2
        );
        pushGlowSph(c.x, h * 0.18, c.z, w * 1.15, h * 0.24, w * 1.15, 0.34, 0.86, 1.0, 0.30, 2.0);
      }
    }

    _carLocal(car, ox, oz) {
      const sinY = Math.sin(car.yaw);
      const cosY = Math.cos(car.yaw);
      return {
        x: car.x + cosY * ox + sinY * oz,
        z: car.z - sinY * ox + cosY * oz
      };
    }

    _carLocal3D(car, ox, oy, oz, yBase) {
      const dy = oy - 0.65;
      const sinR = Math.sin(car.roll || 0), cosR = Math.cos(car.roll || 0);
      const x1 = ox * cosR - dy * sinR;
      const y1 = ox * sinR + dy * cosR;
      const sinP = Math.sin(car.pitch || 0), cosP = Math.cos(car.pitch || 0);
      const y2 = y1 * cosP - oz * sinP;
      const z2 = y1 * sinP + oz * cosP;
      const sinY = Math.sin(car.yaw || 0), cosY = Math.cos(car.yaw || 0);
      return {
        x: car.x + cosY * x1 + sinY * z2,
        y: (yBase ?? 0.4) + 0.65 + y2,
        z: car.z - sinY * x1 + cosY * z2
      };
    }

    _pushCarWheel(renderer, car, ox, oz, yaw, y, dmg, steer = 0) {
      const pitch = car.pitch || 0;
      const roll = car.roll || 0;
      const wy0 = yaw + steer;
      const p = (!pitch && !roll) ? (() => {
        const l = this._carLocal(car, ox, oz);
        return { x: l.x, y: y + 0.32, z: l.z };
      })() : this._carLocal3D(car, ox, 0.32, oz, y);
      const tire = dmg > 0.7 ? 0.04 : 0.08;
      let wy = wy0, wp = 0, wr = Math.PI * 0.5;
      if (pitch || roll) {
        const cs = Math.cos(steer), ss = Math.sin(steer);
        const rotCar = (vx, vy, vz) => {
          const sx1 = vx * cs + vz * ss;
          const sz1 = -vx * ss + vz * cs;
          const sinR = Math.sin(roll), cosR = Math.cos(roll);
          const x1 = sx1 * cosR - vy * sinR, y1 = sx1 * sinR + vy * cosR;
          const sinP = Math.sin(pitch), cosP = Math.cos(pitch);
          const y2 = y1 * cosP - sz1 * sinP, z2 = y1 * sinP + sz1 * cosP;
          const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
          return { x: x1 * cosY + z2 * sinY, y: y2, z: -x1 * sinY + z2 * cosY };
        };
        const uW = rotCar(1, 0, 0);
        const fW = rotCar(0, 0, 1);
        const sW = rotCar(0, -1, 0);
        wp = Math.asin(Math.max(-1, Math.min(1, -fW.y)));
        if (Math.abs(fW.y) < 0.998) {
          wy = Math.atan2(fW.x, fW.z);
          wr = Math.atan2(sW.y, uW.y);
        } else {
          wy = Math.atan2(sW.x, sW.z);
          wr = fW.y > 0 ? Math.atan2(-uW.x, -uW.z) : Math.atan2(-uW.x, uW.z);
        }
      }
      renderer.pushCylinder(p.x, p.y, p.z, wy, wp, wr, 0.62, 0.24, 0.62, tire, tire, tire, 1, 0);
      renderer.pushCylinder(p.x, p.y, p.z, wy, wp, wr, 0.34, 0.26, 0.34, 0.64, 0.62, 0.56, 1, 0);
      // Rotating wheel spoke bar to show visible wheel rolling!
      const spin = car.wheelSpin || 0;
      const sxDir = ox < 0 ? -0.14 : 0.14;
      const spPos = this._carLocal(car, ox + sxDir, oz);
      renderer.pushBox(spPos.x, p.y, spPos.z, 0.04, 0.28, 0.06, 0.20, 0.20, 0.22, 1, 0, wy, spin, wr - Math.PI * 0.5);
    }

    _renderCar3D(renderer, car, color, detailed, streetDetail = false, time = 0) {
      const dmg = 1 - car.hp / Math.max(1, car.maxHp);
      const flash = car.hitFlash > 0 ? 0.42 : 0;
      const char = 1 - dmg * 0.52;
      const r = Math.min(1, color[0] * char + flash);
      const g = Math.min(1, color[1] * char + flash * 0.45);
      const b = Math.min(1, color[2] * char + flash * 0.22);
      const yaw = car.yaw;
      const pitch = car.pitch || 0;
      const roll = car.roll || 0;
      const wheelY = car.y ?? 0.4;
      const y = wheelY + (car.suspY || 0);
      const s = 1.04;
      const steer = car.steerAngle || 0;
      const pos3D = (ox, oy, oz) => {
        if (!pitch && !roll) {
          const l = this._carLocal(car, ox, oz);
          return { x: l.x, y: y + oy, z: l.z };
        }
        return this._carLocal3D(car, ox, oy, oz, y);
      };
      const hull = pos3D(0, 0.62, 0);
      const cabin = pos3D(0, 1.02, -0.14 * s);
      const glass = pos3D(0, 1.06, -0.10 * s);
      renderer.pushBox(hull.x, hull.y, hull.z, 1.74 * s, 0.42, 3.92 * s, r, g, b, 1, 0, yaw, pitch, roll);
      renderer.pushBox(cabin.x, cabin.y, cabin.z, 1.50 * s, 0.52, 2.08 * s, r * 0.80, g * 0.80, b * 0.84, 1, 0, yaw, pitch, roll);
      const glassA = dmg > 0.62 ? 0.22 : dmg > 0.38 ? 0.38 : 0.64;
      const glassR = dmg > 0.38 ? 0.16 : 0.36;
      const glassG = dmg > 0.62 ? 0.22 : 0.50;
      renderer.pushBox(glass.x, glass.y, glass.z, 1.32 * s, 0.36, 1.74 * s, glassR, glassG, 0.62, glassA, dmg > 0.62 ? 0 : 0.12, yaw, pitch, roll);
      if (!detailed) {
        if (!streetDetail) return;
        this._pushCarWheel(renderer, car, -0.96, 1.24, yaw, wheelY, dmg, steer);
        this._pushCarWheel(renderer, car, 0.96, 1.24, yaw, wheelY, dmg, steer);
        this._pushCarWheel(renderer, car, -0.96, -1.24, yaw, wheelY, dmg, 0);
        this._pushCarWheel(renderer, car, 0.96, -1.24, yaw, wheelY, dmg, 0);
        return;
      }

      const hood = pos3D(0, 0.82, 1.26);
      const trunk = pos3D(0, 0.80, -1.36);
      const roof = pos3D(0, 1.30, -0.18 * s);
      const frontBumper = pos3D(0, 0.46, 2.06);
      const rearBumper = pos3D(0, 0.46, -2.06);
      const grille = pos3D(0, 0.62, 1.98);
      const plate = pos3D(0, 0.54, -2.08);
      renderer.pushBox(hood.x, hood.y, hood.z, 1.58 * s, 0.12, 1.18 * s, r * 0.92, g * 0.92, b * 0.94, 1, 0, yaw, pitch, roll);
      renderer.pushBox(trunk.x, trunk.y, trunk.z, 1.52 * s, 0.12, 0.92 * s, r * 0.88, g * 0.88, b * 0.90, 1, 0, yaw, pitch, roll);
      renderer.pushBox(roof.x, roof.y, roof.z, 1.38 * s, 0.10, 1.42 * s, r * 0.74, g * 0.74, b * 0.78, 1, 0, yaw, pitch, roll);
      renderer.pushBox(frontBumper.x, frontBumper.y, frontBumper.z, 1.62 * s, 0.18, 0.18, 0.14, 0.14, 0.15, 1, 0, yaw, pitch, roll);
      renderer.pushBox(rearBumper.x, rearBumper.y, rearBumper.z, 1.62 * s, 0.18, 0.18, 0.14, 0.14, 0.15, 1, 0, yaw, pitch, roll);
      renderer.pushBox(grille.x, grille.y, grille.z, 0.72 * s, 0.18, 0.07, 0.08, 0.08, 0.09, 1, 0, yaw, pitch, roll);
      renderer.pushBox(plate.x, plate.y, plate.z, 0.48, 0.14, 0.05, 0.86, 0.84, 0.72, 1, 0, yaw, pitch, roll);

      const headL = pos3D(-0.62, 0.64, 1.96);
      const headR = pos3D(0.62, 0.64, 1.96);
      const tailL = pos3D(-0.64, 0.64, -1.98);
      const tailR = pos3D(0.64, 0.64, -1.98);
      const lamp = dmg > 0.48 ? 0.28 : 0.95;
      renderer.pushBox(headL.x, headL.y, headL.z, 0.30, 0.14, 0.09, lamp, lamp * 0.96, lamp * 0.72, 1, dmg > 0.48 ? 0.08 : 0.72, yaw, pitch, roll);
      renderer.pushBox(headR.x, headR.y, headR.z, 0.30, 0.14, 0.09, lamp, lamp * 0.96, lamp * 0.72, 1, dmg > 0.48 ? 0.08 : 0.72, yaw, pitch, roll);
      renderer.pushBox(tailL.x, tailL.y, tailL.z, 0.32, 0.12, 0.09, 0.82, 0.10, 0.08, 1, dmg > 0.7 ? 0.12 : 0.48, yaw, pitch, roll);
      renderer.pushBox(tailR.x, tailR.y, tailR.z, 0.32, 0.12, 0.09, 0.82, 0.10, 0.08, 1, dmg > 0.7 ? 0.12 : 0.48, yaw, pitch, roll);

      const mirrorL = pos3D(-0.92, 1.04, 0.42);
      const mirrorR = pos3D(0.92, 1.04, 0.42);
      renderer.pushBox(mirrorL.x, mirrorL.y, mirrorL.z, 0.09, 0.12, 0.18, 0.10, 0.10, 0.11, 1, 0, yaw, pitch, roll);
      renderer.pushBox(mirrorR.x, mirrorR.y, mirrorR.z, 0.09, 0.12, 0.18, 0.10, 0.10, 0.11, 1, 0, yaw, pitch, roll);

      const sideL = pos3D(-0.79, 1.04, -0.10);
      const sideR = pos3D(0.79, 1.04, -0.10);
      renderer.pushBox(sideL.x, sideL.y, sideL.z, 0.06, 0.32, 1.56, glassR, glassG, 0.62, glassA, 0.08, yaw, pitch, roll);
      renderer.pushBox(sideR.x, sideR.y, sideR.z, 0.06, 0.32, 1.56, glassR, glassG, 0.62, glassA, 0.08, yaw, pitch, roll);

      this._pushCarWheel(renderer, car, -0.96, 1.24, yaw, wheelY, dmg, steer);
      this._pushCarWheel(renderer, car, 0.96, 1.24, yaw, wheelY, dmg, steer);
      this._pushCarWheel(renderer, car, -0.96, -1.24, yaw, wheelY, dmg, 0);
      this._pushCarWheel(renderer, car, 0.96, -1.24, yaw, wheelY, dmg, 0);

      if (dmg > 0.18) {
        const dent = pos3D(0.48, 0.76, 0.64);
        renderer.pushBox(dent.x, dent.y, dent.z, 0.52, 0.09, 0.82, 0.12, 0.11, 0.10, 1, 0, yaw + 0.18, pitch, roll);
      }
      if (dmg > 0.42) {
        const scrape = pos3D(-0.74, 0.68, -0.40);
        renderer.pushBox(scrape.x, scrape.y, scrape.z, 0.12, 0.20, 1.32, 0.18, 0.16, 0.14, 1, 0, yaw, pitch, roll);
      }
      if (dmg > 0.45) {
        const smoke = pos3D(0.06, 1.58, 1.10);
        const smoke2 = pos3D(0.06, 2.06, 1.10);
        renderer.pushBox(smoke.x, smoke.y, smoke.z, 0.48, 0.62, 0.48, 0.28, 0.28, 0.28, 0.42, 0, yaw, pitch, roll);
        renderer.pushBox(smoke2.x, smoke2.y, smoke2.z, 0.66, 0.54, 0.66, 0.24, 0.24, 0.24, 0.28, 0, yaw, pitch, roll);
      }
      if (dmg > 0.68) {
        const burn = pos3D(0.12, 0.90, 0.98);
        const burn2 = pos3D(0.12, 1.14, 0.98);
        const burn3 = pos3D(0.12, 1.50, 0.98);
        renderer.pushBox(burn.x, burn.y, burn.z, 1.02, 0.07, 0.80, 0.08, 0.05, 0.04, 1, 0.15, yaw, pitch, roll);
        renderer.pushBox(burn2.x, burn2.y, burn2.z, 0.38, 0.36, 0.38, 1.0, 0.42, 0.08, 0.9, 0.95, yaw, pitch, roll);
        renderer.pushBox(burn3.x, burn3.y, burn3.z, 0.26, 0.32, 0.26, 1.0, 0.72, 0.18, 0.75, 1.0, yaw, pitch, roll);
      }
    }

    _renderDeathcoaster3D(renderer, car, time = 0) {
      // Army of Darkness Deathcoaster: Classic yellow 1973 Oldsmobile Delta 88 Royale body underneath medieval wood/iron war rig!
      const yaw = car.yaw;
      const pitch = car.pitch || 0;
      const roll = car.roll || 0;
      const groundY = typeof this.getStreetGroundY === 'function' ? this.getStreetGroundY(car.x, car.z) : 0;
      const wheelY = car.falling ? car.y : groundY;
      const y = (car.y ?? 0) + (car.suspY || 0);
      const steer = car.steerAngle || 0;
      const dmg = 1 - car.hp / Math.max(1, car.maxHp);
      const pos3D = (ox, oy, oz) => {
        if (!pitch && !roll) {
          const l = this._carLocal(car, ox, oz);
          return { x: l.x, y: y + oy, z: l.z };
        }
        return this._carLocal3D(car, ox, oy, oz, y);
      };

      const oldsmobileYel = [0.85, 0.70, 0.27];
      const yelDark = [0.66, 0.52, 0.19];
      const oakWood = [0.36, 0.23, 0.12];
      const darkOak = [0.24, 0.14, 0.08];
      const forgedIron = [0.20, 0.21, 0.23];
      const bladeSteel = [0.76, 0.79, 0.82];
      const copper = [0.68, 0.38, 0.18];

      // 1. Classic 1973 Delta 88 lower chassis, wide yellow fenders, hood & trunk
      const hull = pos3D(0, 0.60, 0);
      const hood = pos3D(0, 0.83, 1.32);
      const trunkRim = pos3D(0, 0.82, -1.52);
      renderer.pushBox(hull.x, hull.y, hull.z, 1.84, 0.44, 4.18, oldsmobileYel[0], oldsmobileYel[1], oldsmobileYel[2], 1, 0, yaw, pitch, roll);
      renderer.pushBox(hood.x, hood.y, hood.z, 1.66, 0.12, 1.38, oldsmobileYel[0], oldsmobileYel[1], oldsmobileYel[2], 1, 0, yaw, pitch, roll);
      renderer.pushBox(trunkRim.x, trunkRim.y, trunkRim.z, 1.72, 0.14, 0.86, yelDark[0], yelDark[1], yelDark[2], 1, 0, yaw, pitch, roll);

      // Chrome Delta 88 bumper trim, twin round quad headlamps & red tail lights
      const fBump = pos3D(0, 0.42, 2.12);
      const rBump = pos3D(0, 0.44, -2.14);
      renderer.pushBox(fBump.x, fBump.y, fBump.z, 1.82, 0.16, 0.16, 0.68, 0.70, 0.72, 1, 0, yaw, pitch, roll);
      renderer.pushBox(rBump.x, rBump.y, rBump.z, 1.82, 0.16, 0.16, 0.62, 0.64, 0.66, 1, 0, yaw, pitch, roll);
      for (const sx of [-0.68, -0.52, 0.52, 0.68]) {
        const hl = pos3D(sx, 0.64, 2.09);
        renderer.pushCylinder(hl.x, hl.y, hl.z, yaw, pitch + Math.PI * 0.5, roll, 0.14, 0.08, 0.14, 1.0, 0.96, 0.78, 1, 0.75);
      }
      for (const sx of [-0.70, 0.70]) {
        const tl = pos3D(sx, 0.64, -2.10);
        renderer.pushBox(tl.x, tl.y, tl.z, 0.34, 0.12, 0.08, 0.88, 0.10, 0.08, 1, 0.48, yaw, pitch, roll);
      }

      // 2. Chopped open-air cockpit: windshield frame, bucket seat, steering wheel & throttle/blade levers
      const cowl = pos3D(0, 0.98, 0.56);
      const seatBack = pos3D(0, 1.06, -0.32);
      const seatPan = pos3D(0, 0.72, -0.02);
      const dash = pos3D(0, 0.96, 0.42);
      const stWheel = pos3D(-0.32, 1.04, 0.24);
      renderer.pushBox(cowl.x, cowl.y, cowl.z, 1.62, 0.16, 0.14, forgedIron[0], forgedIron[1], forgedIron[2], 1, 0, yaw, pitch, roll);
      renderer.pushBox(seatPan.x, seatPan.y, seatPan.z, 1.38, 0.16, 0.68, darkOak[0], darkOak[1], darkOak[2], 1, 0, yaw, pitch, roll);
      renderer.pushBox(seatBack.x, seatBack.y, seatBack.z, 1.36, 0.54, 0.16, darkOak[0], darkOak[1], darkOak[2], 1, 0, yaw, pitch - 0.18, roll);
      renderer.pushBox(dash.x, dash.y, dash.z, 1.48, 0.22, 0.20, forgedIron[0], forgedIron[1], forgedIron[2], 1, 0, yaw, pitch, roll);
      renderer.pushCylinder(stWheel.x, stWheel.y, stWheel.z, yaw, pitch + 0.55, roll + steer * 1.4, 0.32, 0.06, 0.32, oakWood[0], oakWood[1], oakWood[2], 1, 0);
      for (const lx of [0.16, 0.30]) {
        const lvr = pos3D(lx, 1.06, 0.18);
        renderer.pushCylinder(lvr.x, lvr.y, lvr.z, yaw, pitch - 0.24, roll, 0.04, 0.42, 0.04, forgedIron[0], forgedIron[1], forgedIron[2], 1, 0);
      }

      // 3. Medieval Oak Timber Beams & Forged Iron Armor Plating bolted to side doors/fenders
      for (const side of [-1, 1]) {
        const doorArm = pos3D(side * 0.94, 0.64, -0.04);
        const plank = pos3D(side * 0.98, 0.72, -0.08);
        const rail = pos3D(side * 0.86, 0.94, -0.10);
        renderer.pushBox(doorArm.x, doorArm.y, doorArm.z, 0.10, 0.38, 3.45, forgedIron[0], forgedIron[1], forgedIron[2], 1, 0, yaw, pitch, roll);
        renderer.pushBox(plank.x, plank.y, plank.z, 0.08, 0.18, 3.25, oakWood[0], oakWood[1], oakWood[2], 1, 0, yaw, pitch, roll);
        renderer.pushBox(rail.x, rail.y, rail.z, 0.12, 0.14, 1.75, darkOak[0], darkOak[1], darkOak[2], 1, 0, yaw, pitch, roll);
      }

      // 4. Rear-deck Medieval Iron Steam Boiler, brass bands & smokestack pipes
      const boiler = pos3D(0, 1.18, -1.26);
      const bandA = pos3D(0, 1.18, -1.04);
      const bandB = pos3D(0, 1.18, -1.48);
      const stackL = pos3D(-0.28, 1.56, -1.44);
      const stackR = pos3D(0.32, 1.62, -1.48);
      renderer.pushCylinder(boiler.x, boiler.y, boiler.z, yaw, pitch + Math.PI * 0.5, roll, 0.72, 0.96, 0.72, forgedIron[0], forgedIron[1], forgedIron[2], 1, 0);
      renderer.pushCylinder(bandA.x, bandA.y, bandA.z, yaw, pitch + Math.PI * 0.5, roll, 0.76, 0.08, 0.76, copper[0], copper[1], copper[2], 1, 0);
      renderer.pushCylinder(bandB.x, bandB.y, bandB.z, yaw, pitch + Math.PI * 0.5, roll, 0.76, 0.08, 0.76, copper[0], copper[1], copper[2], 1, 0);
      renderer.pushCylinder(stackL.x, stackL.y, stackL.z, yaw, pitch, roll, 0.14, 0.64, 0.14, forgedIron[0], forgedIron[1], forgedIron[2], 1, 0);
      renderer.pushCylinder(stackR.x, stackR.y, stackR.z, yaw, pitch, roll, 0.15, 0.72, 0.15, copper[0], copper[1], copper[2], 1, 0);

      // 5. Front Medieval Cowcatcher Ram, Spikes & Spinning Scythe "Death Blade" Rotor!
      const ramFrame = pos3D(0, 0.44, 2.34);
      const plowL = pos3D(-0.56, 0.42, 2.38);
      const plowR = pos3D(0.56, 0.42, 2.38);
      renderer.pushBox(ramFrame.x, ramFrame.y, ramFrame.z, 1.88, 0.24, 0.34, oakWood[0], oakWood[1], oakWood[2], 1, 0, yaw, pitch, roll);
      renderer.pushBox(plowL.x, plowL.y, plowL.z, 0.76, 0.22, 0.32, forgedIron[0], forgedIron[1], forgedIron[2], 1, 0, yaw - 0.34, pitch, roll);
      renderer.pushBox(plowR.x, plowR.y, plowR.z, 0.76, 0.22, 0.32, forgedIron[0], forgedIron[1], forgedIron[2], 1, 0, yaw + 0.34, pitch, roll);
      for (const sx of [-0.72, -0.36, 0, 0.36, 0.72]) {
        const spk = pos3D(sx, 0.44, 2.66);
        renderer.pushCylinder(spk.x, spk.y, spk.z, yaw, pitch + Math.PI * 0.5, roll, 0.10, 0.58, 0.10, bladeSteel[0], bladeSteel[1], bladeSteel[2], 1, 0);
      }

      // Massive spinning steel horizontal Death Blade rotor mounted ahead of cowcatcher!
      const bSpin = car.bladeSpin || time * 6;
      const hub = pos3D(0, 0.56, 2.52);
      renderer.pushCylinder(hub.x, hub.y, hub.z, yaw, pitch, roll, 0.28, 0.26, 0.28, copper[0], copper[1], copper[2], 1, 0);
      renderer.pushBox(hub.x, hub.y + 0.04, hub.z, 2.68, 0.06, 0.22, bladeSteel[0], bladeSteel[1], bladeSteel[2], 1, 0.08, yaw + bSpin, pitch, roll);
      renderer.pushBox(hub.x, hub.y + 0.04, hub.z, 0.22, 0.06, 2.68, bladeSteel[0], bladeSteel[1], bladeSteel[2], 1, 0.08, yaw + bSpin, pitch, roll);

      // 4 rugged steel-rimmed wheels cleanly touching road below sprung suspension body
      this._pushCarWheel(renderer, car, -1.04, 1.30, yaw, wheelY, dmg, steer);
      this._pushCarWheel(renderer, car, 1.04, 1.30, yaw, wheelY, dmg, steer);
      this._pushCarWheel(renderer, car, -1.04, -1.30, yaw, wheelY, dmg, 0);
      this._pushCarWheel(renderer, car, 1.04, -1.30, yaw, wheelY, dmg, 0);
    }

    _renderMoltenScars3D(renderer, time, b) {
      const h = b.curHeight;
      const cuts = b.moltenCuts;
      const isCyl = b.type === 'stadium' || (b.type === 'skyscraper' && b.variant === 1);
      const pushGlow = renderer.pushGlowSphere ? renderer.pushGlowSphere.bind(renderer) : null;

      for (let i = 0; i < cuts.length; i++) {
        const mc = cuts[i];
        const heat = mc.heat;
        const pulse = 0.88 + 0.12 * Math.sin(time * 6.5 + b.cx * 0.08 + i * 2.1);

        // Smooth thermal cooling palette: white-hot gold -> incandescent lava-orange -> smoldering crimson magma
        const mR = 0.62 + heat * 0.38;
        const mG = (0.08 + heat * 0.48) * pulse;
        const mB = 0.03 + heat * heat * 0.14;
        const mEm = Math.min(1.0, (0.34 + heat * 0.66) * pulse);

        const coreH = mc.width;
        const rimH = coreH + 2.4;
        const hotH = coreH * 0.42;

        if (mc.isRoof) {
          // Blazing melted laser trench carved straight across the rooftop
          const rdx = mc.p1x - mc.p0x, rdz = mc.p1z - mc.p0z;
          const rLen = Math.max(Math.min(b.w, b.d) * 0.55, Math.hypot(rdx, rdz));
          const rYaw = Math.atan2(rdx, rdz);
          const rmx = (mc.p0x + mc.p1x) * 0.5;
          const rmz = (mc.p0z + mc.p1z) * 0.5;
          const ry = h + 2.6;
          renderer.pushBox(rmx, ry, rmz, rimH * 1.15, 1.4, rLen, 0.07, 0.03, 0.03, 1, 0, rYaw);
          renderer.pushBox(rmx, ry + 0.45, rmz, coreH * 0.92, 1.5, rLen * 0.96, mR, mG, mB, 1, mEm, rYaw);
          if (heat > 0.30) {
            renderer.pushBox(rmx, ry + 0.85, rmz, hotH * 0.85, 1.4, rLen * 0.90, 1.0, 0.92, 0.58, 1, 1.0, rYaw);
          }
          continue;
        }

        const scarY = MathUtil.clamp(h * mc.yFrac, 5.0, Math.max(5.5, h - 3.5));

        if (isCyl) {
          const baseRad = b.type === 'stadium'
            ? Math.min(b.w, b.d) * 0.92
            : Math.min(b.w, b.d) * 0.88 * (scarY > h * 0.72 ? 0.70 : 1.0);
          const cyY = b.type === 'stadium' ? Math.min(scarY, h * 0.62) : scarY;
          renderer.pushCylinder(b.cx, cyY, b.cz, 0, mc.pitch * 0.22, 0, baseRad * 1.035, rimH, baseRad * 1.035, 0.07, 0.03, 0.03, 1, 0);
          renderer.pushCylinder(b.cx, cyY, b.cz, 0, mc.pitch * 0.22, 0, baseRad * 1.055, coreH, baseRad * 1.055, mR, mG, mB, 1, mEm);
          if (heat > 0.30) {
            renderer.pushCylinder(b.cx, cyY, b.cz, 0, mc.pitch * 0.22, 0, baseRad * 1.068, hotH, baseRad * 1.068, 1.0, 0.92, 0.58, 1, 1.0);
          }
        } else {
          // Match exact facade width & offset for tiered setbacks, commercial blocks, and landmarks
          let fw = b.w, fd = b.d, fx = b.cx;
          if (b.type === 'skyscraper' && b.variant === 2) {
            const tierScale = scarY > h * 0.82 ? 0.48 : scarY > h * 0.52 ? 0.76 : 1.0;
            fw *= tierScale; fd *= tierScale;
          } else if (b.type === 'skyscraper' && b.variant === 3 && scarY > h * 0.84) {
            fd *= 0.55;
          } else if (b.type === 'commercial' && scarY > h * 0.32) {
            fx += (b.variant === 1 ? -1 : b.variant === 2 ? 1 : 0) * b.w * 0.08;
            fw *= 0.78; fd *= 0.78;
          } else if (b.type === 'warehouse' && b.variant === 1) {
            fx -= b.w * 0.14;
            fw *= 0.68;
          } else if (b.type === 'residential' && b.variant === 2 && scarY > h * 0.58) {
            fx -= b.w * 0.16;
            fw *= 0.60; fd *= 0.82;
          } else if (b.type === 'landmark') {
            const tierScale = scarY > h * 0.72 ? 0.22 : scarY > h * 0.40 ? 0.46 : 0.82;
            fw *= tierScale; fd *= tierScale;
          }

          // Charred melted slag rim -> glowing magma wound -> white-hot freshly cut laser core
          renderer.pushBox(fx, scarY, b.cz, fw + 2.0, rimH, fd + 2.0, 0.07, 0.03, 0.03, 1, 0);
          renderer.pushBox(fx, scarY, b.cz, fw + 2.7, coreH, fd + 2.7, mR, mG, mB, 1, mEm);
          if (heat > 0.30) {
            renderer.pushBox(fx, scarY, b.cz, fw + 3.2, hotH, fd + 3.2, 1.0, 0.92, 0.58, 1, 1.0);
          }
        }

        // Blazing molten entry/exit gouge blisters + heat aura right where the laser pierced the facade
        if (heat > 0.28) {
          const gSize = (4.8 + heat * 3.8) * pulse;
          renderer.pushSphere(mc.p0x, scarY, mc.p0z, gSize, gSize * 0.85, gSize, 1.0, 0.65 + heat * 0.28, 0.14, 1, 1.0);
          if (pushGlow && heat > 0.45) {
            pushGlow(mc.p0x, scarY, mc.p0z, gSize * 2.4, gSize * 1.8, gSize * 2.4, 1.0, 0.42, 0.06, 0.42 * heat, 2.0);
          }
        }
      }
    }

    _buildingHash(b, salt) {
      const n = Math.sin((b.cx * 12.9898 + b.cz * 78.233 + salt * 37.719) * 0.017) * 43758.5453;
      return n - Math.floor(n);
    }

    _renderBuildingWounds3D(renderer, b, showDetail) {
      const dmg = 1 - b.hp / Math.max(1, b.maxHp);
      if (dmg <= 0.04) return;
      const h = Math.max(6, b.curHeight);
      const seed = b.cx * 0.13 + b.cz * 0.07;
      const side = this._buildingHash(b, 1) > 0.5 ? 1 : -1;
      const faceZ = this._buildingHash(b, 2) > 0.5;
      const chipR = b.wallColor[0] * 0.58;
      const chipG = b.wallColor[1] * 0.54;
      const chipB = b.wallColor[2] * 0.50;
      const crackR = 0.16;
      const crackG = 0.14;
      const crackB = 0.13;

      // Thin cracks instead of filled black facade panels
      const crackN = dmg > 0.5 ? 4 : dmg > 0.22 ? 3 : 2;
      for (let i = 0; i < crackN; i++) {
        const u = this._buildingHash(b, 10 + i) - 0.5;
        const v = 0.2 + this._buildingHash(b, 20 + i) * 0.58;
        const crackH = 2.8 + this._buildingHash(b, 70 + i) * (3.4 + dmg * 4.2);
        const crackW = 0.45 + this._buildingHash(b, 80 + i) * 0.4;
        const sx = faceZ ? b.cx + u * b.w * 0.58 : b.cx + side * (b.w * 0.505);
        const sz = faceZ ? b.cz + side * (b.d * 0.505) : b.cz + u * b.d * 0.58;
        renderer.pushBox(sx, h * v, sz, faceZ ? crackW : 0.7, crackH, faceZ ? 0.7 : crackW, crackR, crackG, crackB, 1, 0);
      }

      // Small chipped wall plates in a darkened version of the building color
      if (dmg > 0.14) {
        const chipN = dmg > 0.48 ? 3 : 2;
        for (let i = 0; i < chipN; i++) {
          const u = this._buildingHash(b, 90 + i) - 0.5;
          const v = 0.26 + this._buildingHash(b, 100 + i) * 0.5;
          const cw = 1.8 + this._buildingHash(b, 110 + i) * 2.1;
          const ch = 1.5 + this._buildingHash(b, 120 + i) * 1.8;
          const sx = faceZ ? b.cx + u * b.w * 0.5 : b.cx + side * (b.w * 0.5);
          const sz = faceZ ? b.cz + side * (b.d * 0.5) : b.cz + u * b.d * 0.5;
          renderer.pushBox(sx, h * v, sz, faceZ ? cw : 1.05, ch, faceZ ? 1.05 : cw, chipR, chipG, chipB, 1, 0, (this._buildingHash(b, 130 + i) - 0.5) * 0.35);
        }
      }

      // Broken corner chips
      if (dmg > 0.28) {
        const cx = b.cx + side * b.w * 0.46;
        const cz = b.cz + (faceZ ? 1 : -1) * b.d * 0.46;
        const cy = Math.min(h - 3, Math.max(6, h * (0.55 + this._buildingHash(b, 5) * 0.22)));
        renderer.pushBox(cx, cy, cz, 3.1, 3.6, 3.1, chipR, chipG, chipB, 1, 0, 0.28 * side);
        renderer.pushWedge(cx + side * 0.8, cy - 2.4, cz, 0.4 * side, 0, 0, 2.6, 2.2, 2.4, chipR * 0.9, chipG * 0.9, chipB * 0.9, 1, 0);
      }

      // Thin broken floor lip, not a full dark slab
      if (dmg > 0.4) {
        const fy = Math.min(h - 3, Math.max(8, h * 0.46));
        renderer.pushBox(
          b.cx + side * b.w * 0.22,
          fy,
          b.cz + side * b.d * 0.18,
          Math.min(8, b.w * 0.28),
          1.15,
          Math.min(5.5, b.d * 0.22),
          0.30, 0.28, 0.26, 1, 0, 0.18 * side
        );
      }

      // Small roof chips once the top starts to fail
      if (dmg > 0.52) {
        renderer.pushBox(b.cx + side * b.w * 0.18, h + 1.1, b.cz - side * b.d * 0.1, 4.2, 1.6, 3.4, chipR, chipG, chipB, 1, 0, 0.4 * side);
        renderer.pushWedge(b.cx - side * b.w * 0.16, h + 0.6, b.cz + side * b.d * 0.14, -0.3 * side, 0, 0, 3.4, 1.8, 2.8, 0.24, 0.22, 0.20, 1, 0);
      }

      // Street-level rubble piled against the damaged face
      const rubbleN = showDetail ? (dmg > 0.55 ? 4 : dmg > 0.28 ? 3 : 2) : (dmg > 0.4 ? 2 : 1);
      for (let i = 0; i < rubbleN; i++) {
        const rx = b.cx + (this._buildingHash(b, 30 + i) - 0.5) * b.w * 0.9;
        const rz = b.cz + side * (b.d * 0.52 + 3 + this._buildingHash(b, 40 + i) * 7);
        const rs = 2.4 + this._buildingHash(b, 50 + i) * (3.2 + dmg * 2.6);
        renderer.pushBox(rx, rs * 0.38, rz, rs, rs * 0.72, rs * 0.85, 0.22, 0.20, 0.19, 1, 0, this._buildingHash(b, 60 + i) * 1.4);
      }

      if (dmg > 0.72) {
        const glow = 0.35 + 0.2 * Math.sin(seed + h);
        renderer.pushBox(b.cx + side * b.w * 0.12, Math.min(h * 0.38, 12), b.cz + side * b.d * 0.1, 3.4, 2.2, 3.4, 0.92, 0.28, 0.08, 1, glow);
      }
    }

    _renderBuilding3D(renderer, time, b, showWindows, showDetail, showHeroDetail) {
      const h = b.curHeight;
      const flash = false;
      const dmg = 1 - b.hp / Math.max(1, b.maxHp);
      const char = 1 - Math.min(0.42, dmg * 0.48);
      const fR = b.wallColor[0] * char;
      const fG = b.wallColor[1] * char;
      const fB = b.wallColor[2] * char;
      const rR = b.roofColor[0] * char;
      const rG = b.roofColor[1] * char;
      const rB = b.roofColor[2] * char;
      const fEm = 0;

      if (b.type === 'stadium') {
        // Grand Tokyo Dome Arena landmark
        const drumH = h * 0.65;
        renderer.pushCylinder(b.cx, drumH * 0.5, b.cz, 0, 0, 0, b.w * 0.92, drumH, b.d * 0.92, fR, fG, fB, 1, fEm);
        renderer.pushCylinder(b.cx, drumH + 2.5, b.cz, 0, 0, 0, b.w * 0.96, 5, b.d * 0.96, 0.24, 0.28, 0.35, 1, 0);
        renderer.pushSphere(b.cx, drumH + 2, b.cz, b.w * 0.88, h * 0.72, b.d * 0.88, rR, rG, rB, 1, flash ? 0.8 : 0.14);
        if (showWindows && !flash) {
          renderer.pushCylinder(b.cx, drumH * 0.55, b.cz, 0, 0, 0, b.w * 0.94, 4.2, b.d * 0.94, b.windowColor[0], b.windowColor[1], b.windowColor[2], 0.9, 0.75);
        }
        if (showDetail) {
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const px = b.cx + sx * b.w * 0.42;
              const pz = b.cz + sz * b.d * 0.42;
              renderer.pushCylinder(px, drumH * 0.6 + 8, pz, 0, 0, 0, 4.5, 22, 4.5, 0.5, 0.55, 0.64, 1, 0);
              renderer.pushBox(px, drumH * 0.6 + 19, pz, 12, 5, 5, 1.0, 0.96, 0.84, 1, 0.95);
            }
          }
          if (showHeroDetail) {
            // Twin illuminated entry grandstands
            for (const ez of [-1, 1]) {
              renderer.pushBox(b.cx, 6, b.cz + ez * b.d * 0.49, b.w * 0.34, 12, 10, 0.28, 0.32, 0.38, 1, 0);
              renderer.pushBox(b.cx, 12.2, b.cz + ez * b.d * 0.50, b.w * 0.36, 2.2, 11, b.windowColor[0], b.windowColor[1], b.windowColor[2], 0.95, 0.6);
            }
          }
        }
        return;
      }

      if (b.type === 'landmark') {
        // Iconic Crimson & White Broadcast Observation Tower (Tokyo Tower inspired)
        const baseH = h * 0.40;
        const midH = h * 0.32;
        const topH = h * 0.28;
        renderer.pushBox(b.cx, baseH * 0.5, b.cz, b.w * 0.82, baseH, b.d * 0.82, fR, fG, fB, 1, fEm);
        renderer.pushBox(b.cx, baseH + 4, b.cz, b.w * 0.96, 8, b.d * 0.96, rR, rG, rB, 1, 0.35);
        renderer.pushBox(b.cx, baseH + midH * 0.5, b.cz, b.w * 0.46, midH, b.d * 0.46, fR, fG, fB, 1, fEm);
        renderer.pushBox(b.cx, baseH + midH + 3.5, b.cz, b.w * 0.60, 7, b.d * 0.60, rR, rG, rB, 1, 0.45);
        renderer.pushCylinder(b.cx, baseH + midH + topH * 0.5, b.cz, 0, 0, 0, 8, topH, 8, rR, rG, rB, 1, fEm);
        const blink = (Math.sin(time * 4.5) > 0) ? 1.0 : 0.25;
        renderer.pushSphere(b.cx, h + 4, b.cz, 5.2, 5.2, 5.2, 1.0, 0.28, 0.18, 1, blink);
        if (showHeroDetail) {
          // Four splayed steel corner piers anchoring observation plaza
          for (const px of [-1, 1]) {
            for (const pz of [-1, 1]) {
              renderer.pushBox(b.cx + px * b.w * 0.42, baseH * 0.24, b.cz + pz * b.d * 0.42, 12, baseH * 0.48, 12, fR * 0.92, fG * 0.92, fB * 0.92, 1, fEm);
            }
          }
        }
        if (showWindows && !flash) {
          renderer.pushBox(b.cx, baseH + 4, b.cz, b.w * 0.98, 3.6, b.d * 0.98, b.windowColor[0], b.windowColor[1], b.windowColor[2], 0.95, 0.85);
          renderer.pushBox(b.cx, baseH + midH + 3.5, b.cz, b.w * 0.62, 3.2, b.d * 0.62, b.windowColor[0], b.windowColor[1], b.windowColor[2], 0.95, 0.85);
        }
        return;
      }

      if (b.type === 'skyscraper' && b.variant === 1) {
        // Cylindrical glass corporate tower
        const tier1H = h * 0.72;
        const tier2H = h * 0.28;
        const rad = Math.min(b.w, b.d) * 0.88;
        renderer.pushCylinder(b.cx, tier1H * 0.5, b.cz, 0, 0, 0, rad, tier1H, rad, fR, fG, fB, 1, fEm);
        renderer.pushCylinder(b.cx, tier1H + tier2H * 0.5, b.cz, 0, 0, 0, rad * 0.70, tier2H, rad * 0.70, fR * 1.12, fG * 1.12, fB * 1.12, 1, fEm);
        renderer.pushCylinder(b.cx, h + 2, b.cz, 0, 0, 0, rad * 0.62, 4, rad * 0.62, rR, rG, rB, 1, 0);
        if (showDetail) {
          renderer.pushCylinder(b.cx, h + 15, b.cz, 0, 0, 0, 2.5, 24, 2.5, 0.68, 0.76, 0.86, 1, 0.2);
          renderer.pushSphere(b.cx, h + 27, b.cz, 4.0, 4.0, 4.0, 1.0, 0.24, 0.24, 1, 0.9);
          if (showHeroDetail) {
            // Mid-height dark structural mechanical belt + glowing crown collar
            renderer.pushCylinder(b.cx, tier1H, b.cz, 0, 0, 0, rad * 1.04, 4.0, rad * 1.04, rR, rG, rB, 1, 0);
            renderer.pushCylinder(b.cx, h - 1.5, b.cz, 0, 0, 0, rad * 0.73, 2.6, rad * 0.73, b.neonColor[0], b.neonColor[1], b.neonColor[2], 0.9, 0.7);
          }
        }
        if (showWindows && !flash) {
          const bands = Math.min(5, Math.max(2, Math.floor(tier1H / 24)));
          const win = b.windowColor;
          for (let band = 0; band < bands; band++) {
            const wy = 12 + band * ((tier1H - 14) / bands);
            renderer.pushCylinder(b.cx, wy, b.cz, 0, 0, 0, rad * 1.02, 3.2, rad * 1.02, win[0], win[1], win[2], 0.85, 0.60);
          }
        }
        return;
      }

      if (b.type === 'skyscraper' && b.variant === 2) {
        // Tiered Art-Deco / Shinjuku 3-stage setback supertall
        const h1 = h * 0.52;
        const h2 = h * 0.30;
        const h3 = h * 0.18;
        renderer.pushBox(b.cx, h1 * 0.5, b.cz, b.w, h1, b.d, fR, fG, fB, 1, fEm);
        renderer.pushBox(b.cx, h1 + h2 * 0.5, b.cz, b.w * 0.76, h2, b.d * 0.76, fR * 1.06, fG * 1.06, fB * 1.06, 1, fEm);
        renderer.pushBox(b.cx, h1 + h2 + h3 * 0.5, b.cz, b.w * 0.48, h3, b.d * 0.48, fR * 1.12, fG * 1.12, fB * 1.12, 1, fEm);
        renderer.pushBox(b.cx, h + 1.5, b.cz, b.w * 0.52, 3, b.d * 0.52, rR, rG, rB, 1, 0);
        if (showDetail) {
          renderer.pushCylinder(b.cx, h + 14, b.cz, 0, 0, 0, 2.4, 24, 2.4, 0.68, 0.76, 0.86, 1, 0.2);
          renderer.pushSphere(b.cx, h + 26, b.cz, 4.0, 4.0, 4.0, 0.35, 0.92, 1.0, 1, 0.95);
          if (showHeroDetail) {
            renderer.pushBox(b.cx, 5, b.cz + b.d * 0.51, b.w * 0.46, 3.2, 6, b.windowColor[0], b.windowColor[1], b.windowColor[2], 0.9, 0.55);
          }
        }
        if (showWindows && !flash) {
          const bands = Math.min(4, Math.max(2, Math.floor(h1 / 20)));
          const win = b.windowColor;
          for (let band = 0; band < bands; band++) {
            const wy = 11 + band * ((h1 - 12) / bands);
            renderer.pushBox(b.cx, wy, b.cz, b.w + 0.8, 3.0, b.d * 0.76, win[0], win[1], win[2], 0.85, 0.55);
            renderer.pushBox(b.cx, wy, b.cz, b.w * 0.76, 3.0, b.d + 0.8, win[0], win[1], win[2], 0.85, 0.55);
          }
          renderer.pushBox(b.cx, h1 + h2 * 0.5, b.cz, b.w * 0.78, 3.2, b.d * 0.58, win[0], win[1], win[2], 0.85, 0.65);
          renderer.pushBox(b.cx, h1 + h2 * 0.5, b.cz, b.w * 0.58, 3.2, b.d * 0.78, win[0], win[1], win[2], 0.85, 0.65);
        }
        return;
      }

      if (b.type === 'skyscraper' && b.variant === 3) {
        // Chiseled sloped-crown corporate supertall with twin spires & vertical glass atrium spine
        const shaftH = h * 0.84;
        const crownH = h * 0.16;
        renderer.pushBox(b.cx, shaftH * 0.5, b.cz, b.w, shaftH, b.d, fR, fG, fB, 1, fEm);
        renderer.pushWedge(b.cx, shaftH, b.cz, 0, 0, 0, b.w, crownH, b.d, rR * 1.18, rG * 1.18, rB * 1.18, 1, fEm);
        if (showDetail) {
          for (const sx of [-1, 1]) {
            renderer.pushCylinder(b.cx + sx * b.w * 0.24, shaftH + 14, b.cz, 0, 0, 0, 2.0, 28, 2.0, 0.72, 0.78, 0.88, 1, 0.2);
            renderer.pushSphere(b.cx + sx * b.w * 0.24, shaftH + 28, b.cz, 3.4, 3.4, 3.4, 1.0, 0.24, 0.24, 1, 0.9);
          }
        }
        if (showWindows && !flash) {
          const win = b.windowColor;
          const bands = Math.min(5, Math.max(2, Math.floor(shaftH / 22)));
          for (let band = 0; band < bands; band++) {
            const wy = 11 + band * ((shaftH - 14) / bands);
            renderer.pushBox(b.cx, wy, b.cz, b.w + 0.8, 3.0, b.d * 0.74, win[0], win[1], win[2], 0.85, 0.55);
            renderer.pushBox(b.cx, wy, b.cz, b.w * 0.74, 3.0, b.d + 0.8, win[0], win[1], win[2], 0.85, 0.55);
          }
          if (showHeroDetail) {
            renderer.pushBox(b.cx, shaftH * 0.5, b.cz, 5.0, shaftH * 0.88, b.d + 1.2, b.neonColor[0], b.neonColor[1], b.neonColor[2], 0.9, 0.65);
          }
        }
        return;
      }

      if (b.type === 'warehouse') {
        if (b.variant === 1) {
          // Clerestory hangar + pressurized spherical fuel storage tank
          const hallW = b.w * 0.68;
          const hallX = b.cx - b.w * 0.14;
          renderer.pushBox(hallX, h * 0.5, b.cz, hallW, h, b.d, fR, fG, fB, 1, fEm);
          renderer.pushBox(hallX, h + 3, b.cz, hallW * 0.52, 6, b.d * 0.78, rR, rG, rB, 1, 0);
          if (showDetail) {
            const tankR = Math.min(b.w * 0.26, b.d * 0.34);
            const tx = b.cx + b.w * 0.30;
            renderer.pushSphere(tx, tankR * 0.88 + 4, b.cz, tankR * 1.45, tankR * 1.35, tankR * 1.45, 0.78, 0.80, 0.84, 1, fEm);
            if (showHeroDetail) {
              renderer.pushCylinder(tx, 3.5, b.cz, 0, 0, 0, tankR * 0.55, 7, tankR * 0.55, 0.32, 0.35, 0.40, 1, 0);
            }
          }
          if (showWindows && !flash) {
            renderer.pushBox(hallX, h + 2.8, b.cz, hallW * 0.55, 2.4, b.d * 0.80, b.windowColor[0], b.windowColor[1], b.windowColor[2], 0.9, 0.65);
          }
          return;
        }
        // Industrial twin-bay sawtooth factory with smokestack + loading bay awning
        renderer.pushBox(b.cx, h * 0.5, b.cz, b.w, h, b.d, fR, fG, fB, 1, fEm);
        renderer.pushWedge(b.cx - b.w * 0.24, h, b.cz, 0, 0, 0, b.w * 0.52, 10, b.d + 1, rR, rG, rB, 1, 0);
        renderer.pushWedge(b.cx + b.w * 0.24, h, b.cz, 0, 0, 0, b.w * 0.52, 10, b.d + 1, rR, rG, rB, 1, 0);
        if (showDetail) {
          renderer.pushCylinder(b.cx + b.w * 0.28, h + 11, b.cz - b.d * 0.22, 0, 0, 0, 4.4, 22, 4.4, 0.34, 0.34, 0.38, 1, 0);
          renderer.pushCylinder(b.cx + b.w * 0.28, h + 20, b.cz - b.d * 0.22, 0, 0, 0, 4.8, 3.2, 4.8, 0.92, 0.36, 0.22, 1, 0.55);
          if (showHeroDetail) {
            renderer.pushBox(b.cx, h * 0.36, b.cz + b.d * 0.51, b.w * 0.72, 2.2, 5, 0.22, 0.24, 0.28, 1, 0);
          }
        }
        if (showWindows && !flash) {
          const win = b.windowColor;
          renderer.pushBox(b.cx, h * 0.68, b.cz, b.w + 0.8, 3.4, b.d * 0.66, win[0], win[1], win[2], 0.85, 0.45);
          renderer.pushBox(b.cx, h * 0.68, b.cz, b.w * 0.66, 3.4, b.d + 0.8, win[0], win[1], win[2], 0.85, 0.45);
        }
        return;
      }

      if (b.type === 'powerplant') {
        // Explosive reactor / thermal industrial station (2 distinct variants)
        const hallH = b.variant === 1 ? h * 0.66 : h;
        renderer.pushBox(b.cx, hallH * 0.5, b.cz, b.w, hallH, b.d, fR, fG, fB, 1, fEm);
        renderer.pushBox(b.cx, hallH + 1.2, b.cz, b.w + 2, 2.4, b.d + 2, rR, rG, rB, 1, 0);
        if (showDetail) {
          if (b.variant === 1) {
            // Containment dome reactor + exhaust stack
            const dRad = Math.min(b.w, b.d) * 0.44;
            renderer.pushSphere(b.cx - b.w * 0.10, hallH + 2, b.cz, dRad * 1.45, h * 0.68, dRad * 1.45, 0.62, 0.60, 0.58, 1, fEm);
            renderer.pushCylinder(b.cx + b.w * 0.28, hallH + 12, b.cz - b.d * 0.20, 0, 0, 0, 4.2, 24, 4.2, 0.78, 0.28, 0.20, 1, 0.22);
          } else {
            // Twin cooling stacks + interconnecting pipe + hazard beacon
            const stackR = Math.min(b.w, b.d) * 0.30;
            renderer.pushCylinder(b.cx - b.w * 0.18, h + 9, b.cz, 0, 0, 0, stackR, 16, stackR, 0.78, 0.28, 0.22, 1, 0.18);
            renderer.pushCylinder(b.cx + b.w * 0.18, h + 7.5, b.cz, 0, 0, 0, stackR * 0.86, 13, stackR * 0.86, 0.68, 0.26, 0.20, 1, 0.18);
            if (showHeroDetail) {
              renderer.pushCylinder(b.cx - b.w * 0.18, h + 17.5, b.cz, 0, 0, 0, stackR * 1.06, 2.2, stackR * 1.06, 0.28, 0.86, 1.0, 1, 0.75);
              renderer.pushCylinder(b.cx + b.w * 0.18, h + 14.5, b.cz, 0, 0, 0, stackR * 0.90, 2.0, stackR * 0.90, 0.28, 0.86, 1.0, 1, 0.75);
            }
          }
          renderer.pushBox(b.cx, hallH + 14.5, b.cz - b.d * 0.22, Math.min(b.w, b.d) * 0.26, 2.2, Math.min(b.w, b.d) * 0.26, 1.0, 0.82, 0.4, 1, 0.75);
        }
        if (showWindows && !flash) {
          const win = b.windowColor;
          renderer.pushBox(b.cx, hallH * 0.54, b.cz, b.w + 0.8, 3.4, b.d * 0.68, win[0], win[1], win[2], 0.88, 0.60);
          renderer.pushBox(b.cx, hallH * 0.54, b.cz, b.w * 0.68, 3.4, b.d + 0.8, win[0], win[1], win[2], 0.88, 0.60);
        }
        return;
      }

      if (b.type === 'commercial') {
        // Wide podium + offset upper hotel/retail block with vibrant neon signage
        const podH = h * 0.32;
        const upH = h - podH;
        const offX = (b.variant === 1 ? -1 : b.variant === 2 ? 1 : 0) * b.w * 0.08;
        renderer.pushBox(b.cx, podH * 0.5, b.cz, b.w, podH, b.d, fR * 0.88, fG * 0.88, fB * 0.88, 1, fEm);
        renderer.pushBox(b.cx + offX, podH + upH * 0.5, b.cz, b.w * 0.78, upH, b.d * 0.78, fR, fG, fB, 1, fEm);
        renderer.pushBox(b.cx + offX, h + 1.2, b.cz, b.w * 0.82, 2.4, b.d * 0.82, rR, rG, rB, 1, 0);
        if (showWindows && !flash) {
          const nc = b.neonColor;
          renderer.pushBox(b.cx, podH - 1.5, b.cz, b.w + 1.4, 3.2, b.d + 1.4, nc[0], nc[1], nc[2], 0.95, 0.85);
          const win = b.windowColor;
          const bands = Math.min(3, Math.max(1, Math.floor(upH / 16)));
          for (let band = 0; band < bands; band++) {
            const wy = podH + 8 + band * ((upH - 10) / bands);
            renderer.pushBox(b.cx + offX, wy, b.cz, b.w * 0.80, 2.8, b.d * 0.56, win[0], win[1], win[2], 0.85, 0.55);
            renderer.pushBox(b.cx + offX, wy, b.cz, b.w * 0.56, 2.8, b.d * 0.80, win[0], win[1], win[2], 0.85, 0.55);
          }
          if (showHeroDetail) {
            if (b.variant === 1) {
              // Vertical neon blade sign on side facade
              renderer.pushBox(b.cx + offX + b.w * 0.42, podH + upH * 0.52, b.cz + b.d * 0.24, 3.2, upH * 0.65, 5.2, nc[0], nc[1], nc[2], 0.95, 0.9);
            } else if (b.variant === 2) {
              // Glowing glass rooftop arcade monitor
              renderer.pushBox(b.cx + offX, h + 4.5, b.cz, b.w * 0.50, 4.2, b.d * 0.50, nc[0], nc[1], nc[2], 0.9, 0.6);
            } else {
              // Storefront marquee awning
              renderer.pushBox(b.cx, 5.0, b.cz + b.d * 0.52, b.w * 0.62, 2.6, 5.5, nc[0], nc[1], nc[2], 0.92, 0.7);
            }
          }
        }
        return;
      }

      if (b.type === 'office' && b.variant === 2) {
        // Brutalist Twin-Wing Office joined by an elevated glowing skybridge
        const wingW = b.w * 0.36;
        const offX = b.w * 0.28;
        renderer.pushBox(b.cx - offX, h * 0.5, b.cz, wingW, h, b.d, fR, fG, fB, 1, fEm);
        renderer.pushBox(b.cx + offX, h * 0.5, b.cz, wingW, h, b.d, fR, fG, fB, 1, fEm);
        renderer.pushBox(b.cx, h * 0.58, b.cz, b.w * 0.36, 12, b.d * 0.58, rR * 1.12, rG * 1.12, rB * 1.12, 1, fEm);
        renderer.pushBox(b.cx - offX, h + 1.2, b.cz, wingW + 2, 2.4, b.d + 2, rR, rG, rB, 1, 0);
        renderer.pushBox(b.cx + offX, h + 1.2, b.cz, wingW + 2, 2.4, b.d + 2, rR, rG, rB, 1, 0);
        if (showWindows && !flash) {
          const win = b.windowColor;
          renderer.pushBox(b.cx, h * 0.58, b.cz, b.w * 0.36, 4.2, b.d * 0.61, win[0], win[1], win[2], 0.9, 0.65);
          const bands = Math.min(4, Math.max(2, Math.floor(h / 22)));
          for (let band = 0; band < bands; band++) {
            const wy = 11 + band * ((h - 14) / bands);
            renderer.pushBox(b.cx - offX, wy, b.cz, wingW + 0.8, 3.0, b.d * 0.72, win[0], win[1], win[2], 0.85, 0.55);
            renderer.pushBox(b.cx + offX, wy, b.cz, wingW + 0.8, 3.0, b.d * 0.72, win[0], win[1], win[2], 0.85, 0.55);
          }
        }
        return;
      }

      if (b.type === 'residential' && b.variant === 2) {
        // Asymmetric terrace courtyard mid-rise
        const lowH = h * 0.58;
        const highW = b.w * 0.60;
        const offX = -b.w * 0.16;
        renderer.pushBox(b.cx, lowH * 0.5, b.cz, b.w, lowH, b.d, fR * 0.94, fG * 0.94, fB * 0.94, 1, fEm);
        renderer.pushBox(b.cx + offX, h * 0.5, b.cz, highW, h, b.d * 0.82, fR * 1.04, fG * 1.04, fB * 1.04, 1, fEm);
        renderer.pushBox(b.cx + offX, h + 1.2, b.cz, highW + 1.6, 2.2, b.d * 0.84, rR, rG, rB, 1, 0);
        if (showDetail) {
          renderer.pushBox(b.cx + b.w * 0.22, lowH + 2.5, b.cz, 9, 4, 8, 0.34, 0.38, 0.44, 1, 0);
        }
        if (showWindows && !flash) {
          const win = b.windowColor;
          renderer.pushBox(b.cx, lowH * 0.45, b.cz, b.w + 0.8, 3.2, b.d * 0.70, win[0], win[1], win[2], 0.85, 0.50);
          renderer.pushBox(b.cx + offX, h * 0.76, b.cz, highW + 0.8, 3.2, b.d * 0.64, win[0], win[1], win[2], 0.85, 0.55);
        }
        return;
      }

      // Standard tower massing (skyscraper variant 0, office variants 0/1, residential variants 0/1)
      renderer.pushBox(b.cx, h * 0.5, b.cz, b.w, h, b.d, fR, fG, fB, 1, fEm);
      renderer.pushBox(b.cx, h + 1.2, b.cz, b.w + 2, 2.4, b.d + 2, rR, rG, rB, 1, 0);

      // Rooftop & facade architectural details (scaled across detailCullSq / heroDetailCullSq)
      if (showDetail) {
        if (b.type === 'skyscraper') {
          renderer.pushBox(b.cx, h + 6, b.cz, b.w * 0.52, 8, b.d * 0.52, rR * 1.1, rG * 1.1, rB * 1.1, 1, 0);
          renderer.pushCylinder(b.cx, h + 19, b.cz, 0, 0, 0, 2.5, 20, 2.5, 0.65, 0.72, 0.82, 1, 0.15);
          renderer.pushSphere(b.cx, h + 29, b.cz, 4.2, 4.2, 4.2, 1.0, 0.25, 0.25, 1, 0.9);
          if (showHeroDetail) {
            // Facade mullions & rooftop perimeter accent
            renderer.pushBox(b.cx, h * 0.5, b.cz, 4.5, h * 0.94, b.d + 1.2, rR * 1.15, rG * 1.15, rB * 1.15, 1, 0);
          }
        } else if (b.type === 'residential' && b.variant === 1) {
          // Sloped pitched townhouse roof + brick chimney + warm porch awning
          renderer.pushWedge(b.cx, h + 2.4, b.cz, 0, 0, 0, b.w + 1, 9, b.d + 1, rR * 1.15, rG * 1.05, rB * 1.05, 1, 0);
          if (showHeroDetail) {
            renderer.pushBox(b.cx + b.w * 0.24, h + 9, b.cz - b.d * 0.18, 5, 7, 5, 0.36, 0.24, 0.22, 1, 0);
          }
        } else if (b.type === 'office' && b.variant === 1) {
          // Rooftop Helipad corporate building + lobby awning
          renderer.pushCylinder(b.cx, h + 2.8, b.cz, 0, 0, 0, Math.min(b.w, b.d) * 0.52, 1.6, Math.min(b.w, b.d) * 0.52, 0.28, 0.34, 0.42, 1, 0);
          if (showHeroDetail) {
            renderer.pushCylinder(b.cx, h + 3.8, b.cz, 0, 0, 0, Math.min(b.w, b.d) * 0.34, 0.8, Math.min(b.w, b.d) * 0.34, 1.0, 0.78, 0.24, 0.9, 0.65);
          }
        } else {
          // Rooftop stairwell penthouse & cylindrical water tank (residential) or twin HVAC array (office)
          renderer.pushBox(b.cx - b.w * 0.18, h + 4, b.cz - b.d * 0.15, 10, 4, 8, 0.34, 0.38, 0.44, 1, 0);
          if (b.type === 'office') {
            renderer.pushBox(b.cx + b.w * 0.16, h + 3.2, b.cz + b.d * 0.16, 8, 2.6, 8, 0.28, 0.34, 0.42, 1, 0);
            if (showHeroDetail) {
              renderer.pushBox(b.cx, 5.2, b.cz + b.d * 0.51, b.w * 0.48, 2.6, 5, b.windowColor[0], b.windowColor[1], b.windowColor[2], 0.88, 0.50);
            }
          } else if (showHeroDetail) {
            // Classic rooftop cylindrical water tank on Japanese manshon apartments
            renderer.pushCylinder(b.cx + b.w * 0.20, h + 6.5, b.cz + b.d * 0.18, 0, 0, 0, 4.4, 7.2, 4.4, 0.64, 0.68, 0.74, 1, 0);
          }
        }
      }

      // Lit horizontal window bands (skipped on distant silhouettes)
      if (!flash && h > 20 && showWindows) {
        const bands = Math.min(6, Math.max(1, Math.floor(h / 22)));
        const win = b.windowColor;
        for (let band = 0; band < bands; band++) {
          const wy = 11 + band * ((h - 14) / bands);
          renderer.pushBox(b.cx, wy, b.cz, b.w + 0.8, 3.2, b.d * 0.76, win[0], win[1], win[2], 0.85, 0.55);
          renderer.pushBox(b.cx, wy, b.cz, b.w * 0.76, 3.2, b.d + 0.8, win[0], win[1], win[2], 0.85, 0.55);
        }
      }
    }
  }

  return { CityMap3D, BUILDING_TYPES };
})();
