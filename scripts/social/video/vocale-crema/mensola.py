# IL BAGNO DEL FORMATO «VOCALE» DI SKINMATCH (Nanni, 18/12/2026). Un piano di travertino, le piastrelle color latte, la
# luce calda da una finestra a sinistra. Al centro un telefono sul suo supporto: lo schermo resta un rettangolo dritto e
# skinmatch.it registrato ci va sopra in HyperFrames. Solo strumenti di Skinmatch (Blender da solo, niente di Agoranomos).
# /Applications/Blender.app/Contents/MacOS/Blender -b -P mensola.py -- <uscita.png> <schermo.json> [campioni]
import bpy, sys, json, math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
argv = sys.argv[sys.argv.index('--') + 1:]
OUT, JS = argv[0], argv[1]
CAMP = int(argv[2]) if len(argv) > 2 else 48
RX, RY = (int(argv[3]), int(argv[4])) if len(argv) > 4 else (2160, 3840)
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
def mat(nome, col, rough=0.5, metal=0.0, em=None, forza=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if em:
        b.inputs['Emission Color'].default_value = lin(em); b.inputs['Emission Strength'].default_value = forza
    return m
def box(nome, loc, dim, m, bev=0.0, seg=5):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = nome
    o.scale = dim; bpy.ops.object.transform_apply(scale=True)
    if bev:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bev; md.segments = seg
        bpy.ops.object.shade_smooth()
    o.data.materials.append(m); return o
w = bpy.data.worlds.new('mondo'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = lin('#F3E7DD'); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.25
# le piastrelle: mattonelle 7,5 x 15 cm, fuga chiara, smalto lucido
pm = bpy.data.materials.new('piastrelle'); pm.use_nodes = True; nt = pm.node_tree
b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.18
br = nt.nodes.new('ShaderNodeTexBrick'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
mp.inputs['Scale'].default_value = (1, 1, 1)
br.inputs['Color1'].default_value = lin('#F4ECE4'); br.inputs['Color2'].default_value = lin('#EFE3D8'); br.inputs['Mortar'].default_value = lin('#BFAE9F')
br.inputs['Scale'].default_value = 6.6; br.inputs['Mortar Size'].default_value = 0.02; br.inputs['Brick Width'].default_value = 0.5; br.inputs['Row Height'].default_value = 0.25
br.offset = 0.5
nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], br.inputs['Vector'])
nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.25; nt.links.new(br.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.16, 0.45), rotation=(math.pi / 2, 0, 0)); M = bpy.context.object; M.scale = (1.4, 1.0, 1); bpy.ops.object.transform_apply(scale=True); M.data.materials.append(pm)
# il piano di travertino
tm = bpy.data.materials.new('travertino'); tm.use_nodes = True; nt = tm.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.42
nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 18; nz.inputs['Detail'].default_value = 8
cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = lin('#D9C3AE'); cr.color_ramp.elements[1].color = lin('#EDDCCB')
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 6, 1)
nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
box('piano', (0, -0.05, -0.02), (1.4, 0.45, 0.04), tm, 0.003)
# il telefono sul supporto: schermo 390:844, faccia verso -Y
SW, SH = 0.0700, 0.1515
PZ = 0.098; PY = 0.0
corpo = mat('telefono', '#2E1C15', 0.3, 0.4)
box('telefono', (0, PY + 0.0045, PZ), (SW + 0.0075, 0.008, SH + 0.0075), corpo, 0.0035, 8)
sch = mat('schermo', '#000000', 0.15, 0, '#1A1210', 0.4)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, PY + 0.0004, PZ), rotation=(math.pi / 2, 0, 0)); S = bpy.context.object; S.scale = (SW, SH, 1); bpy.ops.object.transform_apply(scale=True); S.data.materials.append(sch)
legno = mat('supporto', '#B98A62', 0.55)
box('supporto-base', (0, PY + 0.02, 0.006), (0.09, 0.06, 0.012), legno, 0.003)
box('supporto-labbro', (0, PY - 0.006, 0.016), (0.09, 0.01, 0.008), legno, 0.002)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, PY + 0.03, 0.07), rotation=(math.radians(-12), 0, 0)); sp = bpy.context.object; sp.scale = (0.05, 0.008, 0.12); sp.data.materials.append(legno)
# un vasetto di ceramica e un asciugamano piegato, lontani e morbidi
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.03, depth=0.06, location=(-0.14, 0.06, 0.03)); v = bpy.context.object; v.data.materials.append(mat('ceramica', '#F7F1EA', 0.25)); bpy.ops.object.shade_smooth()
md = v.modifiers.new('b', 'BEVEL'); md.width = 0.004; md.segments = 4
for i, (z, col) in enumerate([(0.012, '#E7CFC0'), (0.034, '#EBD7CB')]):
    box(f'asciugamano{i}', (0.15, 0.05, z), (0.16, 0.11, 0.022), mat(f'telo{i}', col, 0.95), 0.009, 6)
# la luce: finestra calda a sinistra, riempimento tenue a destra
def area(nome, loc, rot, size, col, en, sy=None):
    d = bpy.data.lights.new(nome, 'AREA'); d.energy = en; d.color = lin(col)[:3]; d.size = size
    if sy: d.shape = 'RECTANGLE'; d.size_y = sy
    o = bpy.data.objects.new(nome, d); o.location = loc; o.rotation_euler = rot; sc.collection.objects.link(o); return o
area('finestra', (-0.7, -0.35, 0.55), (math.radians(60), 0, math.radians(-55)), 0.5, '#FFD9B0', 14, 0.8)
area('riempi', (0.6, -0.5, 0.3), (math.radians(75), 0, math.radians(50)), 0.6, '#FFF3EA', 2.5)
area('alto', (0, -0.1, 0.8), (0, 0, 0), 0.6, '#FFF5EE', 1.5)
cam = bpy.data.cameras.new('cam'); cam.lens = 50; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36
cam.dof.use_dof = True; cam.dof.focus_distance = 0.37; cam.dof.aperture_fstop = 11.0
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
