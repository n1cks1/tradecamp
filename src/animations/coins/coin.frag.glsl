#version 300 es
precision highp float;
in vec3 local;
in vec2 surface;
flat in vec2 look;
out vec4 outColor;

// Broad softboxes and narrow strip lights in a dark studio.
float glow(float x, float width) {
    float z=x/width;
    return exp2(-z*z);
}
float band(float x,float middle,float halfWidth,float feather) {
    return 1.-smoothstep(halfWidth-feather,halfWidth+feather,abs(x-middle));
}

float chrome(float x, float t, float roll) {
    // Reflected azimuth around the lathed edge, in half turns. Each group
    // of lights is only visible on part of the track. t is flat per coin.
    float p = x + .012*roll;
    float value = 0.;
    if (t < 10.6) {
        value = 44. + 70.*band(p,.08,.17,.073)
            + 116.*glow(p-.487+.023*(t-8.),.089)
            + 98.*glow(p-.61+.011*(t-8.),.052)
            + 177.*smoothstep(.666-.024*(t-8.),.80-.024*(t-8.),p)
            - 17.*glow(p-.36,.041);
    }
    if (t > 8.7 && t < 13.2) {
        float corner=37.+81.*glow(p-.50,.11)+108.*glow(p-.36,.08)
            + 177.*band(p,.717,.181,.105)-20.*glow(p-.256,.072);
        value=mix(value,corner,smoothstep(8.7,10.6,t));
        float glint=31.+111.*glow(p-.58,.12)+181.*glow(p-.825,.137);
        value=mix(value,glint,glow(t-10.,.57));
    }
    if (t > 11. && t < 19.4) {
        float forward = 28. + 38.*glow(p-.91,.11)
            + 69.*glow(p-.10,.26)
            + 159.*band(p,.32+max(16.-t,-.45)*.083,.191,.085)
            + 44.*glow(p-.49-(16.-t)*.07,.15)
            + 83.*glow(p-.96-.031*(t-15.),.036);
        value=mix(value,forward,smoothstep(11.,13.2,t));
    }
    if (t > 17. && t < 21.1) {
        float faceOn=35.+86.*glow(p-.04,.25)+164.*band(p,.29,.198,.087)
            + 75.*glow(p-.53,.148) + 162.*glow(p-.798,.037)
            + 82.*glow(p-.97,.118) - 48.*glow(p-.71,.058);
        value=mix(value,faceOn,smoothstep(17.,19.4,t));
    }
    if (t > 19.2 && t < 26.5) {
        float turn = 19. + 97.*glow(p-.045,.074)+105.*glow(p-.498,.112)
            + 137.*glow(p-.655+.007*(t-21.),.054)
            + 162.*glow(p-.797,.035)*(1.-smoothstep(22.,23.4,t))
            + 95.*glow(p-.96,.085)-28.*glow(p-.73,.039)
            + 214.*glow(p-.287-.011*(t-23.),.039)*smoothstep(21.,21.9,t)
            + 83.*glow(p-.568,.114)*smoothstep(22.,25.,t);
        value=mix(value,turn,smoothstep(19.2,21.1,t));
    }
    if (t > 24.) {
        float last=26. + 173.*band(p,.60+.045*(t-26.),.093,.096)
            + 161.*glow(p-.32,.042)+151.*glow(p-.85,.063);
        value=mix(value,last,smoothstep(24.,26.5,t));
    }
    return clamp(value,13.,232.);
}

float brushed(vec2 p,float t) {
    // The light zone is constant for the entire coin.
    float f=101.+5.*p.x-3.*p.y+15.*glow(t-9.2,1.05);
    if(t<5.25) {
        float back=109.+99.*glow(p.x+.90,.19)+108.*glow(p.x-.84,.46)*smoothstep(2.2,3.8,t)
            +80.*glow(t,.72)-24.*glow(p.y-.7,.45);
        return mix(back,f,smoothstep(3.9,5.25,t));
    }
    if(t<=9.9) return f;
    float stripe=p.x-.123*p.y;
    float near=23.+12.*smoothstep(13.,16.,t)+6.*glow(p.y-.32,.38)
        + 26.*glow(stripe+.84,.21)*glow(t-14.4,1.6)+70.*glow(t-12.,.62);
    f=mix(f,near,smoothstep(9.9,10.9,t));
    if(t<=17.91) return f;
    float strip=38.+151.*glow(p.x-.64-.58*(p.y+.06),.72)
        + 61.*glow(p.x+.98,.22) -12.*glow(p.x+.52,.26);
    f=mix(f,strip,smoothstep(17.91,19.24,t));
    float bright=102.+75.*glow(p.x-.12-.55*p.y,.58)*glow(p.y-.23,.57) -22.*glow(p.x+.77,.17)*glow(p.y-.50,.5);
    f=mix(f,bright,smoothstep(18.9,20.05,t));
    f=mix(f,104.+29.*glow(t-21.1,.81)*glow(p.x-.2,.70),smoothstep(20.,21.15,t));
    return mix(f,36.+28.*smoothstep(26.,29.,t),smoothstep(23.9,25.25,t));
}
float box(vec2 p, vec2 h) {
    vec2 d=abs(p)-h;
    return length(max(d,0.))+min(max(d.x,d.y),0.);
}

float engraving(vec2 p, float t) {
    float angle = mix(-.97,.27,smoothstep(13.,19.,t));
    angle += .17*glow(t-3.,2.) + .95*smoothstep(21.,31.,t);
    vec2 u=vec2(cos(angle),sin(angle));
    vec2 q=vec2(dot(p,u),dot(p,vec2(-u.y,u.x)));
    // The stamped 1 has a slanted flag and a softly milled inner bevel.
    q=look.x>0. ? -q-vec2(-.056,.111) : q-vec2(.022,.038);
    float stem=box(q,vec2(.472,.043));
    float flag=box(vec2(q.x-.414-.32*(q.y+.04),q.y+.154),vec2(.053,.151));
    float d=min(stem,flag)-.01;
    float aa=max(.003,.65*fwidth(d));
    float grad=dot(normalize(vec2(dFdx(d),dFdy(d))+1e-6),vec2(.65,-.76));
    float wall=glow(d+.012,.014+aa)*(.018/(aa+.012));
    return 1.-.224*(1.-smoothstep(-aa,aa,d))+wall*(.49*grad+.086);
}

void main(){
    float t=look.y;
    float metal;
    float engrave=engraving(local.xy,t);
    if(surface.x<.001) {
        metal=brushed(local.xy,t)*engrave;
    } else {
        vec2 n=normalize(surface);
        float tilt=sqrt(1.-look.x*look.x);
        vec2 dir=normalize(local.xy);
        float a=acos(clamp(dir.x,-1.,1.))*.318309886;
        float z=local.z/.093;
        float reflection=chrome(a,t,z);
        float facing=n.x*dir.y*tilt+n.y*look.x;
        // A polished double bevel rolls through a white strip, a dark flag
        // and a second hairline reflection before meeting the satin face.
        float strip=glow(a-.42,.28)+.65*glow(a-.80,.10);
        float lum=mix(13.+.20*reflection,153.,strip);
        float edge=clamp(12.+reflection*.22+lum*glow(abs(n.y)-.875,.097)
            + (.77*reflection+18.)*glow(abs(n.y)-.228,.210),15.,242.);
        metal=mix(reflection*(1.-.052*abs(z)),edge,smoothstep(.04,.40,abs(n.y)));
        metal=mix(metal,brushed(local.xy,t),smoothstep(.974,1.,abs(n.y)));
        metal=mix(metal,.86*reflection+16.,.78*glow(facing,.18));
    }
    // Keep fine grain fixed in the render buffer. Sampling a high-frequency
    // pattern on the rotating surface made thin edges sparkle during scroll.
    vec3 hash=fract(gl_FragCoord.xyx*vec3(.1031,.103,.0973));
    hash+=dot(hash,hash.yzx+33.33);
    float grain=fract((hash.x+hash.y)*hash.z)-.5;
    metal+=grain*3.;
    vec3 tint=vec3(.45,-.1,2.7)+glow(t-12.,.70)*vec3(8.,-2.,1.)+glow(t-20.,1.4)*glow(local.x+.83,.096)*surface.x*vec3(17.,0.,3.);
    outColor=vec4((vec3(metal)+tint)/255.,1.);
}
