#version 300 es
precision highp float;
layout(location=0) in vec4 placement;
layout(location=1) in vec4 pose;
uniform int segments;
out vec3 local;
out vec2 surface;
flat out vec2 look;

// Lathe profile from the centre of one face to the brushed edge.
const vec3 rim[7] = vec3[](
    vec3(0., .093, 0.), vec3(.955,.093,0.), vec3(.969,.092,.140),
    vec3(.982,.088,.420), vec3(.993,.079,.770),
    vec3(.999,.066,.970), vec3(1.,.049,1.)
);
void main() {
    int seg = gl_VertexID % segments;
    int layer = gl_VertexID / segments;
    float a = float(seg) * (6.28318530718 / float(segments));
    vec2 dir = vec2(cos(a),sin(a));
    float face = layer < 7 ? -1. : 1.;
    vec3 profile = rim[min(layer,13-layer)];
    local = vec3(dir*profile.x,face*profile.y);
    surface = vec2(profile.z,face*sqrt(max(0.,1.-profile.z*profile.z)));
    look = pose.zw;
    vec2 u = pose.xy, v = vec2(-u.y, u.x);
    float c = pose.z, s = sqrt(1.-c*c);
    vec2 screen = placement.xy + placement.zw * (local.x*u + (local.y*c - local.z*s)*v);
    gl_Position=vec4(screen.x,-screen.y,0.,1.);
}
