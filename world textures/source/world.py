import bpy,sys,math
a=sys.argv[sys.argv.index('--')+1:];D,out=a[0],a[1];bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
T=dict(brick=.2,cobble=.18,wood=.14,planks=.112,metal=.14,plate=.18,grass=.05,sand=.14,pebble=.2,slate=.12,marble=.112,concrete=.14,stons=.25)
R=dict(stons=1,cobble=.95,plate=.9,pebble=.85,brick=.8,planks=.7,grass=.6,slate=.55,sand=.5,wood=.4,marble=.25,concrete=.45,metal=.2)
M={}
def mat(n,c):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.75;b.inputs['Metallic'].default_value=0
    i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'{D}/{n}.webp');x=t.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;t.links.new(i.outputs[0],x.inputs[6]);x.inputs[7].default_value=(*[(v/255)**2.2 for v in c],1);t.links.new(x.outputs[2],b.inputs['Base Color'])
    j=t.nodes.new('ShaderNodeTexImage');j.image=bpy.data.images.load(f'{D}/{n}-bump.webp');j.image.colorspace_settings.name='Non-Color';k=t.nodes.new('ShaderNodeNormalMap');k.inputs[0].default_value=R[n];t.links.new(j.outputs[0],k.inputs[1]);t.links.new(k.outputs[0],b.inputs['Normal']);return m
def box(n,c,lo,hi):
    bpy.ops.mesh.primitive_cube_add(size=1,location=[(p+q)/2 for p,q in zip(lo,hi)]);o=bpy.context.object;o.scale=[q-p for p,q in zip(lo,hi)];bpy.ops.object.transform_apply(location=True,scale=True);u=o.data.uv_layers.active.data;k=T[n]
    for f in o.data.polygons:
        N=f.normal;ax=max(range(3),key=lambda i:abs(N[i]))
        for l in f.loop_indices:
            v=o.data.vertices[o.data.loops[l].vertex_index].co;u[l].uv=((v.x if ax!=0 else v.y)*k,(v.z if ax!=2 else v.y)*k)
    o.data.materials.append(mat(n,c))
box('grass',(92,190,70),(-60,-30,-1),(60,60,0));box('pebble',(214,205,190),(-4,-30,0),(4,8,.15));box('sand',(246,216,140),(12,-20,0),(34,-4,.3))
box('brick',(214,70,52),(-22,8,0),(-5,9,11));box('planks',(200,140,84),(5,8,0),(22,9,11));box('concrete',(214,214,218),(-5,8.3,8),(5,9,11));box('slate',(96,104,128),(-23,6.5,11),(23,10.5,12.2))
box('cobble',(160,164,176),(-34,2,0),(-23,10,5));box('wood',(170,112,62),(-20,-4,0),(-14,2,6));box('marble',(246,246,250),(-12.5,0,0),(-9.5,3,8));box('marble',(246,246,250),(9.5,0,0),(12.5,3,8))
box('stons',(40,76,240),(14,-3,0),(24,2,2.4));box('metal',(190,200,214),(24,1,0),(33,9,8));box('plate',(240,176,44),(-12,-11,0),(-5.5,-5,2.4))
l=bpy.data.lights.new('s','SUN');l.energy=3.4;l.angle=.02;o=bpy.data.objects.new('s',l);o.rotation_euler=[math.radians(v) for v in(52,0,-38)];sc.collection.objects.link(o)
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.42,.66,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.75
from mathutils import Vector
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co;co.location=(3,-31,12);co.rotation_euler=(Vector((0,2,3.2))-co.location).to_track_quat('-Z','Y').to_euler();c.lens=27
r=sc.render;r.engine='BLENDER_EEVEE_NEXT';r.resolution_x,r.resolution_y=1600,900;sc.eevee.taa_render_samples=32;sc.view_settings.view_transform='Standard';r.filepath=out;bpy.ops.render.render(write_still=True)
