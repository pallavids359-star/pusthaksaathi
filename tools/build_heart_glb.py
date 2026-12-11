"""Build heart.glb from BodyParts3D (CC BY 4.0) element OBJ files."""
import sys,collections,json,trimesh,numpy as np  # pyrefly: ignore
d,out=sys.argv[1],sys.argv[2]
rows=[l.rstrip('\n').split('\t') for l in open(f'{d}/element_parts.txt',encoding='utf-8')][1:]
by_c=collections.defaultdict(set); name={}
for c,n,e in rows: by_c[c].add(e); name[c]=n
E=lambda *cs: set().union(*[by_c[c] for c in cs])
def load(e):
  m=trimesh.load(f'{d}/objs/partof_BP3D_4.0_obj_99/{e}.obj',force='mesh',process=True)
  return m

# ---- groups, in priority order (an element goes to the first group that claims it)
def spec(e): return name[min([c for c in by_c if e in by_c[c]], key=lambda c:len(by_c[c]))]
def only(els, names): return {e for e in els if spec(e) in names}
TRUNKS={'pulmonary trunk','right pulmonary artery','left pulmonary artery','intrapulmonary part of right pulmonary artery',
 'intrapulmonary part of left pulmonary artery','right upper lobar artery','left upper lobar artery','right lower lobar artery','left lower lobar artery',
 'right superior pulmonary vein','right inferior pulmonary vein','left superior pulmonary vein','left inferior pulmonary vein',
 'intrapulmonary part of right superior pulmonary vein','intrapulmonary part of right inferior pulmonary vein',
 'intrapulmonary part of left superior pulmonary vein','intrapulmonary part of left inferior pulmonary vein',
 'brachiocephalic artery','left common carotid artery','left subclavian artery','right common carotid artery','right subclavian artery',
 'ascending aorta','arch of aorta','descending thoracic aorta','superior vena cava','inferior vena cava'}
groups=[
 ('valves',   E('FMA7234','FMA7235','FMA7236','FMA7246')),
 ('coronary', E('FMA50039','FMA50040')),
 ('veins',    E('FMA50308','FMA4717','FMA4716')),
 ('ra',       E('FMA7096')), ('la', E('FMA7097')), ('rv', E('FMA7098')), ('lv', E('FMA7101')),
 ('aorta',    only(E('FMA3736','FMA3768','FMA87217','FMA3932','FMA4058','FMA4694'),TRUNKS)),
 ('pa',       only(E('FMA8612','FMA50872','FMA50873'),TRUNKS)),
 ('vc',       E('FMA4720','FMA10951')),
 ('pv',       only(E('FMA49911','FMA49913','FMA49914','FMA49916'),TRUNKS)),
]
heart=by_c['FMA7088']
hv=np.vstack([load(e).vertices for e in heart])
lo,hi=hv.min(0),hv.max(0); center=(lo+hi)/2
print('heart bounds',lo.round(),hi.round())
# keep vessels only inside a box around the heart -> clean cut ends
pad=np.array([22,25,0]); box_lo=lo-pad; box_hi=hi+pad
box_lo[2]=lo[2]-18; box_hi[2]=hi[2]+48   # a bit of IVC below, aortic arch + branch stubs above

def clip(m):
  for axis in range(3):
    n=np.zeros(3); n[axis]=1
    m=m.slice_plane(box_lo, n, cap=False)
    if m is None or len(m.faces)==0: return None
    m=m.slice_plane(box_hi, -n, cap=False)
    if m is None or len(m.faces)==0: return None
  return m

CREAM=np.array([228,204,168]); RED=np.array([172,58,52]); DEEP=np.array([118,26,30])
COL={'aorta':[178,40,44],'pa':[214,196,170],'vc':[156,164,160],'pv':[222,200,168],
     'coronary':[232,36,36],'veins':[40,72,200],'valves':[236,222,180],
     'ra':None,'la':None,'rv':None,'lv':None}
used=set(); meshes={}
for g,els in groups:
  parts=[]
  for e in sorted(els-used):
    m=load(e)
    if g in ('aorta','pa','vc','pv'):
      if np.linalg.norm(m.bounds.mean(0)-center) > 160: continue
      m=clip(m)
      if m is None: continue
    parts.append(m)
  used|=els
  if not parts: print('empty',g); continue
  m=trimesh.util.concatenate(parts); m.merge_vertices()
  meshes[g]=m; print(g,len(parts),'elements',len(m.faces),'faces')

# transform: BodyParts3D (x=patient left, y=back(+)/front(-), z=up, mm) -> three.js (x right, y up, z toward viewer)
S=3.4/(hi[2]-lo[2])
def to3(v):
  v=v-center
  return np.c_[v[:,0], v[:,2], -v[:,1]]*S

scene=trimesh.Scene()
zlo,zhi=lo[2],hi[2]
meta={}
for g,m in meshes.items():
  if len(m.faces)>60000:
    m=m.simplify_quadric_decimation(face_count=60000)
  z=m.vertices[:,2]
  if COL[g] is None:  # myocardium: cream atria and base, deep red ventricles, darker at apex
    t=np.clip((zhi-z)/(zhi-zlo),0,1)          # 0 at base (top), 1 at apex
    if g in ('ra','la'):
      k=np.clip((t-0.35)/0.4,0,1)*0.35
    else:
      k=np.clip((t-0.02)/0.3,0,1)*(0.92 if g=='lv' else 0.85)
    k=k[:,None]
    c=CREAM*(1-k)+RED*k
    apex=(np.clip((t-0.6)/0.4,0,1)*(0.7 if g in('lv','rv') else 0))[:,None]
    c=c*(1-apex)+DEEP*apex
  else:
    c=np.tile(np.array(COL[g],float),(len(z),1))
  noise=(np.random.default_rng(1).random(len(z))[:,None]-0.5)*10
  c=np.clip(c+noise,0,255)
  c=255*np.power(c/255.0,2.2)   # glTF vertex colours are linear, not sRGB
  mm=trimesh.Trimesh(to3(m.vertices), m.faces, process=False)
  _=mm.vertex_normals  # cache smooth normals so they are exported
  mm.visual=trimesh.visual.ColorVisuals(mm, vertex_colors=np.c_[c,np.full(len(c),255)].astype(np.uint8))
  scene.add_geometry(mm, node_name=g, geom_name=g)
  meta[g]={'faces':int(len(mm.faces)),'center':mm.bounds.mean(0).round(3).tolist(),'min':mm.bounds[0].round(3).tolist(),'max':mm.bounds[1].round(3).tolist()}
scene.export(out)
json.dump(meta,open(out.replace('.glb','.json'),'w'),indent=1)
import os; print('GLB size MB', round(os.path.getsize(out)/1e6,2))
