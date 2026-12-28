import { NOISE } from "./shader";

/*
 * The light in the opening, one shader for all it does: a soft cloud of light on a blank page, with other lights chasing
 * round inside it; the same cloud blowing up past the edges of the screen; the field of colour that is left, always on
 * the move; and all of that gathering back into the cloud it came from. It is a sky going over from day to night: a warm
 * light by one edge, the fox's orange and a lighter one, a pale blue beside it, and across from them the blue going down to
 * navy. The cloud's shape and speeds were measured from Arc's first launch, frame by frame.
 *
 * No light is drawn as a shape. Every one has a say in every pixel, louder the nearer it is, and the colour is what they
 * come to between them, so they run into one another and none has an outline. How blue a spot is and how warm are worked out
 * apart, and it is only coloured at the very end: so whatever crosses whatever, it is by way of rose. Where they start and how each one wanders
 * comes from `u_seed`, which is different on every visit.
 */
const LIGHT = `${NOISE}
uniform vec2 u_size;
uniform float u_time;    // time, for the field
uniform float u_swirl;   // how far the field has been thrown round, in radians
uniform float u_seed;    // this visit's own number
uniform float u_way;     // 1 or -1, which way round things go this time

const vec3 BLUE = vec3(.302, .335, .930), DEEP = vec3(.190, .188, .822), ROYAL = vec3(.265, .345, .930);
const vec3 SKY = vec3(.435, .640, .960), LILAC = vec3(.485, .505, .935), AQUA = vec3(.610, .800, .985), DAY = vec3(.390, .555, .965);
const vec3 ORCHID = vec3(.660, .440, .860), ROSE = vec3(.955, .520, .600), FOX = vec3(1., .590, .300), PEACH = vec3(1., .760, .530);
const vec3 ICE = vec3(.655, .850, 1.), APRICOT = vec3(1., .735, .455), CREAM = vec3(1., .870, .690), NAVY = vec3(.075, .095, .365);

vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }

// A number from 0 to 1 that is this visit's own.
float own(float n) { return fract(sin(n * 12.9898 + u_seed) * 43758.5453); }

// Bent out of true by slow waves crossing one another, so that nothing in it keeps a round or a straight side.
vec2 bent(vec2 p, float t, float by) {
  p += by * sin(p.yx * 2.6 + vec2(t * .43, -t * .37) + 6.3 * vec2(own(1.), own(2.)));
  p += by * .6 * sin(p.yx * 4.1 + vec2(-t * .51, t * .47) + 6.3 * vec2(own(3.), own(4.)));
  return p;
}
// How loud a light is from here.
float say(vec2 d, float reach) { return exp(-dot(d, d) / (reach * reach)); }
// From whatever blue it is in to orange, by way of orchid and rose: straight there would be through grey. 'glow' is how warm
// it is, and how much of that is the lighter of the two oranges.
vec3 warmed(vec3 c, vec2 glow) {
  float w = glow.x, light = glow.y;
  c = mix(c, ORCHID, smoothstep(.0, .55, w)); c = mix(c, ROSE, smoothstep(.20, .78, w));
  c = mix(c, mix(FOX, APRICOT, light), smoothstep(.42 - .06 * light, .98 - .14 * light, w)); return mix(c, mix(PEACH, CREAM, light), .7 * smoothstep(.74, 1.05, w));
}
// From whatever blue it is in to navy, by way of royal: straight there from a pale one would be through slate.
vec3 shaded(vec3 c, float depth) { return mix(mix(c, ROYAL, smoothstep(.0, .55, depth)), NAVY, smoothstep(.15, 1., depth)); }

// Where one of the field's lights has got to: riding round with the rest, and in and out through the middle at its own pace.
vec2 roam(float i, float far, float swing) {
  float t = u_time, a = 6.283 * (i / 6. + own(8.) + .10 * own(i + 10.)) + t * (.28 + .26 * own(i + 20.));
  return (far + swing * sin(t * (.66 + .44 * own(i + 30.)) + 6.3 * own(i + 40.))) * vec2(cos(a), sin(a));
}
// 'hush' is 1 where there is writing over the middle of it, 'near' how far out the warm light rides: 1 is by the edge, and
// 'night' how much of the navy there is, 0 to 1. Gives back the blue, and its glow.
vec3 field(vec2 p, float hush, float near, float night, out vec2 glow) {
  vec2 edge = .5 * sqrt(u_size / min(u_size.x, u_size.y)), seen = bent(p, u_time, .115), mid = mix(p, seen, .25) * vec2(1.35, 2.55);
  // White has to be readable on it wherever things have drifted: behind the writing the warm one holds back, and the pale
  // blue is a shade deeper there. Nothing is dimmed, which would turn the orange brown.
  float quiet = hush * exp(-pow(dot(mid, mid), 1.5)), loud = 1. - .35 * quiet;
  // The warm one goes round by the edge of the screen, whatever its shape, and wider at the sides, where the lines end: so it
  // is never out of sight, and stays clear of the writing by where it goes rather than by being cut out round it.
  // A second, smaller one trails behind it by more and less, which draws it out along the edge and leaves it no even side.
  float round = 6.283 * own(9.) + u_swirl + u_way * u_time * .12, trail = round - u_way * (.62 + .30 * sin(u_time * .55 + 6.3 * own(51.)));
  vec2 orbit = near * vec2(1.36, 1.24) * edge, wide = mix(edge, vec2(.5), .4), from = seen + .23 * sin(seen.yx * vec2(3.4, 5.2) + u_time * vec2(.52, -.46) + 6.3 * vec2(own(52.), own(53.)));
  float warm = 1.35 * say((from - (1. + .07 * sin(u_time * .7 + 6.3 * own(50.))) * orbit * vec2(cos(round), sin(round))) / wide, .96);
  float after = say((from - 1.06 * orbit * vec2(cos(trail), sin(trail))) / wide, .84), light = after / (after + .62 * warm + .05);
  warm = (1. - .92 * quiet) * (warm + .92 * after);

  p = turned(p, u_swirl); p.y *= u_way; p = bent(p, u_time, .115);
  float n0 = .16 + .22 * quiet, n1 = say(p - roam(0., .46, .34), .45), n2 = say(p - roam(3., .50, .36), .43), n3 = .9 * say(p - roam(5., .52, .32), .42);
  float n4 = loud * say(p - roam(1., .54, .32), .46), n5 = loud * .8 * say(p - roam(4., .56, .32), .42), n6 = loud * .9 * say(p - roam(2., .52, .34), .44);
  // The palest blue rides beside the warm light, on the side it is headed for.
  float ahead = round + u_way * (1.02 + .22 * sin(u_time * .41 + 6.3 * own(54.)));
  float n7 = (1. - .85 * quiet) * 2.1 * say((from - .98 * orbit * vec2(cos(ahead), sin(ahead))) / wide, .78);
  float cool = n0 + n1 + n2 + n3 + n4 + n5 + n6 + n7;
  vec3 c = (n0 * BLUE + n1 * DEEP + n2 * DEEP + n3 * ROYAL + (n4 + n5) * mix(SKY, DAY, min(1., quiet * 1.6)) + n6 * LILAC + n7 * mix(ICE, SKY, min(1., quiet * 1.6))) / cool;
  // And across from it all, night: not one more light but the far side of the sky, deepening all the way out to the edge, so
  // there is no patch of it to see.
  float away = round + 3.1416 + .75 * sin(u_time * .23 + 6.3 * own(55.)); vec2 to = vec2(cos(away), sin(away));
  float depth = dot(mix(seen, from, .3) / edge, to) + .15 * sin(dot(seen, vec2(-to.y, to.x)) * 1.9 + u_time * .37 + 6.3 * own(56.));
  c = shaded(c, .95 * night * smoothstep(-.42, 1.32, depth + .16 * sin(u_time * .47 + 6.3 * own(57.)) - .55 * (n4 + n5) / cool));
  glow = vec2(warm / (warm + cool - .7 * n7 + 1.2 * quiet) * 1.32, light);
  return c;
}`;

export const SCENE = `${LIGHT}
uniform float u_turn;    // how far round the lights in the cloud have run, in radians
uniform vec3 u_cloud;    // where it is from the middle, and how big, against the screen's shorter side
uniform float u_age;     // seconds since it began to show
uniform float u_show;    // 0 to 1, how much of it is there
uniform float u_fill;    // the screen filling in behind it
uniform float u_field;   // the cloud giving way to the field
uniform float u_home;    // 0 to 1, the field being drawn back in to the cloud
uniform float u_night;   // 0 to 1, how much of the navy is there
uniform float u_bright;  // 1 where the page round the cloud is dark, and 0 where it is white
const float GRAIN = .055;

// The cloud. Gives back its blue and how much of the page it covers, and its glow.
vec4 cloud(vec2 q, out vec2 glow) {
  vec2 o = (q - u_cloud.xy) / max(.001, u_cloud.z); o.y *= u_way;
  float t = u_turn, a = atan(o.y, o.x), old = smoothstep(.5, 2.2, u_age), from = 6.3 * own(5.);
  // Two and three corners, turning at different rates, so it is never the same shape twice.
  float reach = 1. + old * (.13 * cos(2. * (a + t * .40) + 6.3 * own(6.)) + .10 * cos(3. * (a + t * .52) + 6.3 * own(7.)));
  float cover = 1. - smoothstep(.40, 1.68, length(o) / reach);

  // The first light blooms near the middle, then slides out to the rim and starts to run. The warm one follows it.
  float first = smoothstep(.25, .9, u_age), second = smoothstep(1.1, 2.2, u_age);
  float out1 = mix(.20, .82, smoothstep(.6, 1.7, u_age)), out2 = mix(.40, .92, smoothstep(1.2, 2.6, u_age));
  vec2 b = bent(o, t * .8, .13 * old);
  float a1 = from - t, a2 = from + 3.0 - t * 1.13, a3 = from + 1.9 - t * .62, a4 = from + .6 + t * .55, a5 = from + 3.6 + t * .80;
  // On a white page a white light would look like a hole, so it is a clear light blue at its palest.
  float n0 = .30, n1 = first * (1.05 + .25 * sin(t * .6)) * say(b - out1 * vec2(cos(a1), sin(a1)), .84);
  float n2 = second * 1.15 * say(b - out2 * vec2(cos(a2), sin(a2)), .92);
  float n3 = old * .8 * say(b - .80 * vec2(cos(a3), sin(a3)), .88), n4 = old * (.85 + .35 * sin(t * .50)) * say(b - .84 * vec2(cos(a4), sin(a4)), .80);
  float n5 = old * (.45 + .35 * sin(t * .43)) * say(b - .74 * vec2(cos(a5), sin(a5)), .62), cool = n0 + n1 + n3 + n4 + n5;
  vec3 c = (n0 * mix(ROYAL, SKY, .35 * old) + n1 * mix(AQUA, ICE, .5) + n3 * SKY + n4 * DEEP + n5 * ICE) / cool;
  // The far side from the warm one goes down towards navy, though not to the rim, which has the white page to fade into. The
  // lighter orange is on the side the warm one is headed for.
  vec2 warm = vec2(cos(a2), sin(a2)); float ahead = smoothstep(-.35, .55, dot(b - out2 * warm, vec2(warm.y, -warm.x)));
  // On a dark page navy would be a hole in it: there is none there, and the deep blues are lifted, the deeper the more.
  c = shaded(c, (1. - u_bright) * .62 * old * smoothstep(-.25, .95, -dot(b, warm)) * (1. - smoothstep(.35, 1.25, length(o) / reach)));
  c = mix(c, vec3(.80, .87, 1.), u_bright * .5 * smoothstep(.72, .2, dot(c, vec3(.21, .72, .07))));
  glow = vec2(n2 / (n2 + cool) * 1.36, ahead);
  return vec4(c, cover * u_show);
}

void main() {
  float side = min(u_size.x, u_size.y);
  vec2 q = (gl_FragCoord.xy - .5 * u_size) / side;
  vec2 glow = vec2(0.), other = vec2(0.);
  vec4 lit = u_field < 1. || u_fill < 1. ? cloud(q, glow) : vec4(0.);
  // The field is laid out for a near-square and stretched part of the way to the screen's own shape. Going home it is drawn
  // in along with the cloud.
  vec2 p = q / sqrt(u_size / side) * (1. + 1.2 * u_home);
  if (u_field > 0.) { lit.rgb = mix(lit.rgb, field(p, 1., 1., u_night, other), u_field); glow = mix(glow, other, u_field); }
  vec3 colour = warmed(lit.rgb, glow);
  // The burst is carried out from the middle all the way to the farthest corner.
  float front = mix(.14, length(.5 * u_size / side) + .24, u_fill);
  float spread = smoothstep(0., .32, u_fill) * (1. - smoothstep(front - .34, front + .20, length(q)));
  float there = 1. - (1. - lit.a) * (1. - spread);
  // Orange going out into the dark would be brown. It goes out like an ember, by way of red.
  colour = mix(colour, colour * vec3(1., .58, .74), u_bright * smoothstep(.1, .7, glow.x) * (1. - there));

  // Grain, like the tooth of a sheet of paper: it stays where it is and the light goes by underneath. Dealt out afresh
  // every frame it would be the static on a television. Each speck is set against those round it, which leaves only the
  // finest part and no clumps for the eye to catch on.
  vec2 at = floor(gl_FragCoord.xy);
  float speck = grain(at) - .25 * (grain(at + vec2(1., 0.)) + grain(at - vec2(1., 0.)) + grain(at + vec2(0., 1.)) + grain(at - vec2(0., 1.)));
  colour += speck * GRAIN;
  there = clamp(there + speck * GRAIN * 3. * there * (1. - there), 0., 1.);
  gl_FragColor = vec4(colour * there, there);
}`;

/*
 * The same light with nothing round it, for what is printed in it (Lit.tsx): the field alone, seen through the dots. As
 * ink on white it is deepened, the paler it is the more, which keeps the hue and lets the lightest blue and orange be read. As
 * light on a dark page it is the deep blues that have to be lifted, and there is no navy.
 */
export const INK = `${LIGHT}
uniform float u_near, u_deep;
uniform float u_bright;  // 1 where it is read on a dark page, as light, and 0 where it is ink
void main() {
  vec2 p = (gl_FragCoord.xy / u_size - .5) * sqrt(u_size / min(u_size.x, u_size.y));
  vec2 glow; vec3 c = field(p, 0., u_near, .72 * (1. - u_bright), glow);
  c = clamp(warmed(c, glow), 0., 1.);
  vec3 ink = pow(c, vec3(u_deep * (1. + .62 * smoothstep(.62, .84, dot(c, vec3(.21, .72, .07))))));
  // As light it is lifted instead, the deeper it is the more.
  vec3 light = mix(c, vec3(1.), .56 * smoothstep(.72, .2, dot(c, vec3(.21, .72, .07))));
  gl_FragColor = vec4(mix(ink, light, u_bright), 1.);
}`;
