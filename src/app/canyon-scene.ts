import { DOT } from "./world-grid";

/*
 * Flying down a canyon while a whole day goes by. The canyon is a formula: a river that winds, a flat bed, and a wall on
 * each side that rises to a rounded brow. For every point of the picture the first thing in its way is found by looking
 * further and further down the canyon. The walls and the sky are smooth. The water, the clouds, the stars and the northern
 * lights are set in the map's own square dots, one colour to a dot, on the map's grid.
 *
 * The page it stands on is white. So the picture is let go on above its frame until the walls have come to their tops, and
 * they stand whole against the page; only the sky between them thins out into it.
 *
 * It is drawn in three goes: the smooth part, which may be made smaller than the window as nothing in it is sharp; the dots,
 * one pixel each; and the two put together at the screen's full sharpness, with the squares cut then.
 */
const SLICES = 82, NEAR = .5, GROWTH = 1.068;        // how the canyon is looked down: this many steps, each longer than the last
const LENS = 2 * Math.tan(.6), HORIZON = .57;        // how wide the eye sees, and how far down the picture the horizon is
export const EYE = 2.2, SPEED = 2.596;               // how high the eye is above the water, and how far it flies in a second
const TURN = .09, LAP = Math.PI * 2 / TURN;          // the river comes round to the same bend after this far, so the numbers never grow
const bend = (z: number) => 2 * Math.sin(z * TURN + .4);
const heading = (z: number) => Math.atan((bend(z + 20) - bend(z)) / 20);     // looking at where the river will be twenty on

const CORNER = "attribute vec2 a; varying vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }";
const SHARED = `
precision highp float;
varying vec2 v;
uniform vec2 u_size;                     // the whole drawing, in css pixels
uniform float u_tall;                    // the height of the picture's own frame, without what is drawn above it
uniform float u_cam, u_eye, u_time, u_shown;
uniform vec2 u_end;                      // the sky thins out into the page from the first of these heights to the second
uniform vec2 u_way;                      // the cosine and the sine of where the eye is turned
uniform float u_bend[${SLICES}];         // where the middle of the river is at each step
uniform sampler2D u_noise;
uniform vec3 u_top, u_low, u_cloud, u_sunInk;
uniform vec3 u_sun;                      // where it is, from the vanishing point, and how much of it there is
uniform float u_warm;                    // how much of a sunrise or a sunset it is
const float BED = 2.6, BROW = 6.6, TALL = 8.;

float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return texture2D(u_noise, (i + f + .5) / 256.).r; }
float wall(float d) { return TALL * smoothstep(BED, BROW, d); }
// A point of the drawing, in heights of the frame, from where the river runs out of sight; up is up.
vec2 place(vec2 at) { return vec2((at.x - .5) * u_size.x, at.y * u_size.y) / u_tall - vec2(0., ${(1 - HORIZON).toFixed(3)}); }
// How far it goes sideways and up, for each step down the canyon, on the way out through a point; and how long such a step is.
vec3 along(vec2 p) { vec2 q = p * ${LENS.toFixed(5)}; float on = u_way.x - u_way.y * q.x; return vec3(u_way.x * q.x + u_way.y, q.y, sqrt(1. + dot(q, q))) / on; }
// At first there is only sky, and the canyon comes up out of it from the front to the back.
float come(float far) { float front = mix(-16., 130., u_shown); return smoothstep(front + 16., front - 16., far); }
`;

/** Smooth part, alpha: 1 where there is wall, and where there is none this much of what the sky has. The rest of the way tells how much of a pixel is open. */
const OPEN = ".75";
const FADE = `
float left(float high) { return 1. - smoothstep(.34, 1., clamp((high - u_end.x) / (u_end.y - u_end.x), 0., 1.)); }
`;

const SMOOTH = `${SHARED}${FADE}
uniform vec3 u_upL, u_midL, u_rimL, u_upR, u_midR, u_rimR;
uniform float u_pixel;                   // one pixel of this pass, in heights of the frame

// The sky, and how much of it there still is before it is the page.
vec4 sky(vec2 p) {
  float t = clamp(1. - p.y / ${HORIZON}, 0., 1.), rise = pow(t * .95, 1.6);
  vec3 c = mix(u_top, u_low, rise);
  vec2 to = p - u_sun.xy;
  float away = length(to) / .052, bright = smoothstep(.5, 1., u_shown) * u_sun.z;
  // Rays that turn slowly round the sun, some long and some short, never the same for long.
  vec2 round = to / max(length(to), 1e-4), slow = vec2(cos(u_time * .02), sin(u_time * .02));
  round = vec2(round.x * slow.x - round.y * slow.y, round.x * slow.y + round.y * slow.x);
  float ray = pow(soft(round * 4. + vec2(u_time * .22, 3.)) * (.5 + .6 * soft(round * 10. - vec2(u_time * .36, 9.))), 1.6);
  c += u_sunInk * bright * (exp(-away * 1.7) * .3 + exp(-away * mix(2.4, .8, ray)) * ray * .5);
  c = mix(c, u_sunInk, bright * smoothstep(.6, .3, away));
  // Out of its dark the sky goes by its own light, made pale, and not by grey.
  vec3 pale = mix(u_low / max(u_low.r, max(u_low.g, u_low.b)), vec3(1.), .42);
  c = mix(c, pale, smoothstep(0., .62, (p.y - u_end.x) / (u_end.y - u_end.x)));
  return vec4(c, ${OPEN}) * left(p.y);
}

// The river lies on a bed of dark violet that is deepest under its middle.
vec3 bed(vec3 c, float d) { return mix(c, vec3(.145, .107, .356) * mix(.7, 1., u_sun.z), smoothstep(3.4, .5, abs(d)) * .6); }
// A point on a wall: d from the middle of the river, h above it, far away.
vec3 rock(float d, float h, float far, float lean) {
  float right = step(0., d), e = clamp(h / TALL, 0., 1.);
  vec3 up = mix(u_upL, u_upR, right), mid = mix(u_midL, u_midR, right), rim = mix(u_rimL, u_rimR, right);
  vec3 c = mix(mid * .2, mid, smoothstep(-.02, .4, e));
  c = mix(c, up, smoothstep(.28, .68, e));
  c *= 1. + .5 * clamp(lean * (right * 2. - 1.), -.8, .8);
  c = mix(c, up * 1.12 + rim * .1, smoothstep(.62, .95, e) * .8);
  c = mix(c, rim, pow(smoothstep(.84, 1., e), 2.4) * .9);
  c = mix(vec3(.012, .008, .024), c, smoothstep(BED, 4.2, abs(d)));
  return mix(bed(c, d), mix(u_top, u_low, .8), smoothstep(30., 108., far) * .96);
}

void main() {
  vec2 p = place(v);
  vec3 to = along(p);
  float X = to.x, Y = to.y, foot = u_pixel * ${(LENS * 1.15).toFixed(4)};
  float z = ${NEAR}, z0 = 0., z1 = 0., g0 = 9., g1 = 9., b0 = 0., b1 = u_cam, clear = 1., side = 9.;
  vec4 c = vec4(0.);
  for (int i = 0; i < ${SLICES}; i++) {
    float b = u_bend[i], y = u_eye + Y * z;
    if (y < 0.) { float down = u_eye / -Y; b = mix(b1, b, (down - z1) / (z - z1)); z = down; y = 0.; }      // no further than the water
    float d = u_cam + X * z - b, g = y - wall(abs(d));
    if (y == 0. && abs(d) < BED) { side = d; break; }
    if (g < 0.) {
      // Into a wall between this step and the last: closed in on from both ends.
      float a = z1, w = z, ga = g1, gw = g, m = z, bm = b;
      for (int k = 0; k < 4; k++) { m = mix(a, w, clamp(ga / (ga - gw), .04, .96)); bm = mix(b1, b, (m - z1) / (z - z1)); float gm = u_eye + Y * m - wall(abs(u_cam + X * m - bm)); if (gm < 0.) { w = m; gw = gm; } else { a = m; ga = gm; } }
      float here = come(m * to.z);
      c += clear * here * vec4(rock(u_cam + X * m - bm, u_eye + Y * m, m * to.z, (b - b1) / (z - z1)), p.y < 0. && abs(u_cam + X * m - bm) < 3.4 ? ${OPEN} : 1.);
      clear *= 1. - here; break;
    }
    if (g1 < g0 && g1 <= g && i > 1) {
      // It has just passed over a brow. If it all but touched, the brow covers part of this pixel, which is what keeps its edge smooth.
      float curve = g0 - 2. * g1 + g;
      if (curve > 0. && g1 - (g0 - g) * (g0 - g) / (8. * curve) < .12 + foot * z1) {
        float lo = z0, hi = z, m = z1, bm = b1, least = g1, bow = ((b - b1) / (z - z1) - (b1 - b0) / (z1 - z0)) / (z - z0);
        for (int k = 0; k < 6; k++) {
          float m1 = mix(lo, hi, .4), m2 = mix(lo, hi, .6);
          float c1 = b1 + (m1 - z1) * ((b - b1) / (z - z1) + bow * (m1 - z)), c2 = b1 + (m2 - z1) * ((b - b1) / (z - z1) + bow * (m2 - z));
          float a1 = u_eye + Y * m1 - wall(abs(u_cam + X * m1 - c1)), a2 = u_eye + Y * m2 - wall(abs(u_cam + X * m2 - c2));
          if (a1 < a2) { hi = m2; if (a1 < least) { least = a1; m = m1; bm = c1; } } else { lo = m1; if (a2 < least) { least = a2; m = m2; bm = c2; } }
        }
        float some = clamp(1. - least / (foot * m), 0., 1.) * come(m * to.z);
        if (least < 0.) {
          // It went in between two steps after all: back to where it did, or the wall would be lit there as its brow is.
          float a = z0, ga = g0, w = m, gw = least;
          for (int k = 0; k < 5; k++) {
            m = mix(a, w, clamp(ga / (ga - gw), .06, .94)); bm = b1 + (m - z1) * ((b - b1) / (z - z1) + bow * (m - z));
            float gm = u_eye + Y * m - wall(abs(u_cam + X * m - bm));
            if (gm < 0.) { w = m; gw = gm; } else { a = m; ga = gm; }
          }
        }
        if (some > 0.) { c += clear * some * vec4(rock(u_cam + X * m - bm, u_eye + Y * m, m * to.z, (b - b1) / (z - z1)), 1.); clear *= 1. - some; }
      }
      if (clear < .01) break;
    }
    if (Y > 0. && y > TALL + .5) break;
    z0 = z1; g0 = g1; b0 = b1; z1 = z; g1 = g; b1 = b; z *= ${GROWTH};
  }
  if (clear > 0.) {
    vec4 rest = sky(p);
    if (p.y <= 0.) {
      // The river's bed, dark under its dots, going over into the sky far off.
      float far = u_eye / max(-Y, 1e-4) * to.z;
      rest = vec4(mix(rest.rgb, mix(bed(vec3(.012, .008, .024), side), mix(u_top, u_low, .8), smoothstep(30., 108., far) * .96), come(far)), ${OPEN});
    }
    c += clear * rest;
  }
  gl_FragColor = c;
}`;

const DOTS = `${SHARED}
uniform vec2 u_grid;                     // how many dots across and down
uniform float u_cell, u_aurora, u_overcast, u_lit;
uniform vec3 u_glow;

float dice(vec2 p) { return texture2D(u_noise, (mod(p, 256.) + .5) / 256.).g; }
float waves(vec2 p) { return soft(p) * .5 + soft(p * 2.03 + vec2(11., 7.)) * .25; }
// The same noise with a depth to it: two sheets of it, one faded into the other.
float deep(vec3 p) { float k = floor(p.z), f = p.z - k; f = f * f * (3. - 2. * f); vec2 at = p.xy + k * vec2(37., 17.); return mix(soft(at), soft(at + vec2(37., 17.)), f); }
float puffs(vec3 p) { return deep(p) * .5 + deep(p.yzx * 2.03 + 5.) * .25 + deep(p.zxy * 4.1 + 9.) * .125 + deep(p * 8.3) * .0625; }

// Clouds: a layer of them overhead that comes towards you out of the distance, looked up through from below.
vec4 clouds(vec2 p) {
  vec3 to = normalize(vec3(p.x, p.y * 1.7, 1.)), lamp = normalize(vec3(u_sun.x * 1.4, .35 + .7 * max(u_sun.y, 0.) / .162, .55)), blown = vec3(.031, 0., .155) * u_time;
  if (to.y < .012) return vec4(0.);
  float t = .65 / to.y, clear = 1., lit = 0.;
  if (t > 46.) return vec4(0.);
  float far = smoothstep(46., 24., t);
  t *= 1. + .056 * dice(floor(gl_FragCoord.xy));
  for (int i = 0; i < 20; i++) {
    vec3 at = to * t;
    float near = 1. - smoothstep(4., 14., t), body = smoothstep(.65, .9, at.y) * smoothstep(1.95, 1.45, at.y);
    float much = smoothstep(.525, .525 + mix(1.1, .22, near), puffs(at * .6 + blown)) * body;
    if (much > .008) {
      // How brightly it is lit is how little cloud there is above it, towards the sun.
      float shade = smoothstep(.62, .3, deep((at + lamp * (1.95 - at.y) / lamp.y) * .6 + blown)), take = clear * min(1., much * 1.2);
      lit += take * shade; clear -= take;
    }
    if (clear < .02) break;
    t *= 1.0565;
  }
  float all = 1. - clear;
  lit /= max(all, 1e-3);
  return vec4(mix(mix(u_low, u_cloud, .5), min(u_cloud * 1.08, 1.), lit), smoothstep(.06, .55, all) * far);
}

// The northern lights: two curtains that start where the river ends and wind upwards, further and further to each side.
float curtain(float up, float t) { return .31 * up * (.72 * sin(up * 6. + t) + .42 * sin(up * 11.4 + t * 1.9 + 2.3) + .22 * sin(up * 3.4 + t * .57 + 1.1)) - .1; }
float lights(vec2 p) {
  float t = u_time * .221, glow = 0.;
  for (int k = 0; k < 30; k++) {
    // Each strand hangs over the place it rises from, so what is seen here has come up from somewhere below.
    float lift = (float(k) + .5) / 30. * .46, up = (p.y - lift + .05) / .66;
    if (up < 0.) break;
    float one = curtain(up, t), two = one + .1 + .13 * up + .2 * up * (.5 + .5 * sin(up * 2.1 + t * .62)), wide = .009 + .026 * up, high = mix(.13, .33, smoothstep(.03, .56, up)), reach = lift / high;
    float strand = .4 + soft(vec2(p.x * 52. + 7., t * 1.4)), here = exp(-pow((p.x - one) / wide, 2.)), there = exp(-pow((p.x - two) / wide, 2.)) * .9;
    glow += (here + there) * strand * exp(-reach * .5) * smoothstep(1.34, .9, reach) * (.5 + 1.9 * exp(-pow((reach - .18) / .24, 2.)) + .7 * smoothstep(.2, .36, reach) * smoothstep(1.1, .78, reach)) * mix(.3, 1., smoothstep(0., .2, up));
  }
  // Faint over most of it, and bright only where a curtain folds and many strands stand one behind another.
  return pow((1. - exp(-glow * .2)) * u_aurora, .62) * mix(.45, 1., smoothstep(0., .2, p.y));
}

void main() {
  vec2 id = floor(gl_FragCoord.xy), cell = vec2(gl_FragCoord.x - u_grid.x * .5, u_grid.y - gl_FragCoord.y) * u_cell;
  vec2 p = place(vec2(cell.x / u_size.x + .5, 1. - cell.y / u_size.y));
  vec3 to = along(p);
  float X = to.x, Y = to.y, z = ${NEAR}, b = u_cam, b1 = u_cam, z1 = 0., behind = u_cell / u_tall * ${(LENS * 1.6).toFixed(3)};
  vec4 c = vec4(0.);
  gl_FragColor = c;
  if (p.y > u_end.y) return;
  for (int i = 0; i < ${SLICES}; i++) {
    b = u_bend[i];
    float y = u_eye + Y * z;
    if (y < 0. || (Y > 0. && y > TALL + .5)) break;
    if (y + behind * z < wall(abs(u_cam + X * z - b)) && come(z * to.z) > .5) return;
    b1 = b; z1 = z; z *= ${GROWTH};
  }
  if (p.y < 0.) {
    // The river: it runs towards you a little faster than you fly, in two sizes of ripple, brightest down its middle.
    float away = min(u_eye / -Y, 130.), side = u_cam + X * away - (away < z ? mix(b1, b, (away - z1) / (z - z1)) : b), across = side / 2.7, t = u_time * .51;
    // Far off, one dot covers more than a whole ripple. There they are let go of, or they would flicker.
    float blur = away * away / u_eye * u_cell / u_tall, long_ = smoothstep(1.6, .5, blur), short_ = smoothstep(.7, .2, blur);
    float flow = mix(.375, waves(vec2(across * 1.7, away * .42 + t * 2.6)), long_) * .55 + mix(.375, waves(vec2(across * 3.6 + 40., away * .95 + t * 4.2)), short_) * .45, middle = exp(-across * across * .7);
    float run = smoothstep(.2, .95, .35 + .8 * flow), foam = smoothstep(.58, .7, flow) * (.55 + .45 * sin(away * 5. + t * 6.) * smoothstep(.3, .1, blur));
    float much = (.3 + .7 * min(1., max(run, foam * 1.69))) * mix(.45, 1., middle) * smoothstep(3.4, .5, abs(side)) + (dice(id) - .5) * .12;
    vec3 ink = mix(vec3(.58, .7, .97), vec3(1., .98, .95), smoothstep(.5, 1., much)), sun = vec3(1., .74, .45);
    ink = mix(ink, sun, u_warm * .5) + sun * middle * u_warm * .5 * smoothstep(.36, .62, flow);
    c = vec4(min(ink, 1.), clamp(much * much * 1.15, 0., 1.) * u_lit * come(away * to.z) * (1. - smoothstep(30., 108., away) * .8));
  } else {
    float late = smoothstep(.5, 1., u_shown);
    if (u_overcast > .01) c = clouds(p) * vec4(1., 1., 1., u_overcast);
    if (u_aurora > .003) { float glow = lights(p); c = mix(c, vec4(min(u_glow * (.8 + .75 * glow * glow), 1.), 1.), min(1., glow * 1.2)); }
    c.a *= late * (1. - smoothstep(0., .8, (p.y - u_end.x) / (u_end.y - u_end.x)));
  }
  gl_FragColor = vec4(c.rgb * c.a, c.a);
}`;

const WHOLE = `
precision highp float;
varying vec2 v;
uniform sampler2D u_smooth, u_dots, u_noise;
uniform vec2 u_size, u_grid, u_end;
uniform float u_cell, u_tall, u_sharp;   // u_sharp: one pixel of the screen, in css pixels
uniform float u_star, u_overcast, u_time, u_shown;
${FADE}
float dice(vec2 p) { return texture2D(u_noise, (mod(p, 256.) + .5) / 256.).g; }
// How much of a pixel a dot covers, from the middle of the dot.
float square(vec2 off) { vec2 in_ = clamp((${(DOT / 2).toFixed(3)} * u_cell - abs(off)) / u_sharp + .5, 0., 1.); return in_.x * in_.y; }

// Stars: the same square dots, but let off the grid, for they turn slowly about a pole off the picture and have to glide.
// Most only shine, and faintly. One in five twinkles.
float stars(vec2 p) {
  vec2 pole = vec2(.25, .79), from = (p - pole) * u_tall;
  float a = u_time * .015, c = cos(a), s = sin(a), pitch = u_cell * 1.3;
  vec2 at = vec2(from.x * c + from.y * s, from.y * c - from.x * s) / pitch, id = floor(at);
  float seed = dice(id);
  if (seed < .955) return 0.;
  vec2 off = (at - id - .32 - .36 * vec2(dice(id + 31.), dice(id + 67.))) * pitch;
  float much = dice(id + 91.), beat = .5 + .5 * sin(u_time * (.9 + much) + seed * 1800.);
  return square(vec2(off.x * c - off.y * s, off.x * s + off.y * c)) * (.14 + .4 * much * much) * (dice(id + 13.) > .8 ? .35 + 1.25 * beat * beat : 1.);
}

void main() {
  vec4 c = texture2D(u_smooth, v);
  float high = v.y * u_size.y / u_tall - ${(1 - HORIZON).toFixed(3)}, sky = high > 0. ? left(high) : 1., open = clamp((1. - c.a) / (1. - ${OPEN} * sky), 0., 1.);
  c.a = 1. - open * (1. - sky);
  vec2 at = vec2(v.x - .5, 1. - v.y) * u_size / u_cell, cell = floor(at), side = vec2(1., -1.) / u_grid, zero = vec2(.5, 1.);
  if (u_star > .01 && high > 0. && sky > 0. && open > 0.) c.rgb = mix(c.rgb, vec3(.92, .95, 1.) * c.a, stars(vec2((v.x - .5) * u_size.x / u_tall, high)) * u_star * open * sky * smoothstep(.5, 1., u_shown) * smoothstep(0., .1, high));
  // What the dots shed around them: without it, squares with gaps between them would come out far darker than what they stand for.
  vec4 shed = texture2D(u_dots, at * side + zero) * open;
  if (shed.a > 0.) {
    vec4 one = texture2D(u_dots, (cell + .5) * side + zero) * open;
    shed *= (high > 0. ? mix(.5, .8, u_overcast) : .3) * smoothstep(0., .3, shed.a);
    one *= square((at - cell - .5) * u_cell);
    c = c * (1. - shed.a) + shed;
    c = c * (1. - one.a) + one;
  }
  c.rgb += (texture2D(u_noise, gl_FragCoord.xy / 256.).g - .5) / 160. * c.a;   // too fine to see; without it the dark walls show steps
  gl_FragColor = c;
}`;

/** The day, by the hour: the sky overhead and at the horizon, each wall's face, its middle and the light along its brow, and the clouds. */
const DAY: [number, ...string[]][] = [
  // hour  top       horizon    right: face, middle, brow          left: face, middle, brow            cloud
  [0, "#081420", "#172856", "#312a6d", "#20124f", "#94a8d9", "#07061a", "#04030f", "#2a2e51", "#1c2b52"],
  [4, "#071120", "#172856", "#312a6d", "#20124f", "#94a8d9", "#07061a", "#04030f", "#2a2e51", "#1c2b52"],
  [5, "#1d1118", "#9d544a", "#342a6a", "#22124d", "#a1aad1", "#07061a", "#04030f", "#2b2e50", "#e0896c"],
  [6, "#351614", "#ff6d3d", "#403173", "#2a1553", "#c2bfdc", "#090818", "#05040f", "#30345c", "#ffc777"],
  [7, "#2a171d", "#f2724e", "#835ca6", "#5a2b7b", "#ffffff", "#090716", "#05030e", "#3a2530", "#ffd394"],
  [8.5, "#1c1d3a", "#b38484", "#473987", "#2d1861", "#d4ddff", "#0b0a20", "#060414", "#2d2f54", "#ffe0c0"],
  [12, "#1c1d3a", "#af8283", "#1f194e", "#140b38", "#8490c0", "#1a1544", "#10092f", "#7c86b9", "#ffe4cc"],
  [15.5, "#1c1d3a", "#b58585", "#0b0920", "#060414", "#6b6380", "#3c3078", "#28164f", "#c0caf5", "#ffe0c0"],
  [17, "#2a171d", "#f2724e", "#090716", "#05030e", "#5a4450", "#6a4c9a", "#44216f", "#fffdff", "#ffd394"],
  [18, "#351614", "#ff6d3d", "#2f255e", "#1f1044", "#a6a6c2", "#0d0a24", "#070516", "#3e406a", "#ffc777"],
  [19, "#1d1118", "#a5584c", "#342a6a", "#22124d", "#a1aad1", "#07061a", "#04030f", "#2b2e50", "#e0896c"],
  [20, "#081420", "#172856", "#312a6d", "#20124f", "#94a8d9", "#07061a", "#04030f", "#2a2e51", "#1c2b52"],
];
const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
const HOURS = [...DAY, [24, ...DAY[0].slice(1)] as (typeof DAY)[number]].map(([hour, ...inks]) => ({ hour, inks: inks.map(rgb) }));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (low: number, high: number, value: number) => { const t = Math.max(0, Math.min(1, (value - low) / (high - low))); return t * t * (3 - 2 * t); };

/** What time it is after so many seconds: a day takes ninety, from half past eight, and lingers over dawn and dusk. The lights are green one night and violet the next. */
export const clock = (seconds: number) => {
  const days = 8.5 / 24 + seconds / 90, part = days % 1;
  return { hour: (part + .6 / (4 * Math.PI) * Math.sin(4 * Math.PI * part)) * 24, night: Math.floor(days - .75) };
};

/** How far above the frame's top the walls reach at the edges of a picture this wide and tall, whichever way the river bends. */
export const above = (width: number, height: number) => Math.ceil(height * Math.max(.1, .73 * (LENS * width / height / 2 + .16) - HORIZON + .06));

export type Moment = { hour: number; violet: boolean; travelled: number; time: number; eye: number; shown: number };
export type Canyon = NonNullable<ReturnType<typeof createCanyon>>;

export function createCanyon(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const build = (source: string) => {
    const program = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, CORNER], [gl.FRAGMENT_SHADER, source]] as const) { const shader = gl.createShader(type)!; gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader); }
    gl.bindAttribLocation(program, 0, "a"); gl.linkProgram(program);
    const spots = new Map<string, WebGLUniformLocation | null>();
    return { program, at: (name: string) => { if (!spots.has(name)) spots.set(name, gl.getUniformLocation(program, name)); return spots.get(name)!; } };
  };
  const passes = [build(SMOOTH), build(DOTS), build(WHOLE)] as const;
  // Where the browser can say so, the shaders are waited for without holding the page up.
  const waiting = gl.getExtension("KHR_parallel_shader_compile");
  let made = false;
  const ready = () => {
    if (made) return true;
    if (waiting && !passes.every(({ program }) => gl.getProgramParameter(program, waiting.COMPLETION_STATUS_KHR))) return false;
    for (const { program } of passes) if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)).join("\n") || "canyon");
    return made = true;
  };

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = (unit: number, wrap: number) => {
    const it = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, it);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return it;
  };
  // A sheet of random numbers, the same every time.
  texture(0, gl.REPEAT);
  const grains = new Uint8Array(256 * 256 * 4);
  for (let i = 0, n = 20261226; i < grains.length; i++) { n = Math.imul(n ^ n >>> 15, 2246822519) + 0x6d2b79f5 | 0; grains[i] = (n ^ n >>> 13) >>> 24; }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, grains);
  const sheets = [1, 2].map((unit) => ({ unit, it: texture(unit, gl.CLAMP_TO_EDGE), frame: gl.createFramebuffer(), w: 0, h: 0 }));
  const room = (sheet: (typeof sheets)[number], w: number, h: number) => {
    if (sheet.w === w && sheet.h === h) return;
    sheet.w = w; sheet.h = h;
    gl.activeTexture(gl.TEXTURE0 + sheet.unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet.it, 0);
  };

  let width = 0, height = 0, tall = 0, cell = 0, ratio = 1;
  const steps = Array.from({ length: SLICES }, (_, i) => NEAR * GROWTH ** i), bends = new Float32Array(SLICES);
  return {
    ready,
    /** `h` is the frame's height and `over` what is drawn above it, in css pixels; `dot` is one cell of the map's grid. */
    size(w: number, h: number, over: number, dot: number, sharp: number) {
      width = w; height = h + over; tall = h; cell = dot; ratio = sharp;
      const across = Math.round(w * sharp), down = Math.round(height * sharp);
      if (canvas.width !== across || canvas.height !== down) { canvas.width = across; canvas.height = down; }
    },
    /** `detail` is how many pixels of the smooth part there are to one of css. */
    draw({ hour, violet, travelled, time, eye, shown }: Moment, detail: number) {
      if (!width || !ready()) return false;
      const i = Math.max(1, HOURS.findIndex((it) => hour < it.hour)), a = HOURS[i - 1], b = HOURS[i], t = (hour - a.hour) / (b.hour - a.hour);
      const [top, low, upR, midR, rimR, upL, midL, rimL, cloud] = a.inks.map((ink, k) => ink.map((value, c) => mix(value, b.inks[k][c], t)));
      // The sun goes round in a small flat ring about the end of the river.
      const turn = (hour - 6) / 12 * Math.PI, up = Math.sin(turn), sunY = .162 * up, there = smooth(-.068, -.05, sunY);
      const light = 1 - smooth(.75, 1.15, .5 - (up - .025) * 1.558), warm = light * mix(.35, .85, 1 - smooth(0, .1, sunY));
      const end = Math.min(.95, HORIZON + 170 / tall), z = travelled % LAP, way = heading(z), cols = Math.ceil(width / 2 / cell) * 2, rows = Math.ceil(height / cell);
      for (let k = 0; k < SLICES; k++) bends[k] = bend(z + steps[k]);
      room(sheets[0], Math.max(2, Math.round(width * detail)), Math.max(2, Math.round(height * detail)));
      room(sheets[1], cols, rows);
      passes.forEach(({ program, at }, pass) => {
        const sheet = sheets[pass], one = (name: string, value: number) => gl.uniform1f(at(name), value), three = (name: string, value: number[]) => gl.uniform3fv(at(name), value);
        gl.useProgram(program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, sheet?.frame ?? null);
        gl.viewport(0, 0, sheet?.w ?? canvas.width, sheet?.h ?? canvas.height);
        gl.uniform1i(at("u_noise"), 0); gl.uniform1i(at("u_smooth"), 1); gl.uniform1i(at("u_dots"), 2);
        gl.uniform2f(at("u_size"), width, height); gl.uniform2f(at("u_grid"), cols, rows); gl.uniform2f(at("u_way"), Math.cos(way), Math.sin(way));
        one("u_tall", tall); gl.uniform2f(at("u_end"), end - .5, end); one("u_cell", cell); one("u_sharp", 1 / ratio); one("u_pixel", height / tall / sheets[0].h);
        one("u_cam", bend(z)); one("u_eye", eye); one("u_time", time); one("u_shown", shown); gl.uniform1fv(at("u_bend"), bends);
        three("u_top", top); three("u_low", low); three("u_cloud", cloud); three("u_upR", upR); three("u_midR", midR); three("u_rimR", rimR); three("u_upL", upL); three("u_midL", midL); three("u_rimL", rimL);
        three("u_sun", [-.0864 * Math.cos(turn), sunY, there]); three("u_sunInk", [1, mix(.97, .93, warm / .85), mix(.9, .62, warm / .85)]);
        one("u_warm", warm); one("u_lit", mix(.6, 1, smooth(-.1, .12, up)));
        one("u_star", smooth(.06, -.45, up)); one("u_overcast", Math.min(1 - smooth(18.6, 20.4, hour), smooth(4, 5.2, hour))); one("u_aurora", Math.max(smooth(19.5, 22.5, hour), 1 - smooth(2, 4, hour)));
        three("u_glow", violet ? [.62, .45, 1] : [.22, 1, .52]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      return true;
    },
    dispose() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
