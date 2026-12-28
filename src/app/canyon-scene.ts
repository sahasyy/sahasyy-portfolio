import { DOT } from "./world-grid";

/*
 * Flying down a canyon while a whole day goes by, after the opening scene of river.ai: its path, its speeds and its day were
 * measured there, and the code is our own. The canyon is a formula: a river that winds, a flat bed, and a wall on
 * each side that rises to a rounded brow. For every point of the picture the first thing in its way is found by looking
 * further and further down the canyon. The walls and the sky are smooth. The water, the clouds, the stars and the northern
 * lights are set in the map's own square dots, one colour to a dot, on the map's grid.
 *
 * The page it stands on is white, or all but black on a device set to dark. So the picture is let go on above its frame until
 * the walls have come to their tops, and they stand whole against the page; only the sky between them thins out into it.
 *
 * It is drawn in three goes: the walls, which may be made smaller than the window as nothing on them is sharp but their edges;
 * the dots, one pixel each; and then the whole, at the screen's full sharpness. There the sky is finished first, dots and all,
 * and the walls are laid over it, so that nothing in the sky can ever show in front of them. Wherever an edge runs, against
 * the sky or against another wall, the walls are worked out once more for every pixel of the screen: enlarged, it would go in steps.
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
uniform float u_whole;                   // and with its sky: all there is to see at once, in heights of the frame. What is in the sky is sized by this
uniform float u_on, u_cam, u_eye, u_time, u_shown;      // u_on: how far down the canyon the eye is; u_cam: how far to the side
uniform vec2 u_end;                      // the sky thins out into the page from the first of these heights to the second
uniform vec2 u_way;                      // the cosine and the sine of where the eye is turned
uniform float u_bend[${SLICES}];         // where the middle of the river is at each step
uniform sampler2D u_noise;
uniform vec3 u_top, u_low, u_cloud, u_sunInk;
uniform vec3 u_sun;                      // where it is, from the vanishing point, and how much of it there is
uniform float u_warm;                    // how much of a sunrise or a sunset it is
const float BED = 2.6, BROW = 6.6, TALL = 8.;

float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return texture2D(u_noise, (i + f + .5) / 256.).r; }
float middle(float z) { return 2. * sin((u_on + z) * ${TURN} + .4); }     // of the river, this far on
float wall(float d) { return TALL * smoothstep(BED, BROW, d); }
// A point of the drawing, in heights of the frame, from where the river runs out of sight; up is up.
vec2 place(vec2 at) { return vec2((at.x - .5) * u_size.x, at.y * u_size.y) / u_tall - vec2(0., ${(1 - HORIZON).toFixed(3)}); }
// How far it goes sideways and up, for each step down the canyon, on the way out through a point; and how long such a step is.
vec3 along(vec2 p) { vec2 q = p * ${LENS.toFixed(5)}; float on = u_way.x - u_way.y * q.x; return vec3(u_way.x * q.x + u_way.y, q.y, sqrt(1. + dot(q, q))) / on; }
// At first there is only sky, and the canyon comes up out of it from the front to the back.
float come(float far) { float front = mix(-16., 130., u_shown); return smoothstep(front + 16., front - 16., far); }
// How far the sky has gone over into the page, this high up. It starts and ends so gently that neither place can be seen.
float blend(float high) { float q = clamp((high - u_end.x) / (u_end.y - u_end.x), 0., 1.); return q * q * (3. - 2. * q); }
float haze(float far) { return smoothstep(30., 108., far); }
// The river lies on a bed of dark violet that is deepest under its middle.
vec3 bed(vec3 c, float d) { return mix(c, vec3(.145, .107, .356) * mix(.7, 1., u_sun.z), smoothstep(3.4, .5, abs(d)) * .6); }
`;

/** The walls, as they are seen through one point of the picture. */
const CANYON = `
uniform vec3 u_upL, u_midL, u_rimL, u_upR, u_midR, u_rimR;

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
  return mix(bed(c, d), mix(u_top, u_low, .8), haze(far) * .96);
}

// How far it is up the slope of a wall for each step up, here: a wall is as steep as three to one, and a pixel then reaches over that much more height.
float steep(float d) { float t = clamp((d - BED) / (BROW - BED), 0., 1.), up = 6. * TALL / (BROW - BED) * t * (1. - t); return sqrt(1. + up * up); }

// What is seen through a point, a pixel being this large there, in heights of the frame. Its last part is how much of the pixel is wall.
vec4 canyon(vec2 p, float pixel) {
  vec3 to = along(p);
  float X = to.x, Y = to.y, foot = pixel * ${(LENS * 1.15).toFixed(4)};
  float z = ${NEAR}, z0 = 0., z1 = 0., g0 = 9., g1 = 9., b0 = 0., b1 = u_cam, clear = 1.;
  vec4 c = vec4(0.);
  for (int i = 0; i < ${SLICES}; i++) {
    float b = u_bend[i], y = u_eye + Y * z;
    if (y < 0.) { float down = u_eye / -Y; b = mix(b1, b, (down - z1) / (z - z1)); z = down; y = 0.; }      // no further than the water
    float d = u_cam + X * z - b, g = y - wall(abs(d));
    if (y == 0. && abs(d) < BED) break;
    if (g < 0.) {
      // Into a wall between this step and the last: closed in on from both ends, each counting for less the longer it stays put.
      float a = z1, w = z, ga = g1, gw = g, m = z, bm = b;
      for (int k = 0; k < 4; k++) { m = mix(a, w, clamp(ga / (ga - gw), .04, .96)); bm = mix(b1, b, (m - z1) / (z - z1)); float gm = u_eye + Y * m - wall(abs(u_cam + X * m - bm)); if (gm < 0.) { w = m; gw = gm; ga *= .5; } else { a = m; ga = gm; gw *= .5; } }
      float here = come(m * to.z);
      c += clear * here * vec4(rock(u_cam + X * m - bm, u_eye + Y * m, m * to.z, (b - b1) / (z - z1)), 1.);
      clear *= 1. - here; break;
    }
    if (g1 < g0 && g1 <= g && i > 1) {
      // It has just passed over a brow. If it all but touched, the brow covers part of this pixel, which is what keeps its edge smooth.
      float curve = g0 - 2. * g1 + g;
      if (curve > 0. && g1 - (g0 - g) * (g0 - g) / (8. * curve) < .12 + foot * z1 * 3.2) {
        float lo = z0, hi = z, m = z1, bm = b1, least = g1, bow = ((b - b1) / (z - z1) - (b1 - b0) / (z1 - z0)) / (z - z0);
        for (int k = 0; k < 6; k++) {
          float m1 = mix(lo, hi, .4), m2 = mix(lo, hi, .6);
          float c1 = b1 + (m1 - z1) * ((b - b1) / (z - z1) + bow * (m1 - z)), c2 = b1 + (m2 - z1) * ((b - b1) / (z - z1) + bow * (m2 - z));
          float a1 = u_eye + Y * m1 - wall(abs(u_cam + X * m1 - c1)), a2 = u_eye + Y * m2 - wall(abs(u_cam + X * m2 - c2));
          if (a1 < a2) { hi = m2; if (a1 < least) { least = a1; m = m1; bm = c1; } } else { lo = m1; if (a2 < least) { least = a2; m = m2; bm = c2; } }
        }
        float some = clamp(1. - least / (foot * m * steep(abs(u_cam + X * m - bm))), 0., 1.) * come(m * to.z);
        if (least < 0.) {
          // It went in between two steps after all: back to where it did, or the wall would be lit there as its brow is.
          float a = z0, ga = g0, w = m, gw = least;
          for (int k = 0; k < 5; k++) {
            m = mix(a, w, clamp(ga / (ga - gw), .06, .94)); bm = b1 + (m - z1) * ((b - b1) / (z - z1) + bow * (m - z));
            float gm = u_eye + Y * m - wall(abs(u_cam + X * m - bm));
            if (gm < 0.) { w = m; gw = gm; ga *= .5; } else { a = m; ga = gm; gw *= .5; }
          }
        }
        if (some > 0.) { c += clear * some * vec4(rock(u_cam + X * m - bm, u_eye + Y * m, m * to.z, (b - b1) / (z - z1)), 1.); clear *= 1. - some; }
      }
      if (clear < .01) break;
    }
    if (Y > 0. && y > TALL + .5) break;
    z0 = z1; g0 = g1; b0 = b1; z1 = z; g1 = g; b1 = b; z *= ${GROWTH};
  }
  return c;
}`;

const WALLS = `${SHARED}${CANYON}
uniform float u_pixel;                   // one pixel of this pass, in heights of the frame
void main() { gl_FragColor = canyon(place(v), u_pixel); }`;

const DOTS = `${SHARED}
uniform vec2 u_grid;                     // how many dots across and down
uniform float u_cell, u_aurora, u_overcast, u_lit, u_broad;
uniform vec3 u_glow;
uniform sampler2D u_walls;

float dice(vec2 p) { return texture2D(u_noise, (mod(p, 256.) + .5) / 256.).g; }
float waves(vec2 p) { return soft(p) * .5 + soft(p * 2.03 + vec2(11., 7.)) * .25; }
// The same noise with a depth to it: two sheets of it, one faded into the other.
float deep(vec3 p) { float k = floor(p.z), f = p.z - k; f = f * f * (3. - 2. * f); vec2 at = p.xy + k * vec2(37., 17.); return mix(soft(at), soft(at + vec2(37., 17.)), f); }
float puffs(vec3 p) { return deep(p) * .5 + deep(p.yzx * 2.03 + 5.) * .25 + deep(p.zxy * 4.1 + 9.) * .125 + deep(p * 8.3) * .0625; }

// Clouds: a layer of them overhead that comes towards you out of the distance, looked up through from below. Most of them stay
// low, about the river's end; higher up the sky is open, and only now and then a small one passes.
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
    float bar = mix(.475, .61, near), much = smoothstep(bar, bar + mix(.32, .16, near), puffs(at * .6 + blown)) * body;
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
  return vec4(mix(mix(u_low * 1.1, u_cloud, .6), min(u_cloud * vec3(1.2, 1.12, 1.02), 1.), smoothstep(.05, .6, lit)), smoothstep(.06, .55, all) * far);
}

// The northern lights: two curtains that start where the river ends and wind upwards, further and further to each side.
vec2 curtain(float up, float t) {        // how far to the side it is this far up, and how steeply it goes there
  float a = up * 6. + t, b = up * 11.4 + t * 1.9 + 2.3, c = up * 3.4 + t * .57 + 1.1, sway = .68 * sin(a) + .34 * sin(b) + .22 * sin(c);
  return .3 * vec2(up * sway, sway + up * (4.08 * cos(a) + 3.88 * cos(b) + .75 * cos(c))) - vec2(.1, 0.);
}
// The fine upright rays within a curtain: for this column of dots, how strong its ray is just now and how high it goes.
vec2 ray(float side) {
  float q = (gl_FragCoord.x - u_grid.x * .5) / 2.3 + side * 7.4, k = floor(q), odd = k + side * 101.;
  float off = (q - k - mix(.2, .8, dice(vec2(odd, 24.)))) / mix(.14, .42, dice(vec2(odd, 54.))), much = dice(vec2(odd, 81.));
  float quiver = .55 + .45 * sin(u_time * mix(.93, 2.9, much) + much * 6.28 + k * .71);
  return vec2(exp(-off * off) * mix(.18, 1.6, pow(much, 1.5)) * quiver, mix(.2, .96, pow(dice(vec2(odd, 117.)), 1.35)));
}
float lights(vec2 p) {
  const float COUNT = 44., STEP = .46 / COUNT;
  float t = u_time * .221, sheet = 0., rays = 0., patches = 0.;
  vec2 ray1 = ray(0.), ray2 = ray(1.);
  for (float k = .5; k < COUNT; k++) {
    // Each strand hangs over the place it rises from, so what is seen here has come up from somewhere below.
    float lift = k * STEP, up = (p.y - lift + .05) / .66;
    if (up < 0.) break;
    vec2 one = curtain(up, t);
    float turn = up * 2.1 + t * .62, gap = .1 + .15 * up + .2 * up * (.5 + .5 * sin(turn)), steep = .25 + .1 * sin(turn) + .21 * up * cos(turn);
    // Where a curtain goes sharply sideways the next strand is far off to the side. Each is made wide enough there to meet it.
    float wide = .007 + .033 * up, reach1 = one.y * STEP / .66, reach2 = (one.y + steep) * STEP / .66, w1 = sqrt(wide * wide + reach1 * reach1), w2 = sqrt(wide * wide + reach2 * reach2);
    float d1 = (p.x - one.x) / w1, d2 = (p.x - one.x - gap) / w2, reach = lift / mix(.13, .33, smoothstep(.03, .56, up)), crest = (reach - .18) / .24;
    vec2 here = vec2(exp(-d1 * d1) * wide / w1, exp(-d2 * d2) * wide / w2) * mix(.6, 1., smoothstep(0., .2, up));
    if (here.x + here.y < .002) continue;
    // Brightest just over its foot, then a shelf, then away.
    sheet += (here.x + here.y) * exp(-reach * .42) * smoothstep(1.34, .94, reach) * (.44 + 2.1 * exp(-crest * crest) + .95 * smoothstep(.22, .36, reach) * smoothstep(1.12, .78, reach)) * mix(1., .5, smoothstep(.52, 1.1, reach));
    vec2 high = vec2(ray1.y, ray2.y) * mix(.45, 1., smoothstep(.03, .58, up));
    rays += dot(here * vec2(ray1.x, ray2.x), smoothstep(high * 1.18, high * .92, vec2(reach))) * smoothstep(.025, .1, reach) * (.74 + .44 * smoothstep(.68, .2, reach));
    // And low down in it, places that glow up and die away.
    float spot = soft(vec2(up * 13. + t * 1.1, p.x * 3.7 + 18.));
    patches += (here.x + here.y) * smoothstep(.018, .08, reach) * smoothstep(.42, .16, reach) * mix(.28, 1.58, pow(spot, 1.55)) * (.72 + .28 * sin(u_time * (.85 + 1.16 * spot) + spot * 6.28));
  }
  // Faint over most of it, and bright only where a curtain folds and many strands stand one behind another.
  float all = (.62 * (1. - exp(-sheet * .08)) + .3 * (1. - exp(-rays * .36)) + .34 * (1. - exp(-patches * .11))) * u_aurora * mix(.6, 1., smoothstep(0., .23, p.y));
  float high = smoothstep(.055, .3, p.y + .05), level = min(1., pow(all, mix(.82, .56, high)) * mix(.9, 1.22, high));
  return level * mix(.56 + .58 * level, .72 + .78 * level, high) * mix(.3, 1., min(1., 1.9 * level * level));
}

void main() {
  vec2 id = floor(gl_FragCoord.xy), cell = vec2(gl_FragCoord.x - u_grid.x * .5, u_grid.y - gl_FragCoord.y) * u_cell;
  vec2 p = place(vec2(cell.x / u_size.x + .5, 1. - cell.y / u_size.y));
  gl_FragColor = vec4(0.);
  if (p.y > u_end.y) return;
  // A dot that is wholly behind the canyon, and so far behind it that its glow is too, need not be worked out.
  vec2 at = vec2(p.x * u_tall / u_size.x + .5, 1. - cell.y / u_size.y), reach = u_cell * 1.6 / u_size;
  float hidden = texture2D(u_walls, at).a;
  for (float i = -1.; i < 2.; i++) for (float k = -1.; k < 2.; k++) hidden = min(hidden, texture2D(u_walls, at + vec2(i, k) * reach).a);
  if (hidden > .999) return;
  vec4 c = vec4(0.);
  if (p.y < 0.) {
    // The river: it runs towards you a little faster than you fly, in two sizes of ripple, brightest down its middle.
    vec3 to = along(p);
    float away = min(u_eye / -to.y, 130.), side = u_cam + to.x * away - middle(away), across = side / 2.7, t = u_time * .51;
    // Far off, one dot covers more than a whole ripple. There they are let go of, or they would flicker.
    float blur = away * away / u_eye * u_cell / u_tall, long_ = smoothstep(1.6, .5, blur), short_ = smoothstep(.7, .2, blur);
    float flow = mix(.375, waves(vec2(across * 1.7, away * .42 + t * 2.6)), long_) * .55 + mix(.375, waves(vec2(across * 3.6 + 40., away * .95 + t * 4.2)), short_) * .45, middle = exp(-across * across * .7);
    float run = smoothstep(.2, .95, .35 + .8 * flow), foam = smoothstep(.58, .7, flow) * (.55 + .45 * sin(away * 5. + t * 6.) * smoothstep(.3, .1, blur));
    float much = (.3 + .7 * min(1., max(run, foam * 1.69))) * mix(.45, 1., middle) * smoothstep(3.4, .5, abs(side)) + (dice(id) - .5) * .12;
    vec3 ink = mix(vec3(.58, .7, .97), vec3(1., .98, .95), smoothstep(.5, 1., much)), sun = vec3(1., .74, .45);
    ink = mix(ink, sun, u_warm * .5) + sun * middle * u_warm * .5 * smoothstep(.36, .62, flow);
    c = vec4(min(ink, 1.), clamp(much * much * 1.15, 0., 1.) * u_lit * come(away * to.z) * (1. - haze(away) * .8));
  } else {
    float late = smoothstep(.5, 1., u_shown);
    vec2 q = p / u_whole;
    if (u_overcast > .01) c = clouds(q) * vec4(1., 1., 1., u_overcast);
    c.a *= 1. - smoothstep(u_end.y * .24, u_end.y * .64, p.y);    // the clouds are gone before the sky is pale
    // They are thin in front of the sun: it shines through them, low in the evening too.
    c.a *= 1. - .92 * u_sun.z * exp(-dot(q - u_sun.xy, q - u_sun.xy) / .0042);
    c.rgb *= c.a;
    // These are light, and light is added: against the pale of the upper sky they may cover next to nothing, or they would be
    // dark there. Lower down they cover more, which keeps their own color where they are strongest.
    if (u_aurora > .003) { float glow = lights(vec2(q.x / u_broad, q.y)); float hold = min(1., glow) * mix(.8, .2, smoothstep(0., .3, blend(p.y))); c = c * (1. - hold) + vec4(min(u_glow * min(glow, 1.3), 1.), hold); }
    gl_FragColor = c * late * (1. - smoothstep(.1, .85, blend(p.y)));
    return;
  }
  gl_FragColor = vec4(c.rgb * c.a, c.a);
}`;

const WHOLE = `${SHARED}${CANYON}
uniform sampler2D u_walls, u_dots;
uniform vec2 u_grid, u_near;             // u_near: one pixel of the walls, as a part of the picture
uniform float u_cell, u_star, u_overcast;
uniform float u_sharp;                   // one pixel of the screen, in css pixels
uniform vec3 u_page;                     // the page above it

float dice(vec2 p) { return texture2D(u_noise, (mod(p, 256.) + .5) / 256.).g; }
// How much of a pixel a dot covers, from the middle of the dot.
float square(vec2 off) { vec2 in_ = clamp((${(DOT / 2).toFixed(3)} * u_cell - abs(off)) / u_sharp + .5, 0., 1.); return in_.x * in_.y; }

// Colours as they are seen (Oklab: how light, then the hue in two parts), and back.
vec3 seen(vec3 c) {
  c = pow(max(c, 0.), vec3(2.2));
  vec3 l = pow(vec3(dot(c, vec3(.4122, .5363, .0515)), dot(c, vec3(.2119, .6807, .1074)), dot(c, vec3(.0883, .2817, .63))), vec3(1. / 3.));
  return vec3(dot(l, vec3(.2105, .7936, -.0041)), dot(l, vec3(1.978, -2.4286, .4506)), dot(l, vec3(.0259, .7828, -.8087)));
}
vec3 shown(vec3 c) {
  vec3 l = vec3(c.x + .3963 * c.y + .2158 * c.z, c.x - .1056 * c.y - .0639 * c.z, c.x - .0895 * c.y - 1.2915 * c.z);
  l *= l * l;
  return pow(clamp(vec3(dot(l, vec3(4.0767, -3.3077, .231)), dot(l, vec3(-1.2684, 2.6098, -.3413)), dot(l, vec3(-.0042, -.7034, 1.7076))), 0., 1.), vec3(1. / 2.2));
}

// The sky, and how much of it there still is before it is the page.
vec4 sky(vec2 p) {
  float t = clamp(1. - p.y / (u_end.y * .84), 0., 1.), rise = pow(t * .95, 1.6);
  vec2 q = p / u_whole, to = q - u_sun.xy;
  vec3 c = mix(u_top, u_low, rise) + u_low * u_warm * .34 * exp(-max(q.y, 0.) * 5.5 - q.x * q.x * 9.);      // and a glow where the river ends
  float away = length(to) / .054, bright = smoothstep(.5, 1., u_shown) * u_sun.z;
  // Rays that turn slowly round the sun, some long and some short, never the same for long.
  vec2 round = to / max(length(to), 1e-4), slow = vec2(cos(u_time * .02), sin(u_time * .02));
  round = vec2(round.x * slow.x - round.y * slow.y, round.x * slow.y + round.y * slow.x);
  float ray = pow(soft(round * 4. + vec2(u_time * .22, 3.)) * (.5 + .6 * soft(round * 10. - vec2(u_time * .36, 9.))), 1.6);
  // White hot, with a warm rim and a warm glow around it, and only a breath of rays.
  vec3 rim = mix(vec3(1., .6, .4), vec3(1., .42, .2), u_warm);
  c += rim * bright * (exp(-away * away * 1.6) * .6 + exp(-away * 1.6) * .28 + exp(-away * mix(2.4, .9, ray)) * ray * .16);
  c = mix(c, mix(mix(rim, u_sunInk, .6), mix(vec3(1.), vec3(1., .9, .5), smoothstep(.4, .8, u_warm)), smoothstep(.62, .4, away)), bright * smoothstep(.74, .46, away));
  // Upwards it goes over into the page: evenly to the eye, and, where that is to white, through its own colour and not grey.
  float up = blend(p.y);
  vec3 here = seen(c), hue = seen(mix(u_low, u_cloud, .4)), page = seen(u_page);
  c = shown(vec3(mix(here.x, page.x, up), mix(here.yz, page.yz, up) + hue.yz / max(length(hue.yz), .02) * up * (1. - up) * (.24 + .24 * up) * smoothstep(.5, 1., page.x)));
  return vec4(c, 1.) * (1. - smoothstep(.5, 1., up));
}

// Stars: a few of the map's dots, here and there, and they never move. More than half of them twinkle, each in its own time.
float star(vec2 id) {
  float seed = dice(id + 128.);
  if (seed < .962) return 0.;
  float much = dice(id + 31.), light = .16 + .5 * much * much, own = dice(id + 67.);
  if (own < .4) return light;
  float beat = .5 + .5 * sin(u_time * (1.7 + 1.5 * own) + seed * 900.);
  return light * mix(.15, 1.65, beat * beat);
}

void main() {
  vec2 p = place(v);
  vec4 wall = texture2D(u_walls, v), c = vec4(0.);
  // The walls were drawn with fewer pixels than the screen has. Where those next to each other are not alike an edge runs, and it is drawn here.
  vec4 apart = max(max(abs(texture2D(u_walls, v + vec2(u_near.x, 0.)) - wall), abs(texture2D(u_walls, v - vec2(u_near.x, 0.)) - wall)), max(abs(texture2D(u_walls, v + vec2(0., u_near.y)) - wall), abs(texture2D(u_walls, v - vec2(0., u_near.y)) - wall)));
  if (max(max(apart.r, apart.g), max(apart.b, apart.a)) > .03) wall = canyon(p, u_sharp / u_tall);
  if (wall.a < 1.) {
    vec2 at = vec2(v.x - .5, 1. - v.y) * u_size / u_cell, cell = floor(at), side = vec2(1., -1.) / u_grid, zero = vec2(.5, 1.);
    float dot_ = square((at - cell - .5) * u_cell);
    c = sky(p);
    if (p.y < 0.) {
      // The river's bed, dark under its dots, going over into the sky far off.
      vec3 to = along(p);
      float away = min(u_eye / max(-to.y, 1e-4), 160.), far = away * to.z;
      c.rgb = mix(c.rgb, mix(bed(vec3(.012, .008, .024), u_cam + to.x * away - middle(away)), mix(u_top, u_low, .8), haze(far) * .96), come(far));
    } else if (u_star > .01) c.rgb = mix(c.rgb, vec3(.92, .95, 1.) * c.a, star(cell) * dot_ * u_star * c.a * smoothstep(.5, 1., u_shown) * smoothstep(.02, .12, p.y));
    // What the dots shed around them: without it, squares with gaps between them would come out far darker than what they stand for.
    vec4 shed = texture2D(u_dots, at * side + zero);
    if (shed.a > 0.) {
      vec4 one = texture2D(u_dots, (cell + .5) * side + zero) * dot_;
      shed *= (p.y > 0. ? mix(.56, .88, u_overcast) : .3) * smoothstep(0., .3, max(shed.a, max(shed.r, max(shed.g, shed.b))));
      c = c * (1. - shed.a) + shed;
      c = c * (1. - one.a) + one;
    }
  }
  c = c * (1. - wall.a) + wall;
  c.rgb += (texture2D(u_noise, gl_FragCoord.xy / 256.).g - .5) / 160. * c.a;   // too fine to see; without it the dark walls show steps
  gl_FragColor = c;
}`;

/** The day, by the hour: the sky overhead and at the horizon, each wall's face, its middle and the light along its brow, and the clouds. */
const DAY: [number, ...string[]][] = [
  // hour  top       horizon    right: face, middle, brow          left: face, middle, brow            cloud
  [0, "#060c1b", "#172856", "#312a6d", "#20124f", "#94a8d9", "#07061a", "#04030f", "#2a2e51", "#1c2b52"],
  [4, "#060c1b", "#172856", "#312a6d", "#20124f", "#94a8d9", "#07061a", "#04030f", "#2a2e51", "#1c2b52"],
  [5, "#1d1118", "#9d544a", "#342a6a", "#22124d", "#a1aad1", "#07061a", "#04030f", "#2b2e50", "#e0896c"],
  [6, "#351614", "#ff6d3d", "#403173", "#2a1553", "#c2bfdc", "#090818", "#05040f", "#30345c", "#ffc777"],
  [7, "#2a171d", "#f2724e", "#835ca6", "#5a2b7b", "#ffffff", "#090716", "#05030e", "#3a2530", "#ffd394"],
  [8.5, "#1c1d3a", "#b38484", "#473987", "#2d1861", "#d4ddff", "#0b0a20", "#060414", "#2d2f54", "#ffe0c0"],
  [12, "#1c1d3a", "#af8283", "#1f194e", "#140b38", "#8490c0", "#1a1544", "#10092f", "#7c86b9", "#ffe4cc"],
  [15.5, "#1c1d3a", "#b58585", "#0b0920", "#060414", "#6b6380", "#3c3078", "#28164f", "#c0caf5", "#ffe0c0"],
  [17, "#2a171d", "#f2724e", "#090716", "#05030e", "#5a4450", "#6a4c9a", "#44216f", "#fffdff", "#ffd394"],
  [18, "#351614", "#ff6d3d", "#2f255e", "#1f1044", "#a6a6c2", "#0d0a24", "#070516", "#3e406a", "#ffc777"],
  [19, "#1d1118", "#a5584c", "#342a6a", "#22124d", "#a1aad1", "#07061a", "#04030f", "#2b2e50", "#e0896c"],
  [20, "#060c1b", "#172856", "#312a6d", "#20124f", "#94a8d9", "#07061a", "#04030f", "#2a2e51", "#1c2b52"],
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

/** How far above the frame's top there is something to draw: the sky, or the walls at the edges of a wide picture, whichever way the river bends. */
export const above = (width: number, height: number, sky: number) => Math.ceil(Math.max(sky + 2, height * (.73 * (LENS * width / height / 2 + .16) - HORIZON + .06)));

export type Moment = { hour: number; violet: boolean; travelled: number; time: number; eye: number; shown: number; page: string };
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
  const passes = [build(WALLS), build(DOTS), build(WHOLE)] as const;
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

  let width = 0, height = 0, tall = 0, air = 0, cell = 0, ratio = 1;
  const steps = Array.from({ length: SLICES }, (_, i) => NEAR * GROWTH ** i), bends = new Float32Array(SLICES);
  return {
    ready,
    /** `h` is the frame's height, `over` what is drawn above it and `sky` how far up that the sky goes before it is the page, in css pixels; `dot` is one cell of the map's grid. */
    size(w: number, h: number, over: number, sky: number, dot: number, sharp: number) {
      width = w; height = h + over; tall = h; air = sky; cell = dot; ratio = sharp;
      const across = Math.round(w * sharp), down = Math.round(height * sharp);
      if (canvas.width !== across || canvas.height !== down) { canvas.width = across; canvas.height = down; }
    },
    /** `detail` is how many pixels of the walls there are to one of css. */
    draw({ hour, violet, travelled, time, eye, shown, page }: Moment, detail: number) {
      if (!width || !ready()) return false;
      const i = Math.max(1, HOURS.findIndex((it) => hour < it.hour)), a = HOURS[i - 1], b = HOURS[i], t = (hour - a.hour) / (b.hour - a.hour);
      const [top, low, upR, midR, rimR, upL, midL, rimL, cloud] = a.inks.map((ink, k) => ink.map((value, c) => mix(value, b.inks[k][c], t)));
      // The sun goes round in a small flat ring about the end of the river.
      const turn = (hour - 6) / 12 * Math.PI, up = Math.sin(turn), sunY = .162 * up, there = smooth(-.068, -.05, sunY);
      const light = 1 - smooth(.75, 1.15, .5 - (up - .025) * 1.558), warm = light * mix(.35, .85, 1 - smooth(0, .1, sunY));
      const end = HORIZON + air / tall, whole = 1 + air / tall, broad = Math.max(.55, Math.min(1.5, width / tall / whole / 1.778)), dark = smooth(.06, -.45, up), z = travelled % LAP, way = heading(z), cols = Math.ceil(width / 2 / cell) * 2, rows = Math.ceil(height / cell);
      for (let k = 0; k < SLICES; k++) bends[k] = bend(z + steps[k]);
      room(sheets[0], Math.max(2, Math.round(width * detail)), Math.max(2, Math.round(height * detail)));
      room(sheets[1], cols, rows);
      passes.forEach(({ program, at }, pass) => {
        const sheet = sheets[pass], one = (name: string, value: number) => gl.uniform1f(at(name), value), three = (name: string, value: number[]) => gl.uniform3fv(at(name), value);
        gl.useProgram(program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, sheet?.frame ?? null);
        gl.viewport(0, 0, sheet?.w ?? canvas.width, sheet?.h ?? canvas.height);
        gl.uniform1i(at("u_noise"), 0); gl.uniform1i(at("u_walls"), 1); gl.uniform1i(at("u_dots"), 2);
        gl.uniform2f(at("u_size"), width, height); gl.uniform2f(at("u_grid"), cols, rows); gl.uniform2f(at("u_way"), Math.cos(way), Math.sin(way));
        one("u_tall", tall); one("u_whole", whole); one("u_broad", broad); gl.uniform2f(at("u_end"), end * (.27 + .11 * dark), end); one("u_cell", cell); one("u_sharp", 1 / ratio); one("u_pixel", height / tall / sheets[0].h);
        gl.uniform2f(at("u_near"), 1 / sheets[0].w, 1 / sheets[0].h); one("u_on", z); one("u_cam", bend(z)); one("u_eye", eye); one("u_time", time); one("u_shown", shown); gl.uniform1fv(at("u_bend"), bends);
        three("u_page", rgb(page)); three("u_top", top); three("u_low", low); three("u_cloud", cloud); three("u_upR", upR); three("u_midR", midR); three("u_rimR", rimR); three("u_upL", upL); three("u_midL", midL); three("u_rimL", rimL);
        three("u_sun", [-.0864 * Math.cos(turn), sunY, there]); three("u_sunInk", [1, mix(.97, .93, warm / .85), mix(.9, .62, warm / .85)]);
        one("u_warm", warm); one("u_lit", mix(.6, 1, smooth(-.1, .12, up)));
        one("u_star", dark); one("u_overcast", Math.min(1 - smooth(18.6, 20.4, hour), smooth(4, 5.2, hour))); one("u_aurora", Math.max(smooth(19.5, 22.5, hour), 1 - smooth(2, 4, hour)));
        three("u_glow", violet ? [.5, .36, 1] : [.24, 1, .54]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      return true;
    },
    dispose() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
