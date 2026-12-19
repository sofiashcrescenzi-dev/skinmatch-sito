# IL SET DEL FORMATO «VOCALE» DI SKINMATCH (Nanni, 18-19/12/2026). Un piano, una parete, la luce di una finestra o di
# una lampada; al centro un telefono sul suo supporto con lo schermo dritto, così skinmatch.it registrato ci va sopra in
# HyperFrames. Ogni video ha il suo set (tema.json): niente immagine riusata fra un video e l'altro.
# Solo strumenti di Skinmatch (Blender da solo, niente di Agoranomos).
# /Applications/Blender.app/Contents/MacOS/Blender -b -P set.py -- <uscita.png> <schermo.json> <tema.json> [campioni]
import bpy, sys, json, math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
argv = sys.argv[sys.argv.index('--') + 1:]
OUT, JS, T = argv[0], argv[1], json.load(open(argv[2]))
CAMP = int(argv[3]) if len(argv) > 3 else 48
RX, RY = (int(argv[4]), int(argv[5])) if len(argv) > 5 else (2160, 3840)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE_NEXT'
sc.eevee.taa_render_samples = CAMP
sc.render.resolution_x, sc.render.resolution_y = RX, RY
sc.view_settings.view_transform = 'Standard'
try:
    sc.eevee.use_raytracing = False  # il raytracing su Iris fa macchie rosse
except Exception:
    pass


def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1,)


def mat(nome, col, rough=0.5, metal=0.0, em=None, forza=0.0, trasm=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if trasm:
        b.inputs['Transmission Weight'].default_value = trasm
    if em:
        b.inputs['Emission Color'].default_value = lin(em); b.inputs['Emission Strength'].default_value = forza
    return m


def box(nome, loc, dim, m, bev=0.0, seg=5, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.name = nome
    o.scale = dim; bpy.ops.object.transform_apply(scale=True)
    if bev:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bev; md.segments = seg
        bpy.ops.object.shade_smooth()
    o.data.materials.append(m); return o


def cil(nome, loc, r, h, m, bev=0.003):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=h, location=loc); o = bpy.context.object; o.name = nome
    o.data.materials.append(m); bpy.ops.object.shade_smooth()
    if bev:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bev; md.segments = 4
    return o


w = bpy.data.worlds.new('mondo'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = lin(T['mondo']); w.node_tree.nodes['Background'].inputs['Strength'].default_value = T.get('mondo_forza', 0.25)

# LA PARETE: piastrelle (mattonelle), intonaco o doghe di legno
P = T['parete']
pm = bpy.data.materials.new('parete'); pm.use_nodes = True; nt = pm.node_tree
b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = P.get('rough', 0.2)
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
if P['tipo'] in ('piastrelle', 'doghe'):
    br = nt.nodes.new('ShaderNodeTexBrick')
    br.inputs['Color1'].default_value = lin(P['c1']); br.inputs['Color2'].default_value = lin(P['c2']); br.inputs['Mortar'].default_value = lin(P['fuga'])
    br.inputs['Scale'].default_value = P.get('scala', 6.6); br.inputs['Mortar Size'].default_value = P.get('fuga_mm', 0.02)
    br.inputs['Brick Width'].default_value = P.get('largo', 0.5); br.inputs['Row Height'].default_value = P.get('alto', 0.25)
    br.offset = P.get('sfalsa', 0.5)
    if P['tipo'] == 'doghe':
        mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
    nt.links.new(mp.outputs['Vector'], br.inputs['Vector']); nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = P.get('rilievo', 0.25); nt.links.new(br.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
else:  # intonaco: rumore morbido fra due toni
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = P.get('scala', 9); nz.inputs['Detail'].default_value = 6
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = lin(P['c1']); cr.color_ramp.elements[1].color = lin(P['c2'])
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = P.get('rilievo', 0.08); nt.links.new(nz.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.16, 0.45), rotation=(math.pi / 2, 0, 0)); M = bpy.context.object; M.scale = (1.4, 1.0, 1); bpy.ops.object.transform_apply(scale=True); M.data.materials.append(pm)

# IL PIANO: pietra o legno (rumore allungato fra due toni)
Q = T['piano']
tm = bpy.data.materials.new('piano'); tm.use_nodes = True; nt = tm.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = Q.get('rough', 0.42)
nz = nt.nodes.new('ShaderNodeTexNoise' if Q['tipo'] == 'pietra' else 'ShaderNodeTexWave');
if Q['tipo'] == 'pietra':
    nz.inputs['Scale'].default_value = 18; nz.inputs['Detail'].default_value = 8
else:
    nz.inputs['Scale'].default_value = 6; nz.inputs['Distortion'].default_value = 6; nz.inputs['Detail'].default_value = 3
cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = lin(Q['c1']); cr.color_ramp.elements[1].color = lin(Q['c2'])
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 6, 1) if Q['tipo'] == 'pietra' else (0.6, 6, 1)
nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
box('piano', (0, -0.05, -0.02), (1.4, 0.45, 0.04), tm, 0.003)

# IL TELEFONO sul supporto: schermo 390:844, faccia verso -Y
SW, SH = 0.0700, 0.1515
PZ = 0.098; PY = 0.0
corpo = mat('telefono', T.get('telefono', '#2E1C15'), 0.3, 0.4)
box('telefono', (0, PY + 0.0045, PZ), (SW + 0.0075, 0.008, SH + 0.0075), corpo, 0.0035, 8)
sch = mat('schermo', '#000000', 0.15, 0, '#1A1210', 0.4)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, PY + 0.0004, PZ), rotation=(math.pi / 2, 0, 0)); S = bpy.context.object; S.scale = (SW, SH, 1); bpy.ops.object.transform_apply(scale=True); S.data.materials.append(sch)
sup = mat('supporto', T.get('supporto', '#B98A62'), 0.55, T.get('supporto_metal', 0.0))
box('supporto-base', (0, PY + 0.02, 0.006), (0.09, 0.06, 0.012), sup, 0.003)
box('supporto-labbro', (0, PY - 0.006, 0.016), (0.09, 0.01, 0.008), sup, 0.002)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, PY + 0.03, 0.07), rotation=(math.radians(-12), 0, 0)); sp = bpy.context.object; sp.scale = (0.05, 0.008, 0.12); sp.data.materials.append(sup)

# GLI OGGETTI di contorno: forme semplici, lontane e morbide (niente oggetti disegnati da confrontare col vero)
for i, o in enumerate(T.get('oggetti', [])):
    m = mat(f'o{i}', o['col'], o.get('rough', 0.4), o.get('metal', 0.0), o.get('em'), o.get('forza', 0.0), o.get('trasm', 0.0))
    if o['forma'] == 'cil':
        cil(f'o{i}', tuple(o['loc']), o['r'], o['h'], m)
    elif o['forma'] == 'sfera':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=o['r'], location=tuple(o['loc'])); s = bpy.context.object; s.data.materials.append(m); bpy.ops.object.shade_smooth()
        if o.get('schiaccia'):
            s.scale = (1, 1, o['schiaccia'])
    else:
        box(f'o{i}', tuple(o['loc']), tuple(o['dim']), m, o.get('bev', 0.006), 6, tuple(math.radians(a) for a in o.get('rot', (0, 0, 0))))


def area(nome, loc, rot, size, col, en, sy=None):
    d = bpy.data.lights.new(nome, 'AREA'); d.energy = en; d.color = lin(col)[:3]; d.size = size
    if sy: d.shape = 'RECTANGLE'; d.size_y = sy
    o = bpy.data.objects.new(nome, d); o.location = loc; o.rotation_euler = rot; sc.collection.objects.link(o); return o


def punto(nome, loc, col, en, r=0.02):
    d = bpy.data.lights.new(nome, 'POINT'); d.energy = en; d.color = lin(col)[:3]; d.shadow_soft_size = r
    o = bpy.data.objects.new(nome, d); o.location = loc; sc.collection.objects.link(o); return o


for L in T['luci']:
    if L['tipo'] == 'area':
        area(L['nome'], tuple(L['loc']), tuple(math.radians(a) for a in L['rot']), L['size'], L['col'], L['en'], L.get('sy'))
    else:
        punto(L['nome'], tuple(L['loc']), L['col'], L['en'], L.get('r', 0.02))
cam = bpy.data.cameras.new('cam'); cam.lens = 50; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36
cam.dof.use_dof = True; cam.dof.focus_distance = 0.37; cam.dof.aperture_fstop = T.get('fstop', 11.0)
C = bpy.data.objects.new('cam', cam); sc.collection.objects.link(C); sc.camera = C
C.location = (0, -0.37, 0.108); C.rotation_euler = (math.radians(90), 0, 0)
bpy.context.view_layer.update()
pts = []
for vv in [(-SW / 2, SH / 2), (SW / 2, SH / 2), (SW / 2, -SH / 2), (-SW / 2, -SH / 2)]:
    p = world_to_camera_view(sc, C, Vector((vv[0], PY - 0.0001, PZ + vv[1])))
    pts.append([round(p.x * RX, 1), round((1 - p.y) * RY, 1)])
json.dump({'larghezza': RX, 'altezza': RY, 'schermo': pts}, open(JS, 'w'), indent=1)
sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
print('fatto', pts)
