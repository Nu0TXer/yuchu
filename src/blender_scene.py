"""汕头市聿怀初级中学 · 天山北路校园微缩模型。

使用 Blender 4.3 在项目根目录执行
blender -b --factory-startup --python-exit-code 1 --python src/blender_scene.py
"""

from pathlib import Path
from math import sin, cos
import json
import struct

import bpy
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view


PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "yuhuai.glb"
TARGET = PROJECT / "yuhuai.blend"
views = json.loads((PROJECT / "views.json").read_text(encoding="utf-8"))
if not views or views[0]["name"] != "全景":
    raise ValueError("views.json 的第一项应为全景。")

# 读取源网格的数量与三角面总数，检查导入时是否有数据丢失。
with SOURCE.open("rb") as file:
    magic, version, length, json_size, kind = struct.unpack("<4sIII4s", file.read(20))
    if (magic, version, kind) != (b"glTF", 2, b"JSON") or length != SOURCE.stat().st_size:
        raise ValueError("GLB 文件不完整。")
    source = json.loads(file.read(json_size))
names = [m["name"] for m in source["meshes"]]
limits = json.loads((PROJECT / "tests/expected.json").read_text(encoding="utf8"))
assert len(set(names)) == len(names) == limits["meshes"]
assert len(views) == limits["views"]
expected = sum(
    source["accessors"][p.get("indices", p["attributes"]["POSITION"])]["count"] // 3
    for mesh in source["meshes"]
    for p in mesh["primitives"]
)
assert expected == limits["triangles"]
assert "Yuhuai" in source["asset"]["generator"], "请使用聿怀初级中学校园模型。"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
scene = bpy.context.scene
scene.name = "汕头市聿怀初级中学 · 天山北路"
scene.unit_settings.system = "NONE"
import hashlib

scene["GLB SHA256"] = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
scene["说明"] = "根据公开资料重建的校园微缩示意模型，布局及比例有推测成分。"
scene["取景方式"] = "在时间轴上移动到标记处切换相机。可在文本编辑器中查看《取景说明》。"


def collection(title):
    group = bpy.data.collections.new(title)
    scene.collection.children.link(group)
    return group


campus = collection("01　聿怀校园")
cameras = collection("02　校园取景")
lights = collection("03　日光")
by_name = {o.name: o for o in scene.objects if o.type == "MESH"}
assert set(by_name) == set(names)
meshes = [by_name[name] for name in names]
folders = {}


def folder(name):
    if name.startswith("District - "):
        return "07  街区与周边树带"
    if name.startswith(("Gate", "Stair", "East", "West")):
        return "01  正门、两翼与四座楼梯"
    if name.startswith(("Window",)):
        return "02  窗玻璃"
    if name.startswith(("Hall", "Metal", "Book")) or "bowls" in name:
        return "03  门厅、书本与地球仪"
    if name.startswith(("Crown", "Front", "Atrium", "Field")):
        return "04  环楼、天井与场边立面"
    if name.startswith(("Rear", "Canopy")) or "Athletics" in name or "Basketball" in name:
        return "05  场地、食堂与综合楼"
    return "06  道路、围栏、照明与绿化"


assert len(meshes) == len(names)
assert sum(len(o.data.polygons) for o in meshes) == expected
for ix, (obj, title) in enumerate(zip(meshes, names), 1):
    assert obj.name == title
    assert len(obj.data.color_attributes) and obj.active_material
    obj["源网格"] = obj.name
    obj.name = obj.data.name = f"{ix:02d}　{title}"
    for old in list(obj.users_collection):
        old.objects.unlink(obj)
    key = folder(title)
    if key not in folders:
        folders[key] = bpy.data.collections.new(key)
        campus.children.link(folders[key])
    folders[key].objects.link(obj)

for old in list(bpy.data.collections):
    if old not in (campus, cameras, lights) and not old.objects and not old.children:
        bpy.data.collections.remove(old)

# 一次把每个物件的编辑原点移动到各自包围盒中心，维持世界坐标。
bpy.ops.object.select_all(action="SELECT")
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
bpy.ops.object.select_all(action="DESELECT")
for mat in bpy.data.materials:
    if mat.users:
        mat["源材质"] = mat.name
        mat.cycles.emission_sampling = "NONE"
        # 只给主视线补少量底色，让背阴面的窗和走廊也能保留各自颜色。
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        surface = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
        sunlit = surface.inputs["Base Color"].links[0].from_socket
        ray = nodes.new("ShaderNodeLightPath")
        ray.location = (-690, -370)
        gain = nodes.new("ShaderNodeMath")
        gain.operation = "MULTIPLY"
        gain.location = (-420, -380)
        gain.inputs[1].default_value = 0.12
        links.new(sunlit, surface.inputs["Emission Color"])
        links.new(ray.outputs["Is Camera Ray"], gain.inputs[0])
        links.new(gain.outputs[0], surface.inputs["Emission Strength"])

scene.render.engine = "CYCLES"
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 2
scene.render.resolution_x = 1600
scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.render.fps = 24
scene.render.filepath = "//renders/yuhuai_"
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("海滨晴空")
scene.world.use_nodes = True
scene.world.cycles.sampling_method = "AUTOMATIC"
sky = scene.world.node_tree.nodes.get("Background")
sky.inputs[0].default_value = (0.73, 0.84, 0.98, 1)
sky.inputs[1].default_value = 0.77
# 仅改变相机看到的天幕，保留恒定环境光，便于在全景中识别底座边缘。
nodes, links = scene.world.node_tree.nodes, scene.world.node_tree.links
path = nodes.new("ShaderNodeLightPath")
path.location = (-1200, 620)
coords = nodes.new("ShaderNodeTexCoord")
coords.location = (-1400, 215)
axes = nodes.new("ShaderNodeSeparateXYZ")
axes.location = (-1140, 215)
gradient = nodes.new("ShaderNodeValToRGB")
gradient.location = (-918, 215)
gradient.color_ramp.elements[0].color = (1.65, 1.71, 1.69, 1)
gradient.color_ramp.elements[1].color = (0.42, 1.21, 2.22, 1)
blend = nodes.new("ShaderNodeMixRGB")
blend.location = (-584, 215)
blend.inputs[1].default_value = (0.69, 0.84, 0.95, 1)
links.new(coords.outputs["Window"], axes.inputs[0])
links.new(axes.outputs["Y"], gradient.inputs[0])
links.new(path.outputs["Is Camera Ray"], blend.inputs[0])
links.new(gradient.outputs[0], blend.inputs[2])
links.new(blend.outputs[0], sky.inputs[0])
sun = bpy.data.lights.new("午后日光", "SUN")
sun.energy, sun.angle = 3.05, 0.095
sun.color = (1, 0.91, 0.78)
daylight = bpy.data.objects.new(sun.name, sun)
lights.objects.link(daylight)
daylight.location = (-25, -40, 70)
daylight.rotation_euler = Vector((0.47, 0.48, -0.773)).to_track_quat("-Z", "Y").to_euler()
guide = bpy.data.texts.new("取景说明")
guide.write("汕头市聿怀初级中学  ·  天山北路\n\n")
guide.write(scene["说明"] + "\n")
guide.write(
    "时间轴上的每个标记绑定一台相机。全景采用自然透视。网页版按 M 可切换正交俯视。按小键盘 0 切换相机视图，按 F12 渲染当前构图。\n"
)
guide.write(
    f"{len(meshes)} 组网格按建筑和材质分组，可分别移动或隐藏。顶点色随模型保存，无需外部贴图。\n\n"
)


def to_blender(x, y, z):
    """glTF 的 Y 轴向上，Blender 的 Z 轴向上。"""
    return Vector((x, -z, y))


aspect = scene.render.resolution_x / scene.render.resolution_y
scene.frame_start = 1
scene.frame_end = len(views) * scene.render.fps
for i, v in enumerate(views):
    a, e = v["a"], v["e"]
    aim = to_blender(v["x"], v["y"], v["z"])
    # 直接构造相机的局部 X、Y、Z 轴，正俯视时依然保留水平朝向。
    right = to_blender(cos(a), 0, -sin(a))
    up = to_blender(-sin(a) * sin(e), cos(e), -cos(a) * sin(e))
    out = to_blender(sin(a) * cos(e), sin(e), cos(a) * cos(e))
    rotation = Matrix((right, up, out)).transposed()
    assert abs(rotation.determinant() - 1) < 1e-5
    title = f"{i + 1:02d}　{v['name']}"
    data = bpy.data.cameras.new(title)
    data.sensor_fit = "HORIZONTAL"
    data.sensor_width = 36
    span = max(v["w"], aspect * v["h"])
    if v["projection"] == "perspective":
        data.type = "PERSP"
        data.lens = data.sensor_width * v["d"] / span
    else:
        data.type = "ORTHO"
        data.ortho_scale = span
    data.clip_start, data.clip_end = (12 if i == 0 else 0.03), 512
    data.display_size = 2.5
    data.passepartout_alpha = 0.92
    cam = bpy.data.objects.new(title, data)
    cameras.objects.link(cam)
    cam.location = aim + out * v.get("d", 185)
    cam.rotation_euler = rotation.to_euler()
    cam["地点"] = v["name"]
    cam["说明"] = v["caption"]
    cam["取景中心"] = aim
    cam["地标"] = to_blender(*v["tag"])
    frame = 1 + i * scene.render.fps
    mark = scene.timeline_markers.new(v["name"], frame=frame)
    mark.camera = cam
    guide.write(f"第 {frame:3} 帧　{v['name']}　{v['caption']}\n")

bpy.context.view_layer.update()
for mark in scene.timeline_markers:
    scene.frame_set(mark.frame)
    assert scene.camera == mark.camera
    aim = Vector(mark.camera["取景中心"])
    centre = world_to_camera_view(scene, mark.camera, aim)
    assert abs(centre.x - 0.5) < 0.001 and abs(centre.y - 0.5) < 0.001 and centre.z > 0
    print(f"Frame {mark.frame} | {mark.name} | {mark.camera.data.type}")
# Analytic foreground in the world shader only for the street view. No extra mesh.
# Blend the camera-visible sky with warm paving below the horizon in shot 7.
floor = nodes.new("ShaderNodeMixRGB")
floor.inputs[2].default_value = (1.33, 1.07, 0.75, 1)
floor.location = (-810, 440)
normal = nodes.new("ShaderNodeSeparateXYZ")
normal.location = (-1200, -20)
links.new(coords.outputs["Normal"], normal.inputs[0])
below = nodes.new("ShaderNodeMath")
below.operation = "GREATER_THAN"
below.location = (-1000, -20)
below.inputs[1].default_value = 0.021
links.new(normal.outputs["Z"], below.inputs[0])
switch = nodes.new("ShaderNodeMath")
switch.operation = "MULTIPLY"
switch.location = (-910, 150)
links.new(below.outputs[0], switch.inputs[0])
links.new(switch.outputs[0], floor.inputs[0])
links.new(gradient.outputs[0], floor.inputs[1])
links.new(floor.outputs[0], blend.inputs[2])
for f, value in [(1, 0), (168, 0), (169, 1), (192, 1), (193, 0)]:
    # Only suppress camera rays hitting the artificial cut edge on street shots.
    # Keep the street, school and all shadows. No changes to vertex buffers.
    base = by_name["Stone - Street island"]
    base.visible_camera = not value
    base.keyframe_insert("visible_camera", frame=f)
    switch.inputs[1].default_value = value
    switch.inputs[1].keyframe_insert("default_value", frame=f)
scene.frame_set(1)
assert scene.camera["地点"] == "全景"
# 全景根据真实顶点留白，避免参考视角微调后模型顶端或底座被切掉。
camera_space = scene.camera.matrix_world.inverted()
assert scene.camera.data.type == "PERSP"
distance = views[0]["d"]
span = scene.camera.data.sensor_width * distance / scene.camera.data.lens
max_half_width = 0
for obj in meshes:
    transform = camera_space @ obj.matrix_world
    for vertex in obj.data.vertices:
        x, y, z = transform @ vertex.co
        assert -scene.camera.data.clip_end < z < -scene.camera.data.clip_start
        projected = max(abs(x), aspect * abs(y)) * distance / -z
        max_half_width = max(max_half_width, projected)
assert max_half_width < span * 0.48, "Please adjust the master perspective frame in views.json"

# 在默认布局中直接打开顶点色全景，避免灯光或相机线框遮挡。
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type != "VIEW_3D":
            continue
        space = area.spaces.active
        space.camera = scene.camera
        space.region_3d.view_distance = 122
        space.region_3d.view_location = Vector(scene.camera["取景中心"])
        space.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
        space.region_3d.view_perspective = "CAMERA"
        space.region_3d.view_camera_zoom = 16
        space.shading.type = "SOLID"
        space.shading.color_type = "VERTEX"
        space.shading.show_cavity = True
        space.shading.cavity_type = "WORLD"
        space.shading.cavity_ridge_factor = 0.42
        space.shading.cavity_valley_factor = 1.25
        space.overlay.show_overlays = False

bpy.ops.wm.save_as_mainfile(filepath=str(TARGET), compress=True)
print(
    f"{TARGET.name} | {len(meshes)} meshes | {expected:,} triangles | {len(cameras.objects)} cameras"
)
