"""Build and reopen a separate walk.blend from the main scene and the live web mesh."""
import hashlib
import json
from pathlib import Path
import subprocess

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[1]
out = root / "inspection/outskirts"
source = root / "yuhuai.blend"
target = out / "walk.blend"
assert Path(bpy.data.filepath).resolve() == source
out.mkdir(parents=True, exist_ok=True)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def xyz(v):
    return Vector((v[0], -v[2], v[1]))


original = digest(source)
payload = subprocess.check_output(["node", "tests/edge_export.cjs"], cwd=root)
split = payload.index(b"\n") + 1
info = json.loads(payload[:split])
count = info["triangles"]
assert len(payload) == split + 52 * count
parts = np.frombuffer(payload, "<f4", 9 * count, split).reshape(-1, 3)
normals = np.frombuffer(payload, "<f4", 3 * count, split + 36 * count).reshape(-1, 3)
colors = np.frombuffer(payload, "u1", 3 * count, split + 48 * count).reshape(-1, 3)
lights = np.frombuffer(payload, "u1", count, split + 51 * count)
assert np.allclose(np.linalg.norm(normals, axis=1), 1, atol=1e-4)
scene = bpy.context.scene
assert scene["GLB SHA256"] == info["glb"] == digest(root / "yuhuai.glb")
assert info["source"] == digest(root / "src/outskirts.js")
scene["街景 SHA256"] = info["source"]
scene["街景说明"] = "网页步行模式的远景示意。可分别隐藏各组，时间轴末尾有五个步行机位。"
campus = {o["源网格"]: len(o.data.polygons) for o in scene.objects if o.type == "MESH"}
plate = next(o for o in scene.objects if o.get("源网格") == "Stone - Street island")
plate.hide_viewport = plate.hide_render = True
scene.render.resolution_x, scene.render.resolution_y = 1600, 1000


def collection(title, parent):
    c = bpy.data.collections.new(title)
    parent.children.link(c)
    return c


town = collection("04　步行街景", scene.collection)
cameras = collection("05　步行取景", scene.collection)
mat = bpy.data.materials.new("街景 · 顶点色")
mat.use_nodes = True
shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
paint = mat.node_tree.nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Color"
paint.location = (-360, 120)
mat.node_tree.links.new(paint.outputs["Color"], shader.inputs["Base Color"])
mat.node_tree.links.new(paint.outputs["Color"], shader.inputs["Emission Color"])
shader.inputs["Emission Strength"].default_value = .12
shader.inputs["Roughness"].default_value = .8
guide = bpy.data.texts.new("街景检查")
guide.write(scene["街景说明"] + "\n每组保留面角颜色、法向及面属性“窗灯”，原微缩底板已隐藏。\n")

for i, group in enumerate(info["groups"], 1):
    name, first, n = group["name"], group["first"], group["count"]
    title = f"{i:02d}　{name}"
    layer = collection(title, town)
    # Keep shared vertices editable. Different colours on opposite sides of
    # a seam are face-corner colours, not averaged at the common vertex.
    pos = parts[3 * first:3 * (first + n)]
    points, index = np.unique(pos[:, [0, 2, 1]], axis=0, return_inverse=True)
    points[:, 1] *= -1
    center = (points.min(axis=0) + points.max(axis=0)) / 2
    faces = index.reshape(-1, 3)
    normal = normals[first:first + n][:, [0, 2, 1]]
    normal[:, 1] *= -1
    mesh = bpy.data.meshes.new(title)
    mesh.from_pydata((points - center).tolist(), [], faces.tolist())
    assert not mesh.validate(verbose=False), name
    mesh.update()
    mesh.normals_split_custom_set(np.repeat(normal, 3, axis=0))
    attr = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
    rgba = np.ones((n, 4), dtype=np.float32)
    rgba[:, :3] = colors[first:first + n] / 255
    attr.data.foreach_set("color_srgb", np.repeat(rgba, 3, axis=0).ravel())
    lamp = mesh.attributes.new(name="窗灯", type="INT", domain="FACE")
    lamp.data.foreach_set("value", lights[first:first + n].astype(np.int32))
    obj = bpy.data.objects.new(title, mesh)
    obj.location = center
    obj["街景组"] = name
    obj["起始面"] = first
    mesh.materials.append(mat)
    layer.objects.link(obj)
    guide.write(f"{title}　{n:,} 面\n")

start = scene.frame_end + 1
fps = scene.render.fps
for i, c in enumerate(info["cameras"]):
    title = "步行 · " + c["name"]
    lens = bpy.data.cameras.new(title)
    lens.sensor_fit, lens.sensor_width, lens.lens = "HORIZONTAL", 36, c["lens"]
    lens.clip_start, lens.clip_end = .05, 512
    lens.display_size = .5
    cam = bpy.data.objects.new(title, lens)
    cameras.objects.link(cam)
    cam.location = xyz(c["eye"])
    right, down, back = map(xyz, c["basis"])
    cam.rotation_euler = Matrix((right, -down, back)).transposed().to_euler()
    frame = start + i * fps
    scene.timeline_markers.new(title, frame=frame).camera = cam
    c["frame"] = frame
    guide.write(f"第 {frame} 帧　{title}\n")

scene.frame_end = start + len(info["cameras"]) * fps - 1
scene.frame_set(start)
bpy.context.view_layer.update()
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.camera = scene.camera
            space.region_3d.view_perspective = "CAMERA"
            space.shading.color_type = "VERTEX"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True, relative_remap=False)
bpy.ops.wm.open_mainfile(filepath=str(target), load_ui=False, use_scripts=False)
scene = bpy.context.scene
assert Path(bpy.data.filepath).resolve() == target and not bpy.data.libraries
assert scene["街景 SHA256"] == info["source"] == digest(root / "src/outskirts.js")
assert scene["GLB SHA256"] == info["glb"] == digest(root / "yuhuai.glb")
assert original == digest(source)
meshes = [o for o in scene.objects if o.type == "MESH"]
assert {o["源网格"]: len(o.data.polygons) for o in meshes if "源网格" in o} == campus
plate = next(o for o in meshes if o.get("源网格") == "Stone - Street island")
assert plate.hide_viewport and plate.hide_render
edges = {o["起始面"]: o for o in meshes if "街景组" in o}
assert len(edges) == len(info["groups"]) == len(meshes) - len(campus)
assert sum(len(o.data.polygons) for o in edges.values()) == count
error, normal_dot = 0, 1
for group in info["groups"]:
    first, n = group["first"], group["count"]
    obj = edges[first]
    mesh = obj.data
    assert obj["街景组"] == group["name"] and len(mesh.polygons) == n
    assert mesh.has_custom_normals and len(mesh.loops) == n * 3
    assert len(obj.users_collection) == 1 and obj.visible_get()
    corners = [obj.matrix_world @ Vector(v) for v in obj.bound_box]
    coords = np.array([(x, z, -y) for x, y, z in corners])
    ref = parts[3 * first:3 * (first + n)]
    for fn in (np.min, np.max):
        error = max(error, float(np.max(np.abs(fn(coords, axis=0) - fn(ref, axis=0)))))
    directions = np.empty((3 * n, 3), dtype=np.float32)
    mesh.corner_normals.foreach_get("vector", directions.ravel())
    expected = normals[first:first + n][:, [0, 2, 1]]
    expected[:, 1] *= -1
    dots = np.einsum("ijk,ik->ij", directions.reshape(n, 3, 3), expected)
    normal_dot = min(normal_dot, float(dots.min()))
    assert np.all(dots > .999), group["name"]
    rgba = np.empty((3 * n, 4), dtype=np.float32)
    mesh.color_attributes["Color"].data.foreach_get("color_srgb", rgba.ravel())
    assert np.array_equal(np.rint(rgba[:, :3] * 255), np.repeat(colors[first:first + n], 3, axis=0))
    lamps = np.empty(n, dtype=np.int32)
    mesh.attributes["窗灯"].data.foreach_get("value", lamps)
    assert np.array_equal(lamps, lights[first:first + n])
assert error < 1e-4
for c in info["cameras"]:
    scene.frame_set(c["frame"])
    cam = scene.camera
    assert cam.name == "步行 · " + c["name"] and abs(cam.data.lens - c["lens"]) < 1e-4
    eye = xyz(c["eye"])
    assert (cam.location - eye).length < 1e-4
    p = world_to_camera_view(scene, cam, eye - 10 * xyz(c["basis"][2]))
    assert abs(p.x - .5) < 1e-5 and abs(p.y - .5) < 1e-5 and p.z > 0

info.update(passed=True, blend=digest(target), original=original, version=bpy.app.version_string,
            campus_triangles=sum(campus.values()), hidden_triangles=len(plate.data.polygons),
            max_bounds_error=error, min_normal_dot=normal_dot,
            bounds=[parts.min(axis=0).tolist(), parts.max(axis=0).tolist()])
(out / "blender.json").write_text(json.dumps(info, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
print("PASS Blender walk", len(edges), "groups", count, "triangles", error)
