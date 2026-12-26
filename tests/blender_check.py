"""Open the saved blend, check hashes, camera alignment and world-space bounds, optionally run Cycles."""

import bpy
import hashlib, json, math, struct, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
from pathlib import Path

root = Path(__file__).resolve().parents[1]
scene = bpy.context.scene


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


assert Path(bpy.data.filepath).resolve() == (root / "yuhuai.blend").resolve()
glb = root / "yuhuai.glb"
source = glb.read_bytes()
assert scene["GLB SHA256"] == digest(glb)
data = json.loads(source[20 : 20 + struct.unpack_from("<I", source, 12)[0]])
views = json.loads((root / "views.json").read_text(encoding="utf8"))
expected = json.loads((root / "tests/expected.json").read_text(encoding="utf8"))
objs = {o["源网格"]: o for o in scene.objects if o.type == "MESH"}
assert len(objs) == expected["meshes"] == len(data["meshes"])
tris = 0
max_error = 0
for mesh in data["meshes"]:
    obj = objs[mesh["name"]]
    primitive = mesh["primitives"][0]
    acc = data["accessors"][primitive["attributes"]["POSITION"]]
    assert len(obj.data.polygons) * 3 == acc["count"]
    assert (
        obj.active_material["源材质"]
        == data["materials"][primitive["material"]]["name"]
    )
    assert len(obj.data.color_attributes) > 0
    tris += len(obj.data.polygons)
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    points = list(zip(*[(v.x, v.z, -v.y) for v in corners]))
    for key, fun in [("min", min), ("max", max)]:
        for axis in range(3):
            max_error = max(max_error, abs(fun(points[axis]) - acc[key][axis]))
assert max_error < 0.0001
assert tris == expected["triangles"]
assert len(bpy.data.cameras) == len(views) == expected["views"]
assert not bpy.data.libraries
camera_data = []
for i, v in enumerate(views):
    frame = 24 * i + 1
    scene.frame_set(frame)
    cam = scene.camera
    assert cam["地点"] == v["name"]
    assert cam.data.type == ("ORTHO" if v["projection"] == "orthographic" else "PERSP")
    if i == 0:
        aspect = scene.render.resolution_x / scene.render.resolution_y
        expected_lens = 36 * v["d"] / max(v["w"], v["h"] * aspect)
        assert cam.data.type == "PERSP" and abs(cam.data.lens - expected_lens) < 1e-4
        assert cam.data.clip_start == 12 and cam.data.clip_end == 512
    aim = Vector((v["x"], -v["z"], v["y"]))
    centre = world_to_camera_view(scene, cam, aim)
    assert abs(centre.x - 0.5) < 0.001 and abs(centre.y - 0.5) < 0.001 and centre.z > 0
    assert abs(centre.z - v.get("d", 185)) < 0.001
    dist = world_to_camera_view(
        scene, cam, aim + Vector((math.cos(v["a"]), math.sin(v["a"]), 0))
    )
    assert dist.x > 0.5
    camera_data.append(
        dict(
            frame=frame,
            name=v["name"],
            type=cam.data.type,
            eye=list(cam.location),
            lens_mm_or_ortho_scale=cam.data.lens
            if cam.data.type == "PERSP"
            else cam.data.ortho_scale,
        )
    )
report = dict(
    version=bpy.app.version_string,
    glb=digest(glb),
    blend=digest(root / "yuhuai.blend"),
    meshes=len(objs),
    triangles=tris,
    materials=[m.name for m in bpy.data.materials if m.users],
    max_bounds_error=max_error,
    cameras=camera_data,
    linked_libraries=len(bpy.data.libraries),
)
(root / "inspection").mkdir(exist_ok=True)
(root / "inspection/blender.json").write_text(
    json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8"
)
print("PASS Blender reopen", len(objs), tris, max_error)
if "--" in sys.argv:
    args = sys.argv[sys.argv.index("--") + 1 :]
    width, samples = int(args[0]), int(args[1])
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "OPTIX"
        prefs.refresh_devices()
        for device in prefs.devices:
            device.use = device.type == "OPTIX"
        if any(d.use for d in prefs.devices):
            scene.cycles.device = "GPU"
    except Exception as exc:
        print("CPU fallback:", exc)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = width
    folder = root / "renders" if width >= 1600 else root.parent / "work"
    folder.mkdir(exist_ok=True)
    for arg in args[2:]:
        ix = int(arg)
        scene.frame_set(1 + 24 * ix)
        cam = scene.camera
        scene.render.resolution_y = int(width * (0.75 if ix == 7 else 0.625))
        if cam.data.type == "PERSP":
            v = views[ix]
            cam.data.lens = (
                36 * v["d"] / max(v["w"], v["h"] * width / scene.render.resolution_y)
            )
        scene.render.filepath = str(folder / ("cycles-%02d.png" % ix))
        print("Render", ix, scene.cycles.device, samples)
        bpy.ops.render.render(write_still=True)
