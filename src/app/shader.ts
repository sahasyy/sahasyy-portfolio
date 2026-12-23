/*
 * The smallest WebGL there is: one fragment shader painted over the whole canvas. The Dallas window is this (the
 * cat borrows the noise below for its own material). Every shader gets `u_size` (the canvas in pixels); the rest
 * it sets by name.
 */

const VERTEX = "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }";

/** What the shaders share: full precision where the GPU has it, a hash, value noise, a few octaves of it, and film grain. */
export const NOISE = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(17., 9.); a *= .5; } return v; }
// Grain wants a hash with no sine in it: at pixel coordinates the sine one falls into stripes.
float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z) - .5; }
`;

export type Shader = NonNullable<ReturnType<typeof createShader>>;

/**
 * Returns null where WebGL is missing or the shader will not build; callers leave a CSS background standing in. With
 * `alpha` the page shows through, and the shader must write its colour already multiplied by its opacity.
 */
export function createShader(canvas: HTMLCanvasElement, fragment: string, { alpha = false } = {}) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha });
  if (!gl) return null;
  const compile = (type: number, source: string) => { const shader = gl.createShader(type)!; gl.shaderSource(shader, source); gl.compileShader(shader); return shader; };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV === "development") console.error("Shader:", gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)).join("") || gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner); gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  let sized = false;
  const places = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name)); return places.get(name) ?? null; };
  return {
    /** Size the drawing buffer, in pixels. */
    size(width: number, height: number) {
      if (sized && canvas.width === width && canvas.height === height) return;
      sized = true; canvas.width = width; canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(at("u_size"), width, height);
    },
    /** Give the shader one picture to read, as a sampler of this name. Its first row is the picture's bottom. */
    picture(name: string, source: TexImageSource) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(at(name), 0);
    },
    /** Set a float, vec2 or vec3 uniform by name. */
    set(name: string, x: number, y?: number, z?: number) { if (y === undefined) gl.uniform1f(at(name), x); else if (z === undefined) gl.uniform2f(at(name), x, y); else gl.uniform3f(at(name), x, y, z); },
    draw() { gl.drawArrays(gl.TRIANGLES, 0, 6); },
    dispose() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
