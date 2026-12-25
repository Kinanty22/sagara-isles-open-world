// Sagara Isles — hand-written WebGL renderer: flat-shaded low-poly, fog, day–night sun.
"use strict";

const VSHADER = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vCol; varying vec3 vNor; varying float vDist; varying vec3 vWorld;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz;
  vNor = normalize(mat3(uModel) * aNor);
  vCol = aCol;
  vec4 clip = uMVP * vec4(aPos,1.0);
  vDist = clip.w;
  gl_Position = clip;
}`;
const FSHADER = `
precision mediump float;
varying vec3 vCol; varying vec3 vNor; varying float vDist; varying vec3 vWorld;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmbient; uniform vec3 uFogCol;
uniform float uFogNear; uniform float uFogFar; uniform float uNight; uniform float uTime;
void main(){
  vec3 n = normalize(vNor);
  float diff = max(dot(n, normalize(uSunDir)), 0.0);
  vec3 col = vCol * (uAmbient + uSunCol * diff);
  // Lit windows at night: warm speckle on steep faces, deterministic per world cell.
  if (uNight > 0.03 && abs(n.y) < 0.45 && vWorld.y > 4.0) {
    vec2 cell = floor(vec2(vWorld.x + vWorld.z, vWorld.y) / 2.3);
    float h = fract(sin(dot(cell, vec2(12.9898,78.233))) * 43758.5453);
    if (h > 0.84) col += vec3(1.0, 0.72, 0.34) * uNight * 0.8;
  }
  float f = smoothstep(uFogNear, uFogFar, vDist);
  col = mix(col, uFogCol, f);
  gl_FragColor = vec4(col, 1.0);
}`;

function mat4Identity() { return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
function mat4Multiply(a, b) {
  const o = new Array(16).fill(0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++)
    for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function mat4Perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), o = new Array(16).fill(0);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1;
  o[14] = 2 * far * near / (near - far);
  return o;
}
function mat4LookAt(eye, center, up) {
  let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
          -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
          -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
          -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1];
}
function mat4Translate(x, y, z) { const o = mat4Identity(); o[12] = x; o[13] = y; o[14] = z; return o; }
function mat4RotateY(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1];
}

class Renderer {
  constructor(canvas) {
    this.gl = canvas.getContext("webgl", { antialias: true });
    if (!this.gl) throw new Error("WebGL unavailable");
    const gl = this.gl;
    const compile = (type, src) => {
      const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    this.prog = gl.createProgram();
    gl.attachShader(this.prog, compile(gl.VERTEX_SHADER, VSHADER));
    gl.attachShader(this.prog, compile(gl.FRAGMENT_SHADER, FSHADER));
    gl.linkProgram(this.prog);
    gl.useProgram(this.prog);
    this.loc = {};
    for (const n of ["aPos", "aNor", "aCol"]) this.loc[n] = gl.getAttribLocation(this.prog, n);
    for (const n of ["uMVP", "uModel", "uSunDir", "uSunCol", "uAmbient", "uFogCol", "uFogNear", "uFogFar", "uNight", "uTime"])
      this.loc[n] = gl.getUniformLocation(this.prog, n);
    gl.enable(gl.DEPTH_TEST);
    this.staticBuf = null; this.staticCount = 0;
    this.dynBuf = gl.createBuffer();
  }
  uploadStatic(geo) {
    const gl = this.gl, n = geo.pos.length / 3;
    const data = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) {
      data.set(geo.pos.slice(i * 3, i * 3 + 3), i * 9);
      data.set(geo.nor.slice(i * 3, i * 3 + 3), i * 9 + 3);
      data.set(geo.col.slice(i * 3, i * 3 + 3), i * 9 + 6);
    }
    this.staticBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.staticBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.staticCount = n;
  }
  bindAttribs() {
    const gl = this.gl, stride = 36;
    gl.enableVertexAttribArray(this.loc.aPos);
    gl.enableVertexAttribArray(this.loc.aNor);
    gl.enableVertexAttribArray(this.loc.aCol);
    gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribPointer(this.loc.aNor, 3, gl.FLOAT, false, stride, 12);
    gl.vertexAttribPointer(this.loc.aCol, 3, gl.FLOAT, false, stride, 24);
  }
  // env: {sky, fog, sunDir, sunCol, ambient, night, fogFar}
  frame(canvas, cam, env, dynGeo, time) {
    const gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    const w = Math.floor(canvas.clientWidth * dpr), h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(env.sky[0], env.sky[1], env.sky[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const proj = mat4Perspective(1.08, w / h, 0.5, 2600);
    const view = mat4LookAt(cam.eye, cam.target, [0, 1, 0]);
    const vp = mat4Multiply(proj, view);
    gl.uniform3fv(this.loc.uSunDir, env.sunDir);
    gl.uniform3fv(this.loc.uSunCol, env.sunCol);
    gl.uniform3fv(this.loc.uAmbient, env.ambient);
    gl.uniform3fv(this.loc.uFogCol, env.fog);
    gl.uniform1f(this.loc.uFogNear, env.fogFar * 0.32);
    gl.uniform1f(this.loc.uFogFar, env.fogFar);
    gl.uniform1f(this.loc.uNight, env.night);
    gl.uniform1f(this.loc.uTime, time);
    // Static island.
    gl.bindBuffer(gl.ARRAY_BUFFER, this.staticBuf);
    this.bindAttribs();
    gl.uniformMatrix4fv(this.loc.uModel, false, mat4Identity());
    gl.uniformMatrix4fv(this.loc.uMVP, false, vp);
    gl.drawArrays(gl.TRIANGLES, 0, this.staticCount);
    // Dynamic actors, rebuilt each frame into one buffer.
    const n = dynGeo.pos.length / 3;
    if (n > 0) {
      const data = new Float32Array(n * 9);
      for (let i = 0; i < n; i++) {
        data.set(dynGeo.pos.slice(i * 3, i * 3 + 3), i * 9);
        data.set(dynGeo.nor.slice(i * 3, i * 3 + 3), i * 9 + 3);
        data.set(dynGeo.col.slice(i * 3, i * 3 + 3), i * 9 + 6);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      this.bindAttribs();
      gl.drawArrays(gl.TRIANGLES, 0, n);
    }
  }
}

// Sky/sun environment from time of day (hours) and weather.
function environmentAt(hour, weather) {
  const sunA = ((hour - 6) / 12) * Math.PI; // sunrise 6h, sunset 18h
  const elev = Math.sin(sunA);
  const day = Math.max(0, Math.min(1, elev * 1.6 + 0.12));
  const dusk = Math.max(0, 1 - Math.abs(elev) * 3.2);
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let sky = lerp([0.05, 0.09, 0.20], [0.42, 0.72, 0.96], day);
  sky = lerp(sky, [0.98, 0.55, 0.32], dusk * 0.55);
  let fog = lerp([0.08, 0.12, 0.24], [0.72, 0.85, 0.95], day);
  fog = lerp(fog, [0.96, 0.62, 0.42], dusk * 0.5);
  let fogFar = 1500, sunCol = lerp([0.10, 0.12, 0.22], [1.05, 0.98, 0.86], day);
  sunCol = lerp(sunCol, [1.1, 0.55, 0.30], dusk * 0.6);
  let ambient = lerp([0.30, 0.34, 0.48], [0.52, 0.55, 0.58], day);
  if (weather === "Rain") { sky = lerp(sky, [0.38, 0.44, 0.52], 0.65); fog = lerp(fog, [0.5, 0.56, 0.64], 0.7); fogFar = 760; sunCol = sunCol.map((v) => v * 0.45); }
  if (weather === "Cloudy") { sky = lerp(sky, [0.62, 0.70, 0.80], 0.45); fogFar = 1050; sunCol = sunCol.map((v) => v * 0.7); }
  return {
    sky, fog, fogFar, sunCol, ambient,
    sunDir: [Math.cos(sunA) * 0.8, Math.max(elev, 0.06), 0.45],
    night: 1 - day,
  };
}
