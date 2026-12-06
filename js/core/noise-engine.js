/* Motor puro de generación. No depende del DOM, Canvas ni del estado de la UI. */
(function (root) {
    'use strict';

    const C = root.NoiseCore;
    if (!C) throw new Error('NoiseCore debe cargarse antes que NoiseEngine');

    const BASE_FREQUENCY = 4;
    const OFFSET_SCALE = 0.001;
    const GRAD3 = [
        [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
        [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
        [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]
    ];
    const GRAD4 = [
        [0, 1, 1, 1], [0, 1, 1, -1], [0, 1, -1, 1], [0, 1, -1, -1],
        [0, -1, 1, 1], [0, -1, 1, -1], [0, -1, -1, 1], [0, -1, -1, -1],
        [1, 0, 1, 1], [1, 0, 1, -1], [1, 0, -1, 1], [1, 0, -1, -1],
        [-1, 0, 1, 1], [-1, 0, 1, -1], [-1, 0, -1, 1], [-1, 0, -1, -1],
        [1, 1, 0, 1], [1, 1, 0, -1], [1, -1, 0, 1], [1, -1, 0, -1],
        [-1, 1, 0, 1], [-1, 1, 0, -1], [-1, -1, 0, 1], [-1, -1, 0, -1],
        [1, 1, 1, 0], [1, 1, -1, 0], [1, -1, 1, 0], [1, -1, -1, 0],
        [-1, 1, 1, 0], [-1, 1, -1, 0], [-1, -1, 1, 0], [-1, -1, -1, 0]
    ];

    function perlinGradient2(hash, x, y) {
        const h = hash & 15;
        const u = h < 8 ? x : y;
        const v = h < 4 ? y : h === 12 || h === 14 ? x : 0;
        return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    }

    function perlinGradient4(hash, x, y, z, w) {
        const h = hash & 31;
        const u = h < 24 ? x : y;
        const v = h < 16 ? y : z;
        const t = h < 8 ? z : w;
        return ((h & 1) === 0 ? u : -u) +
            ((h & 2) === 0 ? v : -v) +
            ((h & 4) === 0 ? t : -t);
    }

    /* Ruido de valor: interpola un hash entero en la retícula (no usa gradientes). */
    function valueNoise2(x, y, seed) {
        const floorX = Math.floor(x);
        const floorY = Math.floor(y);
        const tx = C.fade(x - floorX);
        const ty = C.fade(y - floorY);
        const top = C.lerp(C.hash2(floorX, floorY, seed), C.hash2(floorX + 1, floorY, seed), tx);
        const bottom = C.lerp(C.hash2(floorX, floorY + 1, seed), C.hash2(floorX + 1, floorY + 1, seed), tx);
        return C.lerp(top, bottom, ty) * 2 - 1;
    }

    function valueNoise4(x, y, z, w, seed) {
        const floorX = Math.floor(x);
        const floorY = Math.floor(y);
        const floorZ = Math.floor(z);
        const floorW = Math.floor(w);
        const tx = C.fade(x - floorX);
        const ty = C.fade(y - floorY);
        const tz = C.fade(z - floorZ);
        const tw = C.fade(w - floorW);
        const corner = (dx, dy, dz, dw) => C.hash2(
            floorX + dx + Math.imul(floorZ + dz, 0x1F123BB5),
            floorY + dy + Math.imul(floorW + dw, 0x5F356495),
            seed
        );
        const lerpW = (dx, dy, dz) => C.lerp(corner(dx, dy, dz, 0), corner(dx, dy, dz, 1), tw);
        const lerpZ = (dx, dy) => C.lerp(lerpW(dx, dy, 0), lerpW(dx, dy, 1), tz);
        const lerpY = dx => C.lerp(lerpZ(dx, 0), lerpZ(dx, 1), ty);
        return C.lerp(lerpY(0), lerpY(1), tx) * 2 - 1;
    }

    function perlinNoise2(x, y, p) {
        const floorX = Math.floor(x);
        const floorY = Math.floor(y);
        const X = floorX & 255;
        const Y = floorY & 255;
        x -= floorX;
        y -= floorY;
        const u = C.fade(x);
        const v = C.fade(y);
        const A = p[X] + Y;
        const B = p[X + 1] + Y;
        const AA = p[A];
        const AB = p[A + 1];
        const BA = p[B];
        const BB = p[B + 1];
        const x1 = C.lerp(perlinGradient2(p[AA], x, y), perlinGradient2(p[BA], x - 1, y), u);
        const x2 = C.lerp(perlinGradient2(p[AB], x, y - 1), perlinGradient2(p[BB], x - 1, y - 1), u);
        return C.lerp(x1, x2, v);
    }

    function perlinNoise4(x, y, z, w, p) {
        const floorX = Math.floor(x);
        const floorY = Math.floor(y);
        const floorZ = Math.floor(z);
        const floorW = Math.floor(w);
        const X = floorX & 255;
        const Y = floorY & 255;
        const Z = floorZ & 255;
        const W = floorW & 255;
        x -= floorX;
        y -= floorY;
        z -= floorZ;
        w -= floorW;
        const u = C.fade(x);
        const v = C.fade(y);
        const t = C.fade(z);
        const s = C.fade(w);
        const values = new Float64Array(16);

        for (let corner = 0; corner < 16; corner++) {
            const dx = corner & 1;
            const dy = (corner >> 1) & 1;
            const dz = (corner >> 2) & 1;
            const dw = (corner >> 3) & 1;
            const hash = p[p[p[p[X + dx] + Y + dy] + Z + dz] + W + dw];
            values[corner] = perlinGradient4(hash, x - dx, y - dy, z - dz, w - dw);
        }
        for (let i = 0; i < 8; i++) values[i] = C.lerp(values[i * 2], values[i * 2 + 1], u);
        for (let i = 0; i < 4; i++) values[i] = C.lerp(values[i * 2], values[i * 2 + 1], v);
        for (let i = 0; i < 2; i++) values[i] = C.lerp(values[i * 2], values[i * 2 + 1], t);
        return C.lerp(values[0], values[1], s) * 0.75;
    }

    function simplexNoise2(xin, yin, p, permMod12) {
        const F2 = 0.5 * (Math.sqrt(3) - 1);
        const G2 = (3 - Math.sqrt(3)) / 6;
        const skew = (xin + yin) * F2;
        const i = Math.floor(xin + skew);
        const j = Math.floor(yin + skew);
        const unskew = (i + j) * G2;
        const x0 = xin - (i - unskew);
        const y0 = yin - (j - unskew);
        const i1 = x0 > y0 ? 1 : 0;
        const j1 = x0 > y0 ? 0 : 1;
        const x1 = x0 - i1 + G2;
        const y1 = y0 - j1 + G2;
        const x2 = x0 - 1 + 2 * G2;
        const y2 = y0 - 1 + 2 * G2;
        const ii = i & 255;
        const jj = j & 255;
        const gi0 = permMod12[ii + p[jj]];
        const gi1 = permMod12[ii + i1 + p[jj + j1]];
        const gi2 = permMod12[ii + 1 + p[jj + 1]];
        let total = 0;
        let t0 = 0.5 - x0 * x0 - y0 * y0;
        if (t0 >= 0) {
            t0 *= t0;
            total += t0 * t0 * (GRAD3[gi0][0] * x0 + GRAD3[gi0][1] * y0);
        }
        let t1 = 0.5 - x1 * x1 - y1 * y1;
        if (t1 >= 0) {
            t1 *= t1;
            total += t1 * t1 * (GRAD3[gi1][0] * x1 + GRAD3[gi1][1] * y1);
        }
        let t2 = 0.5 - x2 * x2 - y2 * y2;
        if (t2 >= 0) {
            t2 *= t2;
            total += t2 * t2 * (GRAD3[gi2][0] * x2 + GRAD3[gi2][1] * y2);
        }
        return 70 * total;
    }

    function simplexNoise3(xin, yin, zin, p, permMod12) {
        const F3 = 1 / 3;
        const G3 = 1 / 6;
        const skew = (xin + yin + zin) * F3;
        const i = Math.floor(xin + skew);
        const j = Math.floor(yin + skew);
        const k = Math.floor(zin + skew);
        const unskew = (i + j + k) * G3;
        const x0 = xin - (i - unskew);
        const y0 = yin - (j - unskew);
        const z0 = zin - (k - unskew);
        let i1, j1, k1, i2, j2, k2;
        if (x0 >= y0) {
            if (y0 >= z0) {
                i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
            } else if (x0 >= z0) {
                i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1;
            } else {
                i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1;
            }
        } else {
            if (y0 < z0) {
                i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1;
            } else if (x0 < z0) {
                i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1;
            } else {
                i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
            }
        }
        const x1 = x0 - i1 + G3;
        const y1 = y0 - j1 + G3;
        const z1 = z0 - k1 + G3;
        const x2 = x0 - i2 + 2 * G3;
        const y2 = y0 - j2 + 2 * G3;
        const z2 = z0 - k2 + 2 * G3;
        const x3 = x0 - 1 + 3 * G3;
        const y3 = y0 - 1 + 3 * G3;
        const z3 = z0 - 1 + 3 * G3;
        const ii = i & 255;
        const jj = j & 255;
        const kk = k & 255;
        const gi0 = permMod12[ii + p[jj + p[kk]]];
        const gi1 = permMod12[ii + i1 + p[jj + j1 + p[kk + k1]]];
        const gi2 = permMod12[ii + i2 + p[jj + j2 + p[kk + k2]]];
        const gi3 = permMod12[ii + 1 + p[jj + 1 + p[kk + 1]]];
        const corners = [
            [gi0, x0, y0, z0], [gi1, x1, y1, z1],
            [gi2, x2, y2, z2], [gi3, x3, y3, z3]
        ];
        let total = 0;
        for (const corner of corners) {
            let contribution = 0.6 - corner[1] * corner[1] - corner[2] * corner[2] - corner[3] * corner[3];
            if (contribution >= 0) {
                contribution *= contribution;
                const gradient = GRAD3[corner[0]];
                total += contribution * contribution *
                    (gradient[0] * corner[1] + gradient[1] * corner[2] + gradient[2] * corner[3]);
            }
        }
        return 32 * total;
    }

    function simplexNoise4(x, y, z, w, p, permMod32) {
        const F4 = (Math.sqrt(5) - 1) / 4;
        const G4 = (5 - Math.sqrt(5)) / 20;
        const skew = (x + y + z + w) * F4;
        const i = Math.floor(x + skew);
        const j = Math.floor(y + skew);
        const k = Math.floor(z + skew);
        const l = Math.floor(w + skew);
        const unskew = (i + j + k + l) * G4;
        const x0 = x - (i - unskew);
        const y0 = y - (j - unskew);
        const z0 = z - (k - unskew);
        const w0 = w - (l - unskew);
        let rankX = 0, rankY = 0, rankZ = 0, rankW = 0;
        if (x0 > y0) rankX++; else rankY++;
        if (x0 > z0) rankX++; else rankZ++;
        if (x0 > w0) rankX++; else rankW++;
        if (y0 > z0) rankY++; else rankZ++;
        if (y0 > w0) rankY++; else rankW++;
        if (z0 > w0) rankZ++; else rankW++;
        const i1 = rankX >= 3 ? 1 : 0;
        const j1 = rankY >= 3 ? 1 : 0;
        const k1 = rankZ >= 3 ? 1 : 0;
        const l1 = rankW >= 3 ? 1 : 0;
        const i2 = rankX >= 2 ? 1 : 0;
        const j2 = rankY >= 2 ? 1 : 0;
        const k2 = rankZ >= 2 ? 1 : 0;
        const l2 = rankW >= 2 ? 1 : 0;
        const i3 = rankX >= 1 ? 1 : 0;
        const j3 = rankY >= 1 ? 1 : 0;
        const k3 = rankZ >= 1 ? 1 : 0;
        const l3 = rankW >= 1 ? 1 : 0;
        const coordinates = [
            [x0, y0, z0, w0, 0, 0, 0, 0],
            [x0 - i1 + G4, y0 - j1 + G4, z0 - k1 + G4, w0 - l1 + G4, i1, j1, k1, l1],
            [x0 - i2 + 2 * G4, y0 - j2 + 2 * G4, z0 - k2 + 2 * G4, w0 - l2 + 2 * G4, i2, j2, k2, l2],
            [x0 - i3 + 3 * G4, y0 - j3 + 3 * G4, z0 - k3 + 3 * G4, w0 - l3 + 3 * G4, i3, j3, k3, l3],
            [x0 - 1 + 4 * G4, y0 - 1 + 4 * G4, z0 - 1 + 4 * G4, w0 - 1 + 4 * G4, 1, 1, 1, 1]
        ];
        const ii = i & 255;
        const jj = j & 255;
        const kk = k & 255;
        const ll = l & 255;
        let total = 0;
        for (const q of coordinates) {
            let contribution = 0.6 - q[0] * q[0] - q[1] * q[1] - q[2] * q[2] - q[3] * q[3];
            if (contribution < 0) continue;
            contribution *= contribution;
            const gi = permMod32[ii + q[4] + p[jj + q[5] + p[kk + q[6] + p[ll + q[7]]]]];
            const gradient = GRAD4[gi];
            total += contribution * contribution *
                (gradient[0] * q[0] + gradient[1] * q[1] + gradient[2] * q[2] + gradient[3] * q[3]);
        }
        return 27 * total;
    }

    function fbmParameters(options, warp) {
        return {
            octaves: warp ? options.warpOctaves : options.octaves,
            persistence: warp ? 0.5 : options.persistence,
            lacunarity: warp ? 2 : options.lacunarity,
            frequency: warp ? options.warpFrequency : options.frequency,
            outputAmplitude: warp ? 1 : options.amplitude
        };
    }

    function fbm(noise, coordinates, p, options, warp = false, permMod = null) {
        const parameters = fbmParameters(options, warp);
        const mode = warp ? 'fbm' : (options.fractalMode || 'fbm');
        let total = 0;
        let amplitude = 1;
        let maxValue = 0;
        let frequency = parameters.frequency;
        for (let octave = 0; octave < parameters.octaves; octave++) {
            const scaled = coordinates.map(value => value * frequency);
            let value = noise(...scaled, p, permMod);
            if (mode === 'turbulence') value = Math.abs(value);
            else if (mode === 'billow') value = Math.sqrt(Math.abs(value));
            else if (mode === 'ridged') value = Math.pow(1 - Math.abs(value), 2);
            total += value * amplitude;
            maxValue += amplitude;
            amplitude *= parameters.persistence;
            frequency *= parameters.lacunarity;
        }
        if (maxValue <= 0) return 0;
        let normalized = total / maxValue;
        if (mode === 'turbulence' || mode === 'billow' || mode === 'ridged') normalized = normalized * 2 - 1;
        return normalized * parameters.outputAmplitude;
    }

    function torus(u, v, radius, slice = 0) {
        const angleX = u * C.TAU;
        const angleY = v * C.TAU;
        return [
            Math.cos(angleX) * radius,
            Math.sin(angleX) * radius,
            Math.cos(angleY) * radius + slice,
            Math.sin(angleY) * radius + slice
        ];
    }

    function periodicWarp(u, v, radius, p, options, simplex, permMod, slice) {
        if (!options.domainWarping) return [u, v];
        const q = torus(u, v, radius, slice);
        const noise = simplex ? simplexNoise4 : perlinNoise4;
        const wx = fbm(noise, q, p, options, true, permMod);
        const wy = fbm(noise, [q[0] + 31.7, q[1] - 17.3, q[2] + 53.1, q[3] - 11.9], p, options, true, permMod);
        const amplitude = options.warpAmplitude * OFFSET_SCALE;
        return [u + wx * amplitude, v + wy * amplitude];
    }

    function makePerlinSampler(options) {
        const p = C.createPermutation(options.seed);
        const radius = BASE_FREQUENCY * options.scale / C.TAU;
        return (u, v) => {
            u += options.offsetX * OFFSET_SCALE;
            v += options.offsetY * OFFSET_SCALE;
            if (options.tileable) {
                const warped = periodicWarp(u, v, radius, p, options, false, null, 0);
                const q = torus(warped[0], warped[1], radius);
                return fbm(perlinNoise4, q, p, options);
            }
            let x = u * BASE_FREQUENCY * options.scale;
            let y = v * BASE_FREQUENCY * options.scale;
            if (options.domainWarping) {
                const amplitude = options.warpAmplitude * OFFSET_SCALE * BASE_FREQUENCY * options.scale;
                const wx = fbm(perlinNoise2, [x, y], p, options, true);
                const wy = fbm(perlinNoise2, [x + 31.7, y - 17.3], p, options, true);
                x += wx * amplitude;
                y += wy * amplitude;
            }
            return fbm(perlinNoise2, [x, y], p, options);
        };
    }

    function makeSimplexSampler(options) {
        const p = C.createPermutation(options.seed);
        const permMod12 = new Uint8Array(512);
        const permMod32 = new Uint8Array(512);
        for (let i = 0; i < 512; i++) {
            permMod12[i] = p[i] % 12;
            permMod32[i] = p[i] % 32;
        }
        const radius = BASE_FREQUENCY * options.scale / C.TAU;
        return (u, v) => {
            u += options.offsetX * OFFSET_SCALE;
            v += options.offsetY * OFFSET_SCALE;
            if (options.tileable) {
                const slice = options.dimension === '3D' ? options.offsetZ * 0.01 : 0;
                const warped = periodicWarp(u, v, radius, p, options, true, permMod32, slice);
                const q = torus(warped[0], warped[1], radius, slice);
                return fbm(simplexNoise4, q, p, options, false, permMod32);
            }
            let x = u * BASE_FREQUENCY * options.scale;
            let y = v * BASE_FREQUENCY * options.scale;
            let z = options.offsetZ * 0.01;
            if (options.domainWarping) {
                const amplitude = options.warpAmplitude * OFFSET_SCALE * BASE_FREQUENCY * options.scale;
                if (options.dimension === '3D') {
                    const wx = fbm(simplexNoise3, [x, y, z], p, options, true, permMod12);
                    const wy = fbm(simplexNoise3, [x + 31.7, y - 17.3, z + 11.9], p, options, true, permMod12);
                    const wz = fbm(simplexNoise3, [x - 53.1, y + 47.2, z - 29.4], p, options, true, permMod12);
                    x += wx * amplitude;
                    y += wy * amplitude;
                    z += wz * amplitude;
                } else {
                    const wx = fbm(simplexNoise2, [x, y], p, options, true, permMod12);
                    const wy = fbm(simplexNoise2, [x + 31.7, y - 17.3], p, options, true, permMod12);
                    x += wx * amplitude;
                    y += wy * amplitude;
                }
            }
            return options.dimension === '3D'
                ? fbm(simplexNoise3, [x, y, z], p, options, false, permMod12)
                : fbm(simplexNoise2, [x, y], p, options, false, permMod12);
        };
    }

    function makeValueSampler(options) {
        const seed = options.seed;
        const radius = BASE_FREQUENCY * options.scale / C.TAU;
        const value4 = (x, y, z, w) => valueNoise4(x, y, z, w, seed);
        const value2 = (x, y) => valueNoise2(x, y, seed);
        return (u, v) => {
            u += options.offsetX * OFFSET_SCALE;
            v += options.offsetY * OFFSET_SCALE;
            if (options.tileable) {
                let warpedU = u;
                let warpedV = v;
                if (options.domainWarping) {
                    const q = torus(u, v, radius);
                    const wx = fbm(value4, q, null, options, true);
                    const wy = fbm(value4, [q[0] + 31.7, q[1] - 17.3, q[2] + 53.1, q[3] - 11.9], null, options, true);
                    const amplitude = options.warpAmplitude * OFFSET_SCALE;
                    warpedU += wx * amplitude;
                    warpedV += wy * amplitude;
                }
                return fbm(value4, torus(warpedU, warpedV, radius), null, options);
            }
            let x = u * BASE_FREQUENCY * options.scale;
            let y = v * BASE_FREQUENCY * options.scale;
            if (options.domainWarping) {
                const amplitude = options.warpAmplitude * OFFSET_SCALE * BASE_FREQUENCY * options.scale;
                const wx = fbm(value2, [x, y], null, options, true);
                const wy = fbm(value2, [x + 31.7, y - 17.3], null, options, true);
                x += wx * amplitude;
                y += wy * amplitude;
            }
            return fbm(value2, [x, y], null, options);
        };
    }

    function makeMarbleSampler(options) {
        const p = C.createPermutation(options.seed);
        const radius = BASE_FREQUENCY * options.scale / C.TAU;
        const veins = Math.max(1, Math.round(options.veins ?? 5));
        const turbulence = options.marbleTurbulence ?? 2;
        const sharpness = options.marbleSharpness ?? 1;
        const pattern = options.marblePattern || 'marble';
        return (u, v) => {
            u += options.offsetX * OFFSET_SCALE;
            v += options.offsetY * OFFSET_SCALE;
            const noise = options.tileable
                ? fbm(perlinNoise4, torus(u, v, radius), p, options)
                : fbm(perlinNoise2, [u * BASE_FREQUENCY * options.scale, v * BASE_FREQUENCY * options.scale], p, options);
            const coordinate = pattern === 'wood' ? v : u;
            const phase = coordinate * veins + noise * turbulence;
            let value = (Math.sin(phase * C.TAU) + 1) / 2;
            value = Math.pow(value, sharpness);
            return value * 2 - 1;
        };
    }

    function makeWaveSampler(options) {
        const p = C.createPermutation(options.seed);
        const radius = BASE_FREQUENCY * options.scale / C.TAU;
        const count = Math.max(1, Math.round(options.waveCount ?? 3));
        const frequency = Math.max(1, Math.round((options.waveFrequency ?? 4) * options.scale));
        const angle = (options.waveAngle ?? 30) * Math.PI / 180;
        const waves = [];
        for (let i = 0; i < count; i++) {
            const theta = angle + i * Math.PI / count;
            let kx = Math.cos(theta) * frequency;
            let ky = Math.sin(theta) * frequency;
            if (options.tileable) {
                kx = Math.round(kx);
                ky = Math.round(ky);
                if (kx === 0 && ky === 0) kx = 1;
            }
            waves.push({ kx, ky, phase: C.hash2(i, 17, options.seed) * C.TAU });
        }
        const distortion = options.waveDistortion ?? 0.3;
        const sharpness = options.waveSharpness ?? 1;
        return (u, v) => {
            u += options.offsetX * OFFSET_SCALE;
            v += options.offsetY * OFFSET_SCALE;
            let x = u;
            let y = v;
            if (distortion > 0) {
                const n = options.tileable
                    ? fbm(perlinNoise4, torus(u, v, radius), p, options)
                    : fbm(perlinNoise2, [u * BASE_FREQUENCY * options.scale, v * BASE_FREQUENCY * options.scale], p, options);
                x += n * distortion;
                y += n * distortion * 0.7;
            }
            let sum = 0;
            for (const wave of waves) {
                sum += Math.sin(C.TAU * (x * wave.kx + y * wave.ky) + wave.phase);
            }
            let value = sum / waves.length;
            value = Math.sign(value) * Math.pow(Math.abs(value), sharpness);
            return value;
        };
    }

    function makeCurlSampler(options) {
        const p = C.createPermutation(options.seed);
        const radius = BASE_FREQUENCY * options.scale / C.TAU;
        const epsilon = 0.002;
        const potential = (u, v) => options.tileable
            ? fbm(perlinNoise4, torus(u, v, radius), p, options)
            : fbm(perlinNoise2, [u * BASE_FREQUENCY * options.scale, v * BASE_FREQUENCY * options.scale], p, options);
        const wrap = value => options.tileable ? C.fract(value) : value;
        const mode = options.curlMode || 'angle';
        return (u, v) => {
            u += options.offsetX * OFFSET_SCALE;
            v += options.offsetY * OFFSET_SCALE;
            const du = (potential(wrap(u + epsilon), v) - potential(wrap(u - epsilon), v)) / (2 * epsilon);
            const dv = (potential(u, wrap(v + epsilon)) - potential(u, wrap(v - epsilon))) / (2 * epsilon);
            const curlX = dv;
            const curlY = -du;
            const magnitude = Math.min(1, Math.hypot(curlX, curlY));
            const angle = Math.atan2(curlY, curlX) / Math.PI;
            if (mode === 'magnitude') return magnitude * 2 - 1;
            if (mode === 'both') return angle * 0.5 + (magnitude * 2 - 1) * 0.5;
            return angle;
        };
    }

    function makeGaborSampler(options) {
        const cells = Math.max(1, Math.round((options.gaborCells ?? 16) * options.scale));
        const radius = Math.max(0.05, options.gaborBandwidth ?? 1.5);
        const omega = options.gaborFrequency ?? 5;
        const jitter = options.jitter ?? 1;
        const spread = (options.gaborOrientationSpread ?? 1) * Math.PI;
        const seed = options.seed;
        const wrap = value => options.tileable ? C.mod(value, cells) : value;
        return (u, v) => {
            let x = u + options.offsetX * OFFSET_SCALE;
            let y = v + options.offsetY * OFFSET_SCALE;
            if (options.tileable) {
                x = C.fract(x);
                y = C.fract(y);
            }
            const px = x * cells;
            const py = y * cells;
            const cellX = Math.floor(px);
            const cellY = Math.floor(py);
            let sum = 0;
            let weight = 0;
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const rawX = cellX + dx;
                    const rawY = cellY + dy;
                    const gx = wrap(rawX);
                    const gy = wrap(rawY);
                    const centerX = gx + 0.5 + (C.hash2(gx, gy, seed) - 0.5) * jitter + (rawX - gx);
                    const centerY = gy + 0.5 + (C.hash2(gy, gx, seed ^ 0x68BC21EB) - 0.5) * jitter + (rawY - gy);
                    const ox = px - centerX;
                    const oy = py - centerY;
                    const envelope = Math.exp(-Math.PI * (ox * ox + oy * oy) / (radius * radius));
                    if (envelope < 1e-4) continue;
                    const theta = C.hash2(gx, gy, seed ^ 0x2C1B3C6D) * spread;
                    const phase = C.hash2(gx, gy, seed ^ 0x4F1BBCDC) * C.TAU;
                    sum += envelope * Math.cos(omega * (ox * Math.cos(theta) + oy * Math.sin(theta)) + phase);
                    weight += envelope;
                }
            }
            return weight > 1e-6 ? C.clamp(sum / Math.sqrt(weight), -1, 1) : 0;
        };
    }

    function fillScalar(sampler, width, height, options, data, onProgress) {
        const colorizer = C.createColorizer(options);
        for (let y = 0; y < height; y++) {
            const v = y / height;
            for (let x = 0; x < width; x++) {
                const value = sampler(x / width, v);
                colorizer.write(data, (y * width + x) * 4, (value + 1) / 2);
            }
            if (onProgress && (y % 8 === 0 || y === height - 1)) onProgress((y + 1) / height);
        }
        return data;
    }

    function generateGradient(type, width, height, options, data, onProgress) {
        const sampler = type === 'perlin' ? makePerlinSampler(options) : makeSimplexSampler(options);
        return fillScalar(sampler, width, height, options, data, onProgress);
    }

    const SCALAR_SAMPLERS = {
        value: makeValueSampler,
        marble: makeMarbleSampler,
        wave: makeWaveSampler,
        curl: makeCurlSampler,
        gabor: makeGaborSampler
    };

    function generateScalar(type, width, height, options, onProgress) {
        const data = new Uint8ClampedArray(width * height * 4);
        return fillScalar(SCALAR_SAMPLERS[type](options), width, height, options, data, onProgress);
    }

    function distance(x1, y1, x2, y2, options) {
        const dx = Math.abs(x2 - x1);
        const dy = Math.abs(y2 - y1);
        switch (options.metric) {
            case 'manhattan': return dx + dy;
            case 'chebyshev': return Math.max(dx, dy);
            case 'minkowski': {
                const power = options.minkowskiP;
                return Math.pow(Math.pow(dx, power) + Math.pow(dy, power), 1 / power);
            }
            default: return Math.sqrt(dx * dx + dy * dy);
        }
    }

    function voronoiPoint(cellX, cellY, options) {
        return {
            x: cellX + 0.5 + (C.hash2(cellX, cellY, options.seed) - 0.5) * options.jitter,
            y: cellY + 0.5 + (C.hash2(cellY, cellX, options.seed ^ 0x68BC21EB) - 0.5) * options.jitter,
            id: cellX + cellY * 65536
        };
    }

    function findVoronoi(px, py, cellsX, cellsY, options, tileable) {
        const cellX = Math.floor(px);
        const cellY = Math.floor(py);
        const searchRadius = options.jitter > 1 ? 2 : 1;
        let f1 = Infinity;
        let f2 = Infinity;
        let id1 = -1;
        for (let dy = -searchRadius; dy <= searchRadius; dy++) {
            for (let dx = -searchRadius; dx <= searchRadius; dx++) {
                const rawX = cellX + dx;
                const rawY = cellY + dy;
                const wrappedX = tileable ? C.mod(rawX, cellsX) : rawX;
                const wrappedY = tileable ? C.mod(rawY, cellsY) : rawY;
                const point = voronoiPoint(wrappedX, wrappedY, options);
                const worldX = point.x + rawX - wrappedX;
                const worldY = point.y + rawY - wrappedY;
                const current = distance(px, py, worldX, worldY, options);
                if (current < f1) {
                    f2 = f1;
                    f1 = current;
                    id1 = wrappedX + wrappedY * cellsX;
                } else if (current < f2) {
                    f2 = current;
                }
            }
        }
        return { f1, f2, id1 };
    }

    function generateVoronoi(width, height, options, data, onProgress) {
        const baseDensity = Math.max(1, Math.round(options.density * options.scale));
        const cellsX = baseDensity;
        const cellsY = Math.max(1, Math.round(baseDensity * height / width));
        const antiAlias = Math.max(0.001, Math.min(0.1, 1.5 * Math.max(cellsX / width, cellsY / height)));
        const colorizer = C.createColorizer(options);
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let u = x / width + options.offsetX * OFFSET_SCALE;
                let v = y / height + options.offsetY * OFFSET_SCALE;
                if (options.tileable) {
                    u = C.fract(u);
                    v = C.fract(v);
                }
                const result = findVoronoi(u * cellsX, v * cellsY, cellsX, cellsY, options, options.tileable);
                const index = (y * width + x) * 4;
                if (options.coloring === 'cell') {
                    const seed = options.seed;
                    C.writeRGB(
                        data,
                        index,
                        C.hash2(result.id1, 1, seed),
                        C.hash2(result.id1, 2, seed ^ 0x68BC21EB),
                        C.hash2(result.id1, 3, seed ^ 0x2C1B3C6D),
                        options
                    );
                    continue;
                }
                let value;
                if (options.coloring === 'edges') {
                    value = C.smoothstep(options.edgeWidth, options.edgeWidth + antiAlias, result.f2 - result.f1);
                } else if (options.coloring === 'f2-f1') {
                    value = Math.min(1, (result.f2 - result.f1) * 4);
                } else {
                    value = Math.min(1, result.f1 * 2);
                }
                colorizer.write(data, index, value);
            }
            if (onProgress && (y % 4 === 0 || y === height - 1)) onProgress((y + 1) / height);
        }
        return data;
    }

    function periodicValueNoise(u, v, frequency, aspect, tileable, seed) {
        const frequencyX = Math.max(1, Math.round(frequency));
        const frequencyY = Math.max(1, Math.round(frequency * aspect));
        const x = u * frequencyX;
        const y = v * frequencyY;
        const floorX = Math.floor(x);
        const floorY = Math.floor(y);
        const tx = C.fade(x - floorX);
        const ty = C.fade(y - floorY);
        const wrap = value => tileable ? C.mod(value, frequencyX) : value;
        const wrapY = value => tileable ? C.mod(value, frequencyY) : value;
        const x0 = wrap(floorX);
        const x1 = wrap(floorX + 1);
        const y0 = wrapY(floorY);
        const y1 = wrapY(floorY + 1);
        const top = C.lerp(C.hash2(x0, y0, seed), C.hash2(x1, y0, seed), tx);
        const bottom = C.lerp(C.hash2(x0, y1, seed), C.hash2(x1, y1, seed), tx);
        return C.lerp(top, bottom, ty);
    }

    function randomBaseValue(u, v, width, height, options) {
        const aspect = height / width;
        if (options.domainWarping) {
            const amplitude = options.warpAmplitude * OFFSET_SCALE;
            const frequency = Math.max(1, options.warpFrequency);
            const seed = options.seed ^ 0x4F1BBCDC;
            const wx = periodicValueNoise(u, v, frequency, aspect, options.tileable, seed) * 2 - 1;
            const wy = periodicValueNoise(u + 0.37, v - 0.19, frequency, aspect, options.tileable, seed ^ 0x68BC21EB) * 2 - 1;
            u += wx * amplitude;
            v += wy * amplitude;
        }
        if (options.tileable) {
            u = C.fract(u);
            v = C.fract(v);
        }
        if (options.distribution === 'perlin-like') {
            return periodicValueNoise(u, v, 10 * options.scale, aspect, options.tileable, options.seed);
        }
        const cellsX = Math.max(1, Math.round(width * options.scale));
        const cellsY = Math.max(1, Math.round(height * options.scale));
        let ix = Math.floor(u * cellsX);
        let iy = Math.floor(v * cellsY);
        if (options.tileable) {
            ix = C.mod(ix, cellsX);
            iy = C.mod(iy, cellsY);
        }
        const uniform = C.hash2(ix, iy, options.seed);
        if (options.distribution !== 'gaussian') return uniform;
        const second = C.hash2(ix, iy, options.seed ^ 0x68BC21EB);
        const gaussian = Math.sqrt(-2 * Math.log(Math.max(0.0001, uniform))) * Math.cos(C.TAU * second);
        return C.clamp((gaussian + 3) / 6);
    }

    function blurRandom(base, width, height, radius, tileable) {
        if (radius <= 0) return base;
        const temporary = new Float32Array(base.length);
        const output = new Float32Array(base.length);
        const sampleX = (x, y) => {
            const wrappedX = tileable ? C.mod(x, width) : C.clamp(x, 0, width - 1);
            return base[y * width + wrappedX];
        };
        const sampleY = (x, y) => {
            const wrappedY = tileable ? C.mod(y, height) : C.clamp(y, 0, height - 1);
            return temporary[wrappedY * width + x];
        };
        const windowSize = radius * 2 + 1;
        for (let y = 0; y < height; y++) {
            let sum = 0;
            for (let dx = -radius; dx <= radius; dx++) sum += sampleX(dx, y);
            for (let x = 0; x < width; x++) {
                temporary[y * width + x] = sum / windowSize;
                sum -= sampleX(x - radius, y);
                sum += sampleX(x + radius + 1, y);
            }
        }
        for (let x = 0; x < width; x++) {
            let sum = 0;
            for (let dy = -radius; dy <= radius; dy++) sum += sampleY(x, dy);
            for (let y = 0; y < height; y++) {
                output[y * width + x] = sum / windowSize;
                sum -= sampleY(x, y - radius);
                sum += sampleY(x, y + radius + 1);
            }
        }
        return output;
    }

    function generateRandom(width, height, options, data, onProgress) {
        const count = width * height;
        const base = new Float32Array(count);
        for (let y = 0; y < height; y++) {
            const v = y / height + options.offsetY * OFFSET_SCALE;
            for (let x = 0; x < width; x++) {
                const u = x / width + options.offsetX * OFFSET_SCALE;
                base[y * width + x] = randomBaseValue(u, v, width, height, options);
            }
        }
        const smoothed = blurRandom(base, width, height, Math.floor(options.smoothness), options.tileable);
        const colorizer = C.createColorizer(options);
        for (let i = 0; i < count; i++) {
            colorizer.write(data, i * 4, smoothed[i]);
            if (onProgress && i % 16384 < 1) onProgress((i + 1) / count);
        }
        if (onProgress) onProgress(1);
        return data;
    }

    function generate(type, width, height, options, onProgress = null) {
        if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
            throw new RangeError('Las dimensiones deben ser enteros positivos');
        }
        const data = new Uint8ClampedArray(width * height * 4);
        if (type === 'perlin' || type === 'simplex') {
            return generateGradient(type, width, height, options, data, onProgress);
        }
        if (SCALAR_SAMPLERS[type]) return generateScalar(type, width, height, options, onProgress);
        if (type === 'voronoi') return generateVoronoi(width, height, options, data, onProgress);
        if (type === 'random') return generateRandom(width, height, options, data, onProgress);
        throw new Error(`Generador desconocido: ${type}`);
    }

    root.NoiseEngine = {
        generate,
        _testing: {
            perlinNoise2,
            perlinNoise4,
            simplexNoise2,
            simplexNoise3,
            simplexNoise4,
            periodicValueNoise,
            makePerlinSampler,
            makeSimplexSampler,
            makeValueSampler,
            makeMarbleSampler,
            makeWaveSampler,
            makeCurlSampler,
            makeGaborSampler,
            findVoronoi,
            randomBaseValue,
            valueNoise2,
            valueNoise4
        }
    };
})(globalThis);
