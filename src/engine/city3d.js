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
    constructor(width = 3840, depth = 2540) {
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
          const isSpawnPark = blockCol === 6 && blockRow === 6;
          const isStadiumBlock = (blockCol === 4 && blockRow === 5) || (blockCol === 10 && blockRow === 3);
          const isTowerBlock = (blockCol === 8 && blockRow === 4);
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
      const distDowntown = Math.hypot(col - 6.5, row - 3.8);
      const isHarborOrIndustrial = row >= 7 || col <= 1 || col >= 12;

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
          if (distDowntown < 2.4 && roll < 0.58) {
            typeKey = 'skyscraper';
          } else if (isHarborOrIndustrial) {
            if (roll < 0.34) typeKey = 'warehouse';
            else if (roll < 0.52) typeKey = 'powerplant';
            else if (roll < 0.72) typeKey = 'commercial';
            else if (roll < 0.86) typeKey = 'office';
          } else {
            if (roll < 0.11) typeKey = 'powerplant';
            else if (roll < 0.24) typeKey = 'commercial';
            else if (roll < 0.48) typeKey = 'office';
            else if (roll < 0.64) typeKey = 'skyscraper';
            else if (roll < 0.72) typeKey = 'warehouse';
          }

          const spec = BUILDING_TYPES[typeKey];
          const wallColor = spec.wallColors[Math.floor(Math.random() * spec.wallColors.length)];
          const roofColor = spec.roofColors[Math.floor(Math.random() * spec.roofColors.length)];
          const height = spec.heightMin + Math.random() * (spec.heightMax - spec.heightMin);
          const b = {
            id: `b_${this.buildings.length}`,
            type: typeKey,
            variant: Math.floor(Math.random() * 3),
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
            const t = MathUtil.rayIntersectsBox3D(
              ox, oy, oz, dx, dy, dz,
              b.x, 0, b.z, b.x + b.w, b.curHeight, b.z + b.d
            );
            if (t >= 0 && t < bestT) bestT = t;
          }
        }
      }
      return bestT;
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
      building.curHeight = building.height * (0.3 + 0.7 * (building.hp / building.maxHp));
      building.hitFlash = 0.14;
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
      const rb = {
        cx: building.cx,
        cz: building.cz,
        w: building.w,
        d: building.d,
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

    update(dt, vfx) {
      for (let i = this.damagedBuildings.length - 1; i >= 0; i--) {
        const b = this.damagedBuildings[i];
        if (b.destroyed) {
          this.damagedBuildings.splice(i, 1);
          continue;
        }
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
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

    render3D(renderer, time, focusX, focusZ, cullRadius) {
      const cullSq = cullRadius * cullRadius;
      const windowCullSq = (cullRadius * 0.72) * (cullRadius * 0.72);
      const detailCullSq = (cullRadius * 0.86) * (cullRadius * 0.86);
      const landDepth = this.depth - this.bayDepth;

      const c0 = MathUtil.clamp(Math.floor((focusX - cullRadius - 120) / this.cellSize), 0, this.gridCols - 1);
      const c1 = MathUtil.clamp(Math.floor((focusX + cullRadius + 120) / this.cellSize), 0, this.gridCols - 1);
      const r0 = MathUtil.clamp(Math.floor((focusZ - cullRadius - 120) / this.cellSize), 0, this.gridRows - 1);
      const r1 = MathUtil.clamp(Math.floor((focusZ + cullRadius + 120) / this.cellSize), 0, this.gridRows - 1);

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
            renderer.pushBox(rb.cx, 0.5, rb.cz, rb.w, 1.0, rb.d, 0.10, 0.11, 0.14, 1, 0);
            for (let j = 0; j < rb.chunks.length; j++) {
              const c = rb.chunks[j];
              renderer.pushBox(c.x, c.sy * 0.5, c.z, c.sx, c.sy, c.sz, c.c, c.c + 0.02, c.c + 0.05, 1, 0, c.rot);
            }
          }
          const tList = this.treeGrid[cell];
          for (let i = 0; i < tList.length; i++) {
            const t = tList[i];
            if (!t.alive) continue;
            const dx = t.x - focusX, dz = t.z - focusZ;
            if (dx * dx + dz * dz > cullSq) continue;
            renderer.pushCylinder(t.x, t.h * 0.24, t.z, 0, 0, 0, t.r * 0.45, t.h * 0.48, t.r * 0.45, 0.34, 0.23, 0.15, 1, 0);
            renderer.pushSphere(t.x, t.h * 0.65, t.z, t.r * 1.9, t.h * 0.58, t.r * 1.9, 0.19, 0.44, 0.24, 1, 0);
          }
        }
      }

      // 3D Destructible Buildings via spatial grid (with stamp deduplication)
      const qId = ++this._queryStamp;
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const bList = this.grid[row * this.gridCols + col];
          for (let i = 0; i < bList.length; i++) {
            const b = bList[i];
            if (b.destroyed || b._qId === qId) continue;
            b._qId = qId;
            const dx = b.cx - focusX, dz = b.cz - focusZ;
            const dSq = dx * dx + dz * dz;
            if (dSq > cullSq) continue;

            this._renderBuilding3D(renderer, time, b, dSq <= windowCullSq, dSq <= detailCullSq);
          }
        }
      }
    }

    _renderBuilding3D(renderer, time, b, showWindows, showDetail) {
      const h = b.curHeight;
      const flash = b.hitFlash > 0;
      const fR = flash ? 1.0 : b.wallColor[0];
      const fG = flash ? 0.92 : b.wallColor[1];
      const fB = flash ? 0.85 : b.wallColor[2];
      const rR = flash ? 1.0 : b.roofColor[0];
      const rG = flash ? 0.92 : b.roofColor[1];
      const rB = flash ? 0.85 : b.roofColor[2];
      const fEm = flash ? 0.8 : 0;

      if (b.type === 'stadium') {
        // Grand Tokyo Dome Arena landmark
        const drumH = h * 0.65;
        renderer.pushCylinder(b.cx, drumH * 0.5, b.cz, 0, 0, 0, b.w * 0.92, drumH, b.d * 0.92, fR, fG, fB, 1, fEm);
        renderer.pushCylinder(b.cx, drumH + 2.5, b.cz, 0, 0, 0, b.w * 0.96, 5, b.d * 0.96, 0.24, 0.28, 0.35, 1, 0);
        // Illuminated cable-supported arena dome cap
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

      if (b.type === 'warehouse') {
        // Industrial sawtooth / gabled factory with smokestack
        renderer.pushBox(b.cx, h * 0.5, b.cz, b.w, h, b.d, fR, fG, fB, 1, fEm);
        renderer.pushWedge(b.cx, h + 5.5, b.cz, (b.variant & 1) ? 0 : Math.PI * 0.5, 0, 0, b.w + 1, 11, b.d + 1, rR, rG, rB, 1, 0);
        if (showDetail) {
          renderer.pushCylinder(b.cx + b.w * 0.28, h + 11, b.cz - b.d * 0.22, 0, 0, 0, 4.4, 22, 4.4, 0.34, 0.34, 0.38, 1, 0);
          renderer.pushCylinder(b.cx + b.w * 0.28, h + 20, b.cz - b.d * 0.22, 0, 0, 0, 4.8, 3.2, 4.8, 0.92, 0.36, 0.22, 1, 0.55);
        }
        if (showWindows && !flash) {
          const win = b.windowColor;
          renderer.pushBox(b.cx, h * 0.68, b.cz, b.w + 0.8, 3.4, b.d * 0.66, win[0], win[1], win[2], 0.85, 0.45);
          renderer.pushBox(b.cx, h * 0.68, b.cz, b.w * 0.66, 3.4, b.d + 0.8, win[0], win[1], win[2], 0.85, 0.45);
        }
        return;
      }

      if (b.type === 'commercial') {
        // Wide podium + offset upper hotel/retail block with glowing neon marquee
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
        }
        return;
      }

      // Main building tower (standard skyscraper variant 0, office, powerplant, residential)
      renderer.pushBox(b.cx, h * 0.5, b.cz, b.w, h, b.d, fR, fG, fB, 1, fEm);
      renderer.pushBox(b.cx, h + 1.2, b.cz, b.w + 2, 2.4, b.d + 2, rR, rG, rB, 1, 0);

      // Rooftop details (skipped past 86% cull radius)
      if (showDetail) {
        if (b.explosive) {
          // Twin nuclear/thermal reactor cooling stacks + hazard beacon
          const stackR = Math.min(b.w, b.d) * 0.28;
          renderer.pushCylinder(b.cx - b.w * 0.16, h + 8, b.cz, 0, 0, 0, stackR, 12, stackR, 0.82, 0.28, 0.22, 1, 0.2);
          renderer.pushCylinder(b.cx + b.w * 0.18, h + 6.5, b.cz, 0, 0, 0, stackR * 0.82, 9, stackR * 0.82, 0.72, 0.26, 0.20, 1, 0.2);
          renderer.pushBox(b.cx, h + 14.5, b.cz - b.d * 0.18, Math.min(b.w, b.d) * 0.28, 2.2, Math.min(b.w, b.d) * 0.28, 1.0, 0.82, 0.4, 1, 0.75);
        } else if (b.type === 'skyscraper') {
          renderer.pushBox(b.cx, h + 6, b.cz, b.w * 0.52, 8, b.d * 0.52, rR * 1.1, rG * 1.1, rB * 1.1, 1, 0);
          renderer.pushCylinder(b.cx, h + 19, b.cz, 0, 0, 0, 2.5, 20, 2.5, 0.65, 0.72, 0.82, 1, 0.15);
          renderer.pushSphere(b.cx, h + 29, b.cz, 4.2, 4.2, 4.2, 1.0, 0.25, 0.25, 1, 0.9);
        } else if (b.type === 'residential' && b.variant === 1) {
          // Sloped pitched townhouse roof
          renderer.pushWedge(b.cx, h + 5.5, b.cz, 0, 0, 0, b.w + 1, 9, b.d + 1, rR * 1.15, rG * 1.05, rB * 1.05, 1, 0);
        } else {
          // Rooftop HVAC & stairwell penthouse
          renderer.pushBox(b.cx - b.w * 0.18, h + 4, b.cz - b.d * 0.15, 10, 4, 8, 0.34, 0.38, 0.44, 1, 0);
          if (b.type === 'office') {
            renderer.pushBox(b.cx + b.w * 0.16, h + 3.2, b.cz + b.d * 0.16, 8, 2.6, 8, 0.28, 0.34, 0.42, 1, 0);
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
