"""Build the garden characters with Blender 4.3+.

Run: blender -b --python scripts/build-garden-characters.py
Produces an original, rigged GLB; no external models or textures are required.
Coordinates: Z up, -Y forward. The garden and the preview animate the exported bones.
"""
import bpy
import math
from pathlib import Path
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / 'assets/games/garden/characters'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for datablock in list(bpy.data.materials):
    bpy.data.materials.remove(datablock)

def material(name, color, roughness=.76, metal=0):
    rgb = [int(color[i:i+2], 16) / 255 for i in (1, 3, 5)]
    rgb = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = roughness
    p.inputs['Metallic'].default_value = metal
    return m

M = {k: material(k, c, r) for k,c,r in [
    ('skin','#FFCB9E',.82), ('ear','#EC9E78',.83), ('blush','#EAB39E',.95),
    ('amber','#A6652D',.49), ('peach','#DF815F',.85), ('eye-white','#FFF7EB',.6), ('iris','#492819',.5), ('pupil','#342019',.48),
    ('glint','#FFF9EA',.32), ('smile','#873E2D',.85),
    ('hair','#482E26',.8), ('hair-light','#5E3D2E',.78),
    ('brown-hair','#854D33',.8), ('brown-light','#9A5F3E',.79),
    ('sage','#8D9E77',.88), ('sage-dark','#7B8C65',.88), ('seam','#DBD4A0',.88),
    ('ivory','#F5E6CF',.9), ('ivory-dark','#DDCDB3',.9), ('shirt','#FFF4DF',.9),
    ('trousers','#C19B73',.9), ('trouser-seam','#D3AF86',.9),
    ('skirt','#E29992',.88), ('skirt-dark','#D48680',.88),
    ('shoe','#844D38',.77), ('shoe-dark','#514338',.78), ('sole','#D9C9AC',.85),
    ('sock','#F9F1E2',.93), ('pink-thread','#FFE3D7',.89),
    # The garden can change hair, brows, shoes and tights independently.
    ('brows','#482E26',.8), ('brown-brows','#854D33',.8),
    ('sneaker','#FFF4DF',.9), ('tights','#FFCB9E',.82),
    ('gold','#CB8F4E',.4), ('barrette','#CB8F4E',.4),
    ('petal','#FFF9E6',.85), ('flower-center','#F7B746',.7),
]}
objects = []
rig = None

# The chin stays at the same height above the collar. Use this transform for
# the hair, facial details and eyelid pivots so blinks stay on the new face.
def head_position(point):
    x, y, z = point
    return (.928*x, .952*y, 1.795 + (z-1.795)*.96)

SHOULDER = .342
ELBOW = .403
WRIST = .443

def finish(obj, name, mat, bone=None):
    obj.name = name
    if mat:
        obj.data.materials.append(M[mat])
    if obj.type == 'MESH':
        for p in obj.data.polygons:
            p.use_smooth = True
    if bone:
        # Store bone names until geometry is joined by material. This keeps
        # the downloadable model and mobile draw-call count small.
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        obj.select_set(False)
        if bone == 'head' or bone.startswith('eye_'):
            for v in obj.data.vertices:
                v.co = head_position(v.co)
        elif bone in ('spine', 'hips'):
            # Keep the skirt and bodice on the same curve across the waist.
            for v in obj.data.vertices:
                t = min(1, max(0, (v.co.z - 1.07) / .51))
                v.co.x *= 1 - .115*t
                v.co.y *= 1 - .055*t
        vg = obj.vertex_groups.new(name=bone)
        vg.add(list(range(len(obj.data.vertices))), 1, 'REPLACE')
        obj.parent = rig
        objects.append(obj)
    return obj

def ell(name, pos, scale, mat, bone=None, rotation=None, seg=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, location=pos)
    o = bpy.context.object
    o.scale = scale
    if rotation:
        o.rotation_euler = rotation
    return finish(o, name, mat, bone)

def mesh(name, vertices, faces, mat, bone=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(vertices, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return finish(o, name, mat, bone)

def rounded(name, pos, size, bevel, mat, bone):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.object
    o.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mod = o.modifiers.new('Soft sewn edges', 'BEVEL')
    mod.width = bevel
    mod.segments = 3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish(o, name, mat, bone)

def catmull(points, count):
    p = [Vector(v) for v in points]
    out = []
    for j in range(count+1):
        t = j / count * (len(p)-1)
        i = min(int(t), len(p)-2)
        t -= i
        a,b,c,d = p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
        out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
    return out

def curve(name, points, radius, mat, bone, resolution=20):
    pts = catmull(points, resolution)
    v, f = [], []
    for i,p in enumerate(pts):
        tangent = (pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        axis = Vector((0,1,0))
        if abs(tangent.dot(axis))>.96:
            axis = Vector((1,0,0))
        u = tangent.cross(axis).normalized()
        w = tangent.cross(u).normalized()
        for j in range(8):
            a = 2*math.pi*j/8
            v.append(p+radius*(math.cos(a)*u+math.sin(a)*w))
        if i:
            for j in range(8):
                a = (i-1)*8+j
                b = (i-1)*8+(j+1)%8
                f.append((a,b,b+8,a+8))
    f += [tuple(range(7,-1,-1)),tuple(range(len(v)-8,len(v)))]
    return mesh(name,v,f,mat,bone)

def lock(name, points, width, depth, mat, bone='head', normal=(0,1,0), steps=18):
    """A tapered sculpted hair ribbon, not a stack of spheres."""
    pts = catmull(points,steps)
    v,f=[],[]
    for i,p in enumerate(pts):
        t = i/(len(pts)-1)
        tangent=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        u=tangent.cross(Vector(normal)).normalized()
        w=tangent.cross(u).normalized()
        taper=max(.012, math.sin(math.pi * t) ** .61)
        for j in range(12):
            a=j/12*math.tau
            v.append(p+u*(math.cos(a)*width*taper)+w*(math.sin(a)*depth*taper))
        if i:
            for j in range(12):
                a=(i-1)*12+j;b=(i-1)*12+(j+1)%12
                f.append((a,b,b+12,a+12))
    f.extend([tuple(range(11,-1,-1)),tuple(range(len(v)-12,len(v)))])
    return mesh(name,v,f,mat,bone)

def loft(name, levels, mat, bone, segments=40, pleats=0):
    # levels: (height, x radius, y radius, x center, y center)
    v,f=[],[]
    for i,(z,rx,ry,cx,cy) in enumerate(levels):
        for j in range(segments):
            a=j/segments*math.tau
            p=1+pleats*(1-i/(len(levels)-1))*math.cos(a*12)
            v.append((cx+rx*math.cos(a)*p,cy+ry*math.sin(a)*p,z))
        if i:
            for j in range(segments):
                a=(i-1)*segments+j;b=(i-1)*segments+(j+1)%segments
                f.append((a,a+segments,b+segments,b))
    # The above winding points inward; reverse to light exterior correctly.
    f=[tuple(reversed(face)) for face in f]
    f.extend([tuple(range(segments-1,-1,-1)),tuple(range(len(v)-segments,len(v)))])
    return mesh(name,v,f,mat,bone)

def panel(name, coords, mat, bone, thickness=.012):
    # A tailored polygon with actual thickness, gently beveled edges.
    o=mesh(name,coords,[tuple(range(len(coords)))],mat)
    bpy.context.view_layer.objects.active=o
    mod=o.modifiers.new('Cloth thickness','SOLIDIFY');mod.thickness=thickness
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=o.modifiers.new('Soft hems','BEVEL');mod.width=.012;mod.segments=3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish(o,name,None,bone)

def create_rig(key):
    global rig,objects
    objects=[]
    arm=bpy.data.armatures.new(key+' skeleton')
    rig=bpy.data.objects.new(key,arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    definitions=[
        ('root',(0,0,0),(0,0,.2),None),
        ('hips',(0,0,.92),(0,0,1.13),'root'),
        ('spine',(0,0,1.13),(0,0,1.68),'hips'),
        ('head',(0,0,1.72),(0,0,2.35),'spine'),
    ]
    for side, sign in [('L',-1),('R',1)]:
        shoulder = (sign*SHOULDER, 0, 1.62)
        elbow = (sign*ELBOW, -.01, 1.32)
        wrist = (sign*WRIST, -.04, 1.05)
        eye = sign*.213
        leg = sign*.172
        definitions += [
            ('upperarm_'+side,shoulder,elbow,'spine'),
            ('forearm_'+side,elbow,wrist,'upperarm_'+side),
            ('eye_'+side,head_position((eye,-.45,2.252)),head_position((eye,-.45,2.342)),'head'),
            ('hand_'+side,wrist,(sign*WRIST,-.04,.94),'forearm_'+side),
            ('thigh_'+side,(leg,0,1.04),(leg,0,.61),'hips'),
            ('shin_'+side,(leg,0,.61),(leg,0,.20),'thigh_'+side),
            ('foot_'+side,(leg,0,.20),(leg,-.21,.11),'shin_'+side),
        ]
    for name,head,tail,parent in definitions:
        b=arm.edit_bones.new(name)
        b.head=head;b.tail=tail
        if parent:b.parent=arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.select_set(False)
    return rig

def blend_weights(o, bone_top, bone_bottom, center, width):
    # Smooth bend weights across sleeve elbows and trouser knees.
    top=o.vertex_groups.get(bone_top) or o.vertex_groups.new(name=bone_top)
    bot=o.vertex_groups.get(bone_bottom) or o.vertex_groups.new(name=bone_bottom)
    for v in o.data.vertices:
        t=max(0,min(1,(v.co.z-center)/width+.5))
        top.add([v.index],t,'REPLACE');bot.add([v.index],1-t,'REPLACE')

def head_scale(t):
    # Rounded cheeks from the first sculpt at the smaller head size.
    return max(.0001, 1-t*t)**.42 * (1 + .04 * math.exp(-((t+.38)/.28)**2))


def face_point(x, z, offset=0):
    """Conform the eyes, brow lines and cheek washes to the curved face."""
    t = (z - 2.33) / .535
    return (x, -.493 * math.sqrt(max(.001, head_scale(t)**2 - (x / .56)**2)) - offset, z)


def add_face_shape(obj):
    """Export one optional cheek and chin shape on the same rig."""
    mask = obj.vertex_groups.get('face_surface')
    if not mask:
        return
    obj.shape_key_add(name='Basis')
    oval = obj.shape_key_add(name='Oval', from_mix=False)
    center = head_position((0,0,2.33))[2]
    def smooth(t):
        u = min(1, max(0, t))
        return u*u*(3 - 2*u)

    for v in obj.data.vertices:
        if not any(g.group == mask.index for g in v.groups):
            continue
        x, y, z = v.co
        t = (center-z)/(.535*.96)
        cheek = smooth((t+.22)/.70)
        chin = smooth((t-.03)/.97)
        # Keep the smile broad as the outer jaw tapers in.
        edge = .32 + .68*smooth(abs(x)/.28)
        oval.data[v.index].co = (x*(1-.049*cheek-.255*chin*edge),
                                 y*(1-.052*cheek), z-.034*chin)
    obj.vertex_groups.remove(mask)


def face_oval(name, x, z, width, height, offset, mat, bone):
    # Concentric rings keep the outlines flush at the temples in profile.
    v, f = [face_point(x, z, offset + .006)], []
    count = 24
    for ring in range(1, 5):
        r = ring / 4
        for i in range(count):
            a = math.tau * i / count
            v.append(face_point(x + width * r * math.cos(a), z + height * r * math.sin(a),
                                offset + .006 * (1-r*r)))
            j = 1 + (ring-1)*count + i
            k = 1 + (ring-1)*count + (i+1) % count
            f.append((0, j, k) if ring == 1 else (j-count, j, k, k-count))
    return mesh(name, v, f, mat, bone)


def cheek_wash(side):
    if not bpy.data.images.get('soft-blush'):
        im = bpy.data.images.new('soft-blush', width=64, height=64, alpha=True)
        pixels = []
        for y in range(64):
            for x in range(64):
                r = math.hypot((x-31.5)/31.5, (y-31.5)/31.5)
                pixels.extend([.98, .34, .22, .29 * max(0, 1-r*r)**2])
        im.pixels = pixels
        im.pack()
        m = M['blush']
        m.surface_render_method = 'BLENDED'
        node = m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = im
        shader = m.node_tree.nodes.get('Principled BSDF')
        m.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
        m.node_tree.links.new(node.outputs['Alpha'], shader.inputs['Alpha'])
    v, f = [], []
    for iy in range(9):
        for ix in range(13):
            x = side*.295 + (ix/12-.5)*.29
            z = 2.114 + (iy/8-.5)*.19
            v.append(face_point(x, z, .004))
            if iy and ix:
                a = (iy-1)*13 + ix - 1
                f.append((a, a+1, a+14, a+13))
    o = mesh('Soft cheek tint', v, f, 'blush', 'head')
    uv = o.data.uv_layers.new(name='UVMap')
    for loop in o.data.loops:
        i = loop.vertex_index
        uv.data[loop.index].uv = (i%13/12, i//13/8)
    for n in range(3):
        x = side * (.253 + n*.027)
        curve('Blush stroke', [face_point(x-.007, 2.096, .007), face_point(x+.006, 2.124, .007)],
              .0028, 'peach', 'head', 3)


def build_face(girl):
    face = ell('Soft cheeks and tapered chin', (0,0,2.33), (.56,.493,.535), 'skin', seg=56, rings=36)
    for v in face.data.vertices:
        t = v.co.z
        r = max(.0001, 1-t*t)
        factor = head_scale(t) / math.sqrt(r)
        v.co.x *= factor
        v.co.y *= factor
    finish(face, face.name, None, 'head')
    for s, side in [(-1,'L'),(1,'R')]:
        ell('Ear', (s*.539,.005,2.208), (.098,.066,.115), 'skin', 'head', seg=18, rings=12)
        ell('Ear inset', (s*.577,-.048,2.21), (.046,.018,.068), 'ear', 'head', seg=16, rings=10)
        x, z = s*.213, 2.252
        eye = 'eye_' + side
        face_oval('Cream sclera', x, z, .104, .10, .006, 'eye-white', eye)
        face_oval('Espresso rim', x-s*.01, z, .078, .100, .014, 'iris', eye)
        face_oval('Honey iris', x-s*.01, z-.025, .066, .071, .022, 'amber', eye)
        face_oval('Soft dark pupil', x-s*.01, z+.018, .067, .074, .03, 'pupil', eye)
        face_oval('Bright catchlight', x-.025, z+.05, .017, .018, .041, 'glint', eye)
        face_oval('Lower catchlight', x+.022, z-.051, .007, .008, .037, 'glint', eye)
        lid = [(-.102,-.007),(-.093,.047),(-.055,.09),(.005,.107),(.071,.087),(.103,.039),(.108,-.002)]
        curve('Upper lid', [face_point(x+s*u,z+v,.018) for u,v in lid], .011, 'iris', eye)
        if girl:
            for i in range(2):
                u = .079 + .021*i
                v = .079 - .031*i
                lock('Eyelash', [face_point(x+s*u,z+v,.019),face_point(x+s*(u+.022),z+v+.003,.018),
                                   face_point(x+s*(u+.045),z+v+.030,.015)], .008, .007, 'iris', eye)
        brow = [(-.074,.003),(-.044,.018),(.002,.024),(.045,.017),(.084,-.005)]
        lock('Brow', [face_point(x+s*u,2.435+v,.009) for u,v in brow],
             .018 if girl else .024, .012, 'brown-brows' if girl else 'brows')
        cheek_wash(s)
    ell('Button nose', face_point(0, 2.155, .002), (.032,.027,.032), 'skin', 'head', seg=20, rings=12)
    curve('Quiet smile', [face_point(x,z,.007) for x,z in
          [(-.075,2.069),(-.05,2.05),(0,2.041),(.047,2.05),(.075,2.073)]], .0078, 'smile', 'head')
    # The same shape follows the blush, smile and eyes, even after skin and
    # body meshes are batched by material. Exclude the neck and all hair.
    for obj in objects:
        if obj.name.startswith('Brow'):
            continue
        mask = obj.vertex_groups.new(name='face_surface')
        mask.add(list(range(len(obj.data.vertices))), 1, 'REPLACE')
    ell('Neck', (0,0,1.773), (.122,.116,.166), 'skin', 'spine')


def long_hair(base, light):
    """Waves from crown to waist, with loose tendrils over the shoulders."""
    def drape(name, path, width, depth, color, normal=(0,1,0)):
        piece = lock(name, path, width, depth, color, normal=normal, steps=32)
        # Roots follow the skull. Ends settle on the shoulders and back
        # instead of pivoting through the arms when the head turns.
        blend_weights(piece, 'head', 'spine', 1.96, 1.0)

    lining = loft('Chestnut underlayer', [
        (1.08,.285,.050,0,.37), (1.20,.446,.103,0,.36),
        (1.47,.508,.152,0,.349), (1.72,.532,.165,0,.34),
        (1.91,.563,.21,0,.283), (2.12,.597,.28,0,.234),
        (2.37,.583,.30,0,.213), (2.59,.495,.27,0,.183),
        (2.79,.344,.19,0,.125)], base, 'head')
    blend_weights(lining, 'head', 'spine', 1.96, 1.0)

    for i in range(13):
        # Fan the crown out around the skull, then spread the waves across
        # the back. Staggering the tips keeps the hem of the hair soft.
        a = -.10 + i*(math.pi+.20)/12
        cx, cy = math.cos(a), math.sin(a)
        x = 1 - i/6
        bend = .029*math.sin(i*1.22)
        end = .91 + .18*x*x + .043*math.cos(i*2.5)
        path = [(.06*cx,.03+.06*cy,2.933),
                (.361*cx-.028*cy,.03+.335*cy,2.85),
                (.552*cx,.028+.518*cy,2.637),
                (.619*cx+.04*cy,.029+.56*cy,2.33),
                (.641*cx-.038*cy,.115+.474*cy,2.069),
                (.42*x+.214*cx+.033*cy+bend,.195+.327*cy,1.826),
                (.49*x+.113*cx+.07*cy+.015*math.cos(i),.237+.258*cy,1.6),
                (.533*x+.057*cx+.014*cy-bend,.286+.217*cy,1.36),
                (.57*x-.036*cy-bend,.332+.135*cy,end+.114),
                (.45*x-.041*cy+bend,.367+.148*cy,end)]
        drape('Long chestnut wave',path,.161,.103,light if i in (2,6,10) else base,
              normal=(cx,.52+.63*cy,0))
        if i in (1,4,8,11):
            glints = [(px+.076*cx,py+.104*cy,pz) for px,py,pz in path[2:-1]]
            drape('Chestnut highlight',glints,.032,.024,light,normal=(cx,.6+.55*cy,0))

    for s in [-1,1]:
        lift = .065 if s < 0 else 0
        drape('Side wave',[(s*.10,-.092,2.89),(s*.42,-.20,2.773),
              (s*.558,-.193,2.55),(s*.602,-.166,2.307),(s*.61,-.125,2.08),
              (s*.551,-.047,1.86),(s*.53,.098,1.68),(s*.6,.163,1.464),
              (s*.607,.232,1.256+lift),(s*.52,.261,1.153+lift)],.139,.107,base)
        drape('Face framing curl',[(s*.408,-.29,2.681),(s*.52,-.252,2.41),
              (s*.544,-.27,2.22),(s*.507,-.249,2.035),(s*.405,-.208,1.853),
              (s*.354,-.225,1.724),(s*.384,-.238,1.573+lift),
              (s*.343,-.228,1.442+lift),(s*.274,-.223,1.393+lift)],.077,.06,light)
        drape('Loose curl',[(s*.56,-.241,2.429),(s*.572,-.274,2.194),
              (s*.511,-.248,1.98),(s*.458,-.212,1.808),
              (s*.467,-.194,1.642+lift),(s*.399,-.206,1.473+lift)],.038,.036,base)


def build_hair(girl):
    base, light = ('brown-hair','brown-light') if girl else ('hair','hair-light')
    # The cap follows a high, parted hairline and comes down over the nape.
    vertices, faces = [], []
    for i in range(21):
        for j in range(48):
            angle = j/48*math.tau
            front = max(0, -math.sin(angle))
            end = 2.25 - 1.19 * min(1,front*1.28)**2
            if not girl:
                # Tuck the short hair behind the ears, clear of the slimmer jaw.
                end -= .24 * math.cos(angle)**4
            theta = .001 + i/20*end
            vertices.append((.614*math.sin(theta)*math.cos(angle),
                             .548*math.sin(theta)*math.sin(angle)+.035, 2.34+.609*math.cos(theta)))
            if i:
                a, b = (i-1)*48+j, (i-1)*48+(j+1)%48
                faces.append((a,a+48,b+48,b))
    mesh('Sculpted hair base', vertices, faces, base, 'head')
    if girl:
        long_hair(base, light)
    else:
        for i in range(13):
            angle = -.19 + i * (math.pi+.38)/12
            ca, sa = math.cos(angle), math.sin(angle)
            def strand(r, z, twist=0):
                return (ca*r-sa*twist, .032+.91*r*sa+ca*twist, z)
            wave = .047 * math.cos(i * 2.2)
            pts = [strand(.065,2.93),strand(.355,2.857,.027),strand(.56,2.635,-.025),
                   strand(.55,2.33,.075+wave),strand(.50,2.16+wave,-.026),
                   strand(.425,2.03+wave,-.09)]
            lock('Waved layers',pts,.164,.11,light if i%4==1 else base,normal=(ca,sa,0))
            if i%2==0:
                accent = [strand(.41,2.81,-.087),strand(.562,2.667,-.073),
                          strand(.63,2.5,.04),strand(.609,2.37,.151)]
                lock('Fine hair sweep',accent,.046,.032,light,normal=(ca,sa,0))
    if girl:
        bangs = [
            ([(.045,-.17,2.91),(-.185,-.368,2.831),(-.354,-.427,2.625),
              (-.526,-.339,2.447),(-.636,-.24,2.416)],.136,.082),
            ([(.05,-.19,2.91),(-.067,-.388,2.807),(-.12,-.518,2.628),(-.062,-.517,2.463)],.075,.05),
            ([(.05,-.195,2.91),(.116,-.42,2.788),(.26,-.522,2.602),
              (.411,-.431,2.444),(.559,-.327,2.365)],.142,.083),
            ([(.164,-.34,2.812),(.322,-.409,2.701),(.449,-.334,2.606),
              (.54,-.247,2.42)],.115,.066),
            ([(.06,-.235,2.863),(.028,-.441,2.696),(.071,-.512,2.547),(.162,-.514,2.496)],.048,.037),
            ([(-.19,-.399,2.79),(-.29,-.471,2.648),(-.36,-.421,2.523),(-.446,-.359,2.486)],.044,.031)]
        bangs.extend([
            ([(-.14,-.412,2.815),(-.326,-.498,2.681),(-.491,-.41,2.527),(-.628,-.271,2.567)],.052,.041),
            ([(.068,-.367,2.833),(.188,-.536,2.704),(.299,-.564,2.589),(.442,-.473,2.497)],.04,.038)])
        # Tiny gold barrette with a raised daisy.
        curve('Hair clip',[(.36,-.563,2.572),(.493,-.501,2.54),(.505,-.492,2.551),
                           (.49,-.504,2.57),(.36,-.565,2.601)],.009,'barrette','head',16)
        for i in range(7):
            a = math.tau*i/7
            off = .056*math.cos(a)
            ell('Daisy petal',(.379+off,-.572+.55*off,2.586+.056*math.sin(a)),
                (.042,.025,.027),'petal','head',rotation=(0,-a,0),seg=12,rings=8)
        ell('Marigold center',(.379,-.597,2.586),(.036,.024,.036),'flower-center','head',seg=14,rings=10)
    else:
        bangs = [
            ([(.103,-.18,2.902),(-.128,-.403,2.876),(-.332,-.47,2.751),
              (-.521,-.36,2.659),(-.617,-.256,2.68)],.167,.087),
            ([(.09,-.298,2.91),(-.127,-.494,2.783),(-.286,-.533,2.594),(-.421,-.417,2.471)],.13,.086),
            ([(.09,-.333,2.888),(.02,-.509,2.734),(.034,-.579,2.548),(.139,-.514,2.426)],.1,.077),
            ([(.06,-.26,2.91),(.277,-.424,2.837),(.397,-.481,2.676),(.392,-.421,2.497)],.145,.094),
            ([(.255,-.225,2.86),(.471,-.34,2.724),(.564,-.29,2.552),(.622,-.182,2.504)],.116,.073),
            ([(-.273,-.378,2.736),(-.426,-.383,2.591),(-.481,-.307,2.441),(-.464,-.279,2.297)],.116,.077),
            ([(.401,-.332,2.611),(.517,-.298,2.474),(.511,-.265,2.25)],.093,.066)]
        bangs.extend([
            ([(-.058,-.415,2.86),(-.179,-.53,2.792),(-.368,-.524,2.698),(-.494,-.46,2.728)],.059,.045),
            ([(.086,-.418,2.82),(.115,-.55,2.676),(.163,-.55,2.553),(.222,-.466,2.498)],.049,.032),
            ([(.2,-.485,2.817),(.35,-.538,2.709),(.43,-.462,2.581),(.495,-.367,2.524)],.052,.037)])
        lock('Cowlick',[(.098,-.106,2.86),(.132,-.196,3.033),(.035,-.21,3.107),
                         (-.08,-.165,3.085),(-.165,-.124,3.028)],.039,.031,base)
        for s in [-1,1]:
            lock('Tousled tips',[(.03,-.055,2.868),(s*.212,-.221,2.946),(s*.392,-.196,2.863),
                                 (s*.536,-.104,2.878)],.101,.077,light)
            lock('Soft sideburn',[(s*.501,-.203,2.55),(s*.537,-.211,2.357),(s*.498,-.187,2.187)],.078,.065,base)
    for i, (pts, width, depth) in enumerate(bangs):
        lock('Swept fringe',pts,width,depth,light if i in (1,4) else base)

def build_body(girl):
    top = 'ivory' if girl else 'sage'
    loft('Torso', [(1.018,.325,.213,0,0),(1.065,.339,.219,0,0),(1.28,.305,.201,0,0),
                   (1.5,.335,.215,0,0),(1.61,.347,.193,0,0),(1.687,.246,.148,0,0),
                   (1.706,.145,.12,0,0)], top, 'spine')
    loft('Collar', [(1.68,.146,.135,0,0),(1.732,.141,.13,0,0)], 'shirt', 'spine')
    if girl:
        # Pinafore bib, front straps and overlapping pleats.
        loft('Pleated skirt',[(.644,.443,.289,0,0),(.664,.45,.295,0,0),(.78,.428,.279,0,0),
             (1.03,.348,.238,0,0),(1.233,.312,.213,0,0)],'skirt','hips',segments=84,pleats=.041)
        loft('Waistband',[(1.183,.333,.233,0,0),(1.237,.326,.227,0,0),(1.25,.32,.221,0,0)],'skirt-dark','spine')
        for s in [-1,1]:
            # A continuous strap follows the blouse over the shoulder.
            path = [(.178,-.218,1.434),(.19,-.201,1.541),(.202,-.17,1.621),
                    (.202,-.098,1.694),(.202,0,1.712),(.202,.098,1.694),
                    (.202,.17,1.621),(.19,.201,1.541),(.178,.218,1.434)]
            verts, faces = [], []
            for i, (x,y,z) in enumerate(catmull(path, 24)):
                for k in [-1,1]:
                    verts.append((s*(x+k*.034),y*(1-k*.067),z-k*.006))
                if i:
                    j = i*2
                    faces.append((j-2,j-1,j+1,j))
            strap = mesh('Pinafore strap',verts,faces,'skirt')
            bpy.context.view_layer.objects.active = strap
            thick = strap.modifiers.new('Woven cotton','SOLIDIFY')
            thick.thickness = .022
            thick.offset = 0
            bpy.ops.object.modifier_apply(modifier=thick.name)
            finish(strap,'Pinafore strap',None,'spine')
            ell('Brass snap',(s*.179,-.236,1.454),(.032,.014,.032),'gold','spine',seg=16,rings=10)
        loft('Dress bodice',[(1.229,.315,.216,0,0),(1.46,.344,.226,0,0),
             (1.478,.341,.223,0,0)],'skirt','spine')
        hem = []
        for i in range(85):
            a = i/84*math.tau
            r = 1+.04*math.cos(12*a)
            hem.append((.445*r*math.cos(a),.295*r*math.sin(a),.683))
        curve('Scalloped hem',hem,.004,'pink-thread','hips',84)
        panel('Patch pocket',[(.106,-.271,1.025),(.258,-.217,1.025),(.287,-.247,.877),
                               (.248,-.262,.85),(.146,-.286,.85),(.106,-.295,.878)],'skirt-dark','hips')
        curve('Pocket rim',[(.11,-.275,1.018),(.188,-.249,1.014),(.26,-.223,1.018)],.005,'pink-thread','hips',8)
    else:
        panel('Cream T-shirt',[(-.079,-.225,1.675),(.079,-.225,1.675),
                               (.072,-.237,1.05),(-.072,-.237,1.05)],'shirt','spine')
        for s in [-1,1]:
            panel('Pointed jacket collar',[(s*.071,-.223,1.672),(s*.161,-.145,1.74),
                  (s*.276,-.199,1.578),(s*.182,-.234,1.61),(s*.119,-.251,1.561)],'sage','spine',.027)
            curve('Collar piping',[(s*.259,-.217,1.596),(s*.182,-.247,1.624),
                  (s*.12,-.266,1.58)],.004,'seam','spine',10)
            curve('Jacket placket',[(s*.08,-.234,1.666),(s*.077,-.239,1.37),
                  (s*.069,-.246,1.03)],.013,'sage','spine',12)
            pocket = [(s*.15,-.199,1.275),(s*.298,-.096,1.272),(s*.305,-.112,1.124),
                      (s*.279,-.154,1.096),(s*.188,-.205,1.096),(s*.153,-.218,1.119)]
            panel('Jacket pocket',pocket,'sage-dark','spine',.015)
            curve('Pocket topstitch',[(s*.15,-.219,1.26),(s*.23,-.181,1.259),
                                      (s*.302,-.12,1.258)],.005,'seam','spine',10)
            for i in range(10):
                z=1.054+.051*i
                curve('Placket stitch',[(s*.099,-.225,z),(s*.099,-.225,z+.02)],.0035,'seam','spine',2)
        for z in [1.507,1.371,1.235,1.095]:
            ell('Antique brass button',(-.125,-.228,z),(.026,.015,.027),'gold','spine',seg=14,rings=10)
        loft('Trouser yoke',[(.879,.177,.026,0,0),(.932,.287,.076,0,0),(.999,.297,.092,0,0),
                             (1.091,.299,.178,0,0)],'trousers','hips')

    for side,s in [('L',-1),('R',1)]:
        arm='upperarm_'+side;fore='forearm_'+side;hand='hand_'+side
        wrist = s*WRIST
        sleeve = loft('Sculpted sleeve',[
            (1.055,.082,.086,wrist,-.04),
            (1.10,.089,.092,s*(WRIST-.005),-.035),
            (1.21,.102 if girl else .092,.099,s*(ELBOW+.021),-.02),
            (1.32,.109 if girl else .095,.104,s*ELBOW,-.01),
            (1.40,.112 if girl else .102,.11,s*(ELBOW-.018),-.002),
            (1.54,.112,.117,s*(SHOULDER+.004),0),
            (1.602,.108,.106,s*(SHOULDER-.014),0),
            (1.645,.086,.084,s*(SHOULDER-.042),0),
            (1.665,.048,.046,s*(SHOULDER-.08),0),
            (1.67,.009,.01,s*(SHOULDER-.091),0)],top,arm,segments=24)
        blend_weights(sleeve,arm,fore,1.32,.20)
        loft('Rolled cuff',[
            (1.06,.089,.092,wrist,-.04),(1.075,.097,.098,wrist-s*.003,-.04),
            (1.14,.097,.098,wrist-s*.01,-.033),(1.15,.088,.089,wrist-s*.01,-.033)],
            'sage-dark' if not girl else 'ivory-dark',fore,segments=24)
        ell('Palm',(wrist,-.045,.99),(.073,.062,.099),'skin',hand)
        ell('Thumb',(wrist-s*.056,-.075,.985),(.029,.031,.051),'skin',hand,rotation=(0,s*-.3,0),seg=16,rings=10)
        for i in range(4):
            ell('Finger',(wrist+(i-1.5)*.028,-.051,.936+(abs(i-1.4))*.008),(.018,.031,.046),'skin',hand,seg=12,rings=10)
        if not girl and side=='L':
            loft('Watch leather strap',[(1.023,.087,.086,wrist,-.04),(1.061,.087,.086,wrist,-.04)],'shoe-dark',fore,segments=24)
            ell('Watch case',(wrist,-.130,1.04),(.037,.014,.041),'gold',fore,seg=20,rings=12)
            ell('Watch dial',(wrist,-.143,1.04),(.029,.006,.032),'shirt',fore,seg=20,rings=12)
            curve('Watch hands',[(wrist-.015,-.151,1.048),(wrist,-.151,1.040),(wrist,-.151,1.06)],.0025,'shoe-dark',fore,8)
        x=s*.172;thigh='thigh_'+side;shin='shin_'+side;foot='foot_'+side
        if not girl:
            leg=loft('Tapered trousers',[(.23,.115,.125,x,0),(.32,.12,.127,x,0),(.57,.138,.144,x,0),(.727,.153,.161,x*.961,0),(.907,.171,.172,x*.91,0),(1.035,.164,.172,x*.91,0)],'trousers',thigh,segments=24)
            blend_weights(leg,thigh,shin,.61,.24)
            loft('Trouser cuff',[(.23,.12,.132,x,0),(.25,.127,.138,x,0),(.31,.127,.138,x,0),(.325,.121,.131,x,0)],'trouser-seam',shin,segments=24)
        else:
            leg=loft('Leg',[(.2,.071,.075,x,0),(.35,.081,.085,x,0),(.58,.093,.099,x,0),(.80,.11,.116,x,0),(1.03,.12,.128,x,0)],'tights',thigh,segments=24)
            blend_weights(leg,thigh,shin,.61,.20)
            loft('Ivory ankle sock',[(.18,.081,.087,x,0),(.24,.083,.088,x,0),(.34,.09,.094,x,0),(.36,.09,.094,x,0)],'sock',shin,segments=24)
            loft('Sock cuff',[(.328,.093,.096,x,0),(.361,.093,.096,x,0)],'ivory',shin,segments=24)
        ell('Cream shoe sole',(x,-.061,.082),(.15,.245,.047),'shoe-dark' if girl else 'sole',foot)
        ell('Rounded leather shoe',(x,-.068,.145),(.145,.228,.103),'shoe' if girl else 'sneaker',foot)
        if girl:
            ell('Sock instep',(x,-.044,.223),(.094,.121,.042),'sock',foot)
            curve('Mary Jane strap',[(x-.126,-.025,.17),(x-.075,-.099,.263),(x+.075,-.099,.263),(x+.126,-.025,.17)],.019,'shoe',foot)
            ell('Shoe buckle',(x+s*.112,-.047,.201),(.025,.020,.024),'gold',foot,seg=12,rings=10)
        else:
            ell('Shoe tongue',(x,-.028,.216),(.085,.152,.039),'ivory-dark',foot)
            for zoff in [-.12,-.078,-.036]:
                curve('Laces',[(x-.068,zoff-.04,.254),(x,zoff-.047,.279),(x+.068,zoff-.04,.254)],.008,'shirt',foot,10)

def add_seated_skirt(obj):
    # Lift the hem over the knees while keeping the waistband in place.
    # The pocket and stitched trim use exactly the same deformation.
    obj.shape_key_add(name='Basis')
    seated = obj.shape_key_add(name='Seated', from_mix=False)
    for v in obj.data.vertices:
        x, y, z = v.co
        lower = max(0, min(1, (1.22-z)/.56))
        front = max(0, min(1, .5-y/.45))
        seated.data[v.index].co = (x, y-lower*(.08+.34*front),
                                   z+lower*(.22+.30*front))


def pack_character(key):
    # Join by material, preserving weights. Each material becomes one skinned
    # primitive instead of hundreds of separately submitted small meshes.
    bins={}
    for o in objects:
        bins.setdefault(o.data.materials[0].name,[]).append(o)
    for mat,parts in bins.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in parts:o.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        bpy.ops.object.join()
        o=bpy.context.object;o.name=key+'_'+mat
        # Recalculate imported/custom surface winding for closed parts.
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        add_face_shape(o)
        if mat in ('skirt', 'skirt-dark', 'pink-thread'):
            add_seated_skirt(o)
        mod=o.modifiers.new('Character skeleton','ARMATURE');mod.object=rig
        o.parent=rig
    bpy.ops.object.select_all(action='DESELECT')

for key,girl in [('syue',False),('ling',True)]:
    create_rig(key)
    build_face(girl)
    build_hair(girl)
    build_body(girl)
    pack_character(key)
    rig['character']=key

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT/'garden-characters.glb'),export_format='GLB',
    export_animations=False,export_skins=True,export_yup=True,export_extras=True,
    export_apply=False,export_materials='EXPORT')
print('Created',OUT/'garden-characters.glb')
