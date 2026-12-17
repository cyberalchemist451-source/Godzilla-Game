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
            if (b.moltenCuts && b.moltenCuts.length > 0) {
              this._renderMoltenScars3D(renderer, time, b);
            }
          }
        }
      }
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
          } else if (b.type === 'commercial' && scarY > h * 0.32) {
            fx += (b.variant === 1 ? -1 : b.variant === 2 ? 1 : 0) * b.w * 0.08;
            fw *= 0.78; fd *= 0.78;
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
