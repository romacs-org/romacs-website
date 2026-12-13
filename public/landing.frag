#version 300 es
precision highp float;
uniform sampler2D distanceMap;
uniform vec3 resolution;
uniform vec4 motion;
out vec4 colourOut;
const vec2 MARK_HALF = vec2(1.075342, 1.0);
const vec2 FIELD_HALF = MARK_HALF + 0.38;

// The *Romacs* landing's mark as a lit object: the R and its crescent
// extruded into a slab with rounded edges, ray marched through the distance
// field in iChannel0 (landing_field.wgsl), lit in the Ember Lattice manner
// (a warm key light, a gold rim, a cool fill) and turning slowly.  On open it
// assembles: braille dots, on the lattice of the text cells the page is
// laid out in, rain into the mark's shape, swell into a solid, and the solid
// gains depth and turns.  A band of light crosses it once a cycle and the
// dots of that lattice, etched in its face, glint as the band passes.
//
// Ideas, not code: extruded and rounded distance fields after Inigo
// Quilez's distance-function notes (iquilezles.org/articles/distfunctions),
// the glyph rain after Rezmason's matrix (MIT), a glow after Paper Shaders'
// glow border (Apache-2.0).
//
const float FIELD_RANGE = 0.35;
const float DEPTH = 0.34;
const float ROUND = 0.05;
const float CAMERA = 7.0;
const int STEPS = 48;

const vec3 RED = vec3(1.0, 0.113, 0.1);
const vec3 BLUE = vec3(0.028, 0.43, 1.0);
const vec3 GOLD = vec3(0.66, 0.254, 0.014);
const vec3 BRIGHT = vec3(0.905, 0.797, 0.546);
const vec3 FILL = vec3(0.25, 0.36, 0.62);
const vec3 EMBER = vec3(1.0, 0.16, 0.05);

vec3 key_light() { return vec3(1., .73, .72); }

// RG contains the signed distance in two bytes. B selects the crescent.
struct Field { float d; float m; };
Field field(vec2 p) {
    vec2 uv = vec2(p.x, -p.y) / FIELD_HALF * .5 + .5;
    vec3 t = texture(distanceMap, uv).rgb;
    float d = dot(t.rg, vec2(256., 1.) / 257.);
    return Field((d - .5) * 2. * FIELD_RANGE, t.b);
}

vec2 edgeNormal(vec2 p) {
    vec2 e = vec2(.0043, 0.);
    vec2 n = vec2(field(p+e.xy).d - field(p-e.xy).d,
                  field(p+e.yx).d - field(p-e.yx).d);
    return n / max(length(n), 1e-6);
}

// Object to view: yaw about y, then pitch about x.
vec3 turn(vec3 v, float yaw, float pitch) {
    vec3 a = vec3(cos(yaw) * v.x + sin(yaw) * v.z, v.y, -sin(yaw) * v.x + cos(yaw) * v.z);
    return vec3(a.x, cos(pitch) * a.y - sin(pitch) * a.z, sin(pitch) * a.y + cos(pitch) * a.z);
}

vec3 unturn(vec3 v, float yaw, float pitch) {
    vec3 a = vec3(v.x, cos(pitch) * v.y + sin(pitch) * v.z, -sin(pitch) * v.y + cos(pitch) * v.z);
    return vec3(cos(yaw) * a.x - sin(yaw) * a.z, a.y, sin(yaw) * a.x + cos(yaw) * a.z);
}

// The slab of half depth h whose edges are rounded by r: the field eroded by
// r, extruded, then grown by r.
float body(vec3 p, float h, float r) {
    vec2 w = vec2(field(p.xy).d + r, abs(p.z) - h + r);
    return min(max(w.x, w.y), 0.0) + length(max(w, vec2(0.0))) - r;
}

float hash(vec3 n) {
    return fract(sin(dot(n, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

float ease_out(float x) {
    float y = 1.0 - clamp(x, 0.0, 1.0);
    return 1.0 - y * y * y;
}

// The band of light: its strength at object point p in this phase.
float band(vec2 p, float phase) {
    float along = dot(p, vec2(0.8, 0.6));
    float at = mix(-2.0, 2.0, phase / 0.42);
    return exp(-pow(abs(along - at) / 0.14, 2.0)) * step(phase, 0.42);
}

// How much of a braille dot of RADIUS logical pixels at q's lattice point
// covers q, which is in lattice units of PITCH.
float dot_cover(vec2 q, vec2 pitch, float radius, float scale) {
    vec2 off = (fract(q) - 0.5) * pitch;
    return clamp((radius - length(off)) * scale + 0.5, 0.0, 1.0);
}

struct Lit { vec3 colour; float face; };

Lit shade(vec3 p, float h, float r, vec3 eye, float yaw, float pitch, float phase,
         float flash, vec2 lattice, vec2 pitch_px, float k, float scale) {
    Field f = field(p.xy);
    vec2 w = vec2(f.d + r, abs(p.z) - h + r);
    vec2 g = vec2(0.0, 1.0);
    if (w.x > 0.0 && w.y > 0.0) {
        g = normalize(w);
    } else if (w.x > w.y) {
        g = vec2(1.0, 0.0);
    }
    float side = p.z >= 0.0 ? 1.0 : -1.0;
    vec3 n = turn(normalize(vec3(edgeNormal(p.xy) * g.x, side * g.y)), yaw, pitch);
    vec3 albedo = mix(RED, BLUE, f.m) * 0.62;
    vec3 key = normalize(vec3(-0.45, 0.6, 0.66));
    vec3 rim = normalize(vec3(0.75, 0.35, -0.55));
    vec3 fill = normalize(vec3(-0.6, -0.5, 0.45));
    float back = clamp((p.z + h) / max(2.0 * h, 1e-3), 0.0, 1.0);
    float ndv = max(dot(n, eye), 0.0);
    float spec = pow(max(dot(n, normalize(key + eye)), 0.0), 90.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    // A studio around it: dark floor, a warm soft box above, a gold kicker
    // behind on the right.  Its reflection is the gloss.
    vec3 mirrored = reflect(-eye, n);
    vec3 studio = mix(vec3(0.012, 0.01, 0.009), key_light() * 0.75, smoothstep(0.05, 0.85, mirrored.y))
        + GOLD * 1.6 * smoothstep(0.35, 0.95, dot(mirrored, rim));
    float face = g.y * step(0.0, p.z);
    float sheen = mix(0.8, 1.12, clamp(p.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 c = albedo * (0.06 + 0.7 * max(dot(n, key), 0.0)) * mix(0.25, 1.0, back) * mix(1.0, sheen, face)
        + albedo * FILL * max(dot(n, fill), 0.0) * 0.4
        + studio * (0.08 + fresnel)
        + key_light() * spec * 1.1
        + GOLD * pow(1.0 - ndv, 4.0) * (0.2 + 1.6 * max(dot(n, rim), 0.0));
    float light = band(p.xy, phase);
    // The face keeps the lattice it assembled on: its dots are pressed in
    // and catch the band of light.
    float etched = dot_cover(lattice, pitch_px, 0.22 * min(pitch_px.x, pitch_px.y), scale) * face;
    c = c * (1.0 - 0.1 * etched) + BRIGHT * light * (0.12 + 1.4 * spec + 0.9 * fresnel + 0.6 * etched);
    c += BRIGHT * flash * (0.06 + 1.8 * fresnel);
    return Lit(c, face);
}

vec3 tone(vec3 c) {
    return clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), vec3(0.0), vec3(1.0));
}

vec4 over(vec4 top, vec4 under) {
    return top + under * (1.0 - top.a);
}

// A twist of fine fibres. Project the bundle into one sine grating so
// strand count costs no extra samples. Fade the grating near crossings.
float fibres(float y, float width, float pulse, float pixel) {
    float v = y / width;
    float edge = abs(y) - width;
    float strands = 0.5 + 0.5 * cos(v * 31.41593);
    float woven = strands * strands * smoothstep(7.0, 29.0, width / pixel);
    float veil = (1.0 - smoothstep(0.5, 1.0, abs(v))) * (0.09 + 0.3 * woven);
    float thread = 1.0 / (1.0 + pow(abs(edge) / (pixel * 1.25), 2.0));
    float shine = 0.26 * exp(-abs(edge) * 41.0) + 0.12 * exp(-abs(edge) * 9.0);
    return (veil + thread * 0.65 + shine) * (0.55 + pulse);
}

// The two wings draw out of the mark in opposite directions. The crest
// carries a glint across the weave once per cycle of the existing light.
vec4 ribbons(vec2 p, float pixel, float phase, vec2 extent, vec3 ink) {
    float x = abs(p.x);
    float mask = smoothstep(0.32, 1.04, x) *
        (1.0 - smoothstep(extent.x * 0.68, extent.x, x)) *
        (1.0 - smoothstep(0.88, 1.23, abs(p.y)));
    if (mask <= 0.0) { return vec4(0.0); }
    float time = phase * 6.2831853;
    float a = p.x * 2.32 - 0.55 * sin(time);
    float b = p.x * 1.8 + 0.7 * cos(time);
    float pulse = pow(0.5 + 0.5 * cos(2.4 * x - time), 7.0);
    float y = p.y - 0.36 * sin(a) - 0.12 * sin(b + time);
    float z = p.y + 0.33 * sin(b) + 0.18 * cos(a - time);
    float front = fibres(y, length(vec2(0.028, 0.28 * sin(a + 0.4))), pulse, pixel);
    float back = fibres(z, length(vec2(0.023, 0.23 * cos(b))), 0.55 * (1.0 - pulse), pixel);
    vec3 hot = mix(ink, vec3(1.0), 0.55 * pulse);
    vec3 cool = mix(ink, BLUE, 0.78);
    float intensity = front + back * 0.73;
    vec3 colour = (front * hot + back * 0.73 * cool) / max(intensity, 1e-4);
    float alpha = mask * min(1.0, intensity);
    return vec4(colour * alpha, alpha);
}

vec4 mainImage(vec2 fragCoord) {
    float scale = max(resolution.z, 1e-3);
    vec2 size = resolution.xy / scale;
    vec2 q = vec2(fragCoord.x, resolution.y - fragCoord.y) / scale;
    float k = (size.y - 2.0 * size.y * (0.17 / 1.34)) * 0.5;
    vec2 s = vec2(q.x - size.x * 0.5, size.y * 0.5 - q.y) / k;
    float pixel = 1.0 / (k * scale);
    vec2 pitch_px = vec2(5.0, 5.5) * clamp(size.y / 360.0, 0.45, 1.0);
    float assembled = clamp(motion.w, 0.0, 1.0);
    float phase = fract(motion.z);
    float shape = smoothstep(0.62, 1.0, assembled);
    float yaw = radians(motion.x) * shape;
    float pitch = radians(motion.y) * shape;
    float h = 0.5 * DEPTH * shape + 0.004;
    float r = min(ROUND, h);
    float flash = exp(-pow(abs(assembled - 0.74) / 0.07, 2.0));

    vec3 eye_ray = normalize(vec3(s, -CAMERA));
    vec3 origin = unturn(vec3(0.0, 0.0, CAMERA), yaw, pitch);
    vec3 ray = unturn(eye_ray, yaw, pitch);

    // The glow: the field where the ray crosses the face's plane.
    vec3 front = origin + ray * ((h - origin.z) / ray.z);
    Field near = field(front.xy);
    float reach = max(near.d, 0.0);
    float breath = 0.82 + 0.18 * cos(6.2831853 * phase * 2.0);
    float glow = (exp(-reach / 0.045) * 0.32 + exp(-reach / 0.11) * 0.14)
        * (1.0 - smoothstep(0.12, 0.27, reach)) * breath * smoothstep(0.45, 1.0, assembled);
    vec4 layer = vec4(tone(mix(EMBER, BLUE * 0.7, near.m)) * glow, glow);

    vec3 ink = pow(vec3(112., 203., 255.) / 255., vec3(2.2));
    vec4 streams = ribbons(s, pixel, phase, size / (2.0 * k), ink);
    layer = over(layer, streams * smoothstep(0.08, 0.75, assembled));

    // Braille dots falling into the mark, column by column.
    float dots_on = 1.0 - smoothstep(0.80, 0.95, assembled);
    if (dots_on > 0.0) {
        float col = floor(q.x / pitch_px.x);
        float landed = clamp((assembled - hash(vec3(col, 1.0, 7.0)) * 0.36) / 0.3, 0.0, 1.0);
        float fall = (1.0 - ease_out(landed)) * size.y * 0.8;
        // The mark's lattice waits as a ghost of the braille the page
        // showed, until its column lands.
        vec2 still = (floor(q / pitch_px) + 0.5) * pitch_px;
        Field ghost = field(vec2(still.x - size.x * 0.5, size.y * 0.5 - still.y) / k);
        if (ghost.d < 0.0 && landed < 1.0) {
            float faint = dot_cover(q / pitch_px, pitch_px, 0.3 * min(pitch_px.x, pitch_px.y), scale)
                * 0.22 * (1.0 - landed) * dots_on;
            layer = over(vec4(tone(mix(RED, BLUE, ghost.m)) * faint, faint), layer);
        }
        vec2 lattice = vec2(q.x, q.y + fall) / pitch_px;
        vec2 home = (floor(lattice) + 0.5) * pitch_px;
        Field at = field(vec2(home.x - size.x * 0.5, size.y * 0.5 - home.y) / k);
        if (at.d < 0.0) {
            float swell = smoothstep(0.55, 0.85, assembled);
            float radius = mix(0.3, 0.82, swell) * min(pitch_px.x, pitch_px.y);
            float flicker = landed < 1.0 ? step(0.3, hash(vec3(floor(lattice), floor(assembled * 40.0)))) : 1.0;
            float cover = dot_cover(lattice, pitch_px, radius, scale) * flicker * dots_on;
            float hot = 1.0 - landed;
            vec3 colour = tone(mix(RED, BLUE, at.m) * (0.9 + 1.4 * hot) + GOLD * hot * 1.5);
            layer = over(vec4(colour * cover, cover), layer);
        }
    }

    // The solid: march the slab within its bounds.
    float solid = smoothstep(0.58, 0.86, assembled);
    if (solid > 0.0) {
        vec3 bound = vec3(MARK_HALF.x + 0.06, MARK_HALF.y + 0.06, h + 0.01);
        vec3 safe = mix(ray, vec3(1e-6), lessThan(abs(ray), vec3(1e-6)));
        vec3 t_a = (-bound - origin) / safe;
        vec3 t_b = (bound - origin) / safe;
        float t_near = max(max(min(t_a.x, t_b.x), min(t_a.y, t_b.y)), min(t_a.z, t_b.z));
        float t_far = min(min(max(t_a.x, t_b.x), max(t_a.y, t_b.y)), max(t_a.z, t_b.z));
        // Across the slab the ray moves this far in its plane; the field is
        // a distance, so a ray that starts farther from the mark misses it.
        float across = 2.0 * h * length(ray.xy) / max(abs(ray.z), 1e-3);
        if (t_far > max(t_near, 0.0) && near.d < across + 2.0 * pixel) {
            float t = max(t_near, 0.0);
            float closest = 1e9;
            float closest_t = t;
            bool hit = false;
            for (int i = 0; i < STEPS; i++) {
                float d = body(origin + ray * t, h, r);
                if (d < closest) {
                    closest = d;
                    closest_t = t;
                }
                if (d < 0.25 * pixel) {
                    hit = true;
                    break;
                }
                t += max(d * 0.9, 0.3 * pixel);
                if (t > t_far) { break; }
            }
            float cover = (hit ? 1.0 : clamp(1.0 - closest / (1.5 * pixel), 0.0, 1.0)) * solid;
            if (cover > 0.0) {
                vec3 p = origin + ray * (hit ? t : closest_t);
                vec2 screen = vec2(p.x * k + size.x * 0.5, size.y * 0.5 - p.y * k);
                Lit lit = shade(p, h, r, -eye_ray, yaw, pitch, phase, flash, screen / pitch_px,
                                pitch_px, k, scale);
                layer = over(vec4(tone(lit.colour) * cover, cover), layer);
            }
        }
    }
    return layer;
}

void main() {
    vec4 c = mainImage(gl_FragCoord.xy);
    colourOut = vec4(pow(max(c.rgb / max(c.a, .0001), vec3(0.)), vec3(1./2.2)) * c.a, 1.);
}
