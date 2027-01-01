"""Build a local ground grid and optional classified features. Elevations in metres."""
import argparse
import json
from pathlib import Path
import numpy as np
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, maximum_filter
from scipy.spatial import cKDTree

p = argparse.ArgumentParser()
p.add_argument('sources', nargs='+')
p.add_argument('--centre', type=float, nargs=2, required=True, metavar=('LAT','LON'))
p.add_argument('--credit', required=True)
p.add_argument('--out', type=Path, required=True)
p.add_argument('--z-unit', choices=['m','ft','us-ft'], default='m')
p.add_argument('--crs', help='Horizontal CRS for files without one')
args = p.parse_args()
zscale = {"m":1,"ft":0.3048,"us-ft":1200/3937}[args.z_unit]
lat, lon = args.centre
r = np.deg2rad(lat)
east = 111412.84*np.cos(r)-93.5*np.cos(3*r)
north = 111132.92-559.82*np.cos(2*r)
# 3 km square, south to north, including both boundaries.
N, R, STEP = 601, 1500, 5
y, x = np.mgrid[-R:R+1:STEP,-R:R+1:STEP]
ground = np.full(x.shape, np.nan)
roofs, crowns = [], []
if args.sources[0].lower().endswith(('.laz','.las')):
    import laspy
    parts = []
    for path in args.sources:
        with laspy.open(path) as f:
            crs = f.header.parse_crs() or args.crs
            if not crs:
                p.error('LAS needs a horizontal CRS')
            transform = Transformer.from_crs(crs,4326,always_xy=True)
            for chunk in f.chunk_iterator(500000):
                cls = np.asarray(chunk.classification)
                good = np.isin(cls,[2,5,6]) & (np.asarray(chunk.withheld)==0)
                if not good.any(): continue
                u,v = transform.transform(np.asarray(chunk.x)[good],np.asarray(chunk.y)[good])
                a,b = (u-lon)*east,(v-lat)*north
                rows = np.column_stack([a,b,np.asarray(chunk.z)[good]*zscale,cls[good]])
                parts.append(rows[(abs(a)<=R)&(abs(b)<=R)&np.isfinite(rows[:,2])])
    if not parts: p.error('No classified points')
    data = np.concatenate(parts)
    del parts
    g = data[data[:,3]==2,:3]
    if len(g)<4: p.error('Need classified ground returns within the selected area')
    tree = cKDTree(g[:,:2])
    def sample(xy):
        d,i = tree.query(xy,k=4)
        return np.where(d[:,3]<=8,np.median(g[i,2],axis=1),np.nan)
    ground = sample(np.column_stack([x.ravel(),y.ravel()])).reshape(x.shape)
    for code, dest in [(6,roofs),(5,crowns)]:
        pts = data[data[:,3]==code,:3]
        if not len(pts): continue
        # Bin high returns into 3 m cells and reject isolated points.
        grid = np.full((1001,1001),-np.inf)
        ij = np.rint((pts[:,:2]+R)/3).astype(int)
        np.maximum.at(grid,(ij[:,1],ij[:,0]),pts[:,2])
        counts = np.zeros_like(grid)
        np.add.at(counts,(ij[:,1],ij[:,0]),1)
        j,i = np.where(counts>=3)
        xy = np.column_stack([i*3-R,j*3-R])
        h = grid[j,i]-sample(xy)
        ok = (h>=3)&(h<=(55 if code==5 else 350))
        if code==5:
            peaks = np.full_like(grid,-np.inf)
            peaks[j[ok],i[ok]] = h[ok]
            ok &= h==maximum_filter(peaks,size=3)[j,i]
        dest.extend(np.column_stack([xy[ok],np.round(h[ok],1)]).tolist())
else:
    import rasterio
    from rasterio.warp import reproject, Resampling
    from rasterio.transform import from_origin
    for path in args.sources:
        with rasterio.open(path) as src:
            if not (src.crs or args.crs): p.error('Missing CRS')
            tile = np.empty_like(ground)
            reproject(rasterio.band(src,1),tile,src_crs=src.crs or args.crs,
                      dst_crs='EPSG:4326',dst_nodata=np.nan,resampling=Resampling.bilinear,
                      dst_transform=from_origin(lon-(R+2.5)/east,lat+(R+2.5)/north,5/east,5/north))
            tile = tile[::-1]
            ground[np.isfinite(tile)] = tile[np.isfinite(tile)]*zscale
valid = np.isfinite(ground)&(ground>-500)&(ground<9000)
if not valid.any(): p.error('No ground coverage')
# Feather the last 30 m into the regular map, including internal voids.
alpha = np.minimum(6,distance_transform_edt(np.pad(valid,1))[1:-1,1:-1])
out = args.out
out.mkdir(parents=True,exist_ok=True)
packed = np.zeros(x.shape,dtype=[('cm','<i4'),('alpha','u1')])
packed['cm'][valid] = np.rint(ground[valid]*100)
packed['alpha'] = np.rint(alpha*255/6)
packed.tofile(out/'ground.bin')
(out/'centre.json').write_text(json.dumps(args.centre))
(out/'index.json').write_text(json.dumps(dict(version=1,centre=args.centre,credit=args.credit,roofs=roofs,crowns=crowns),separators=(',',':')))
print('Ground cells',valid.sum(),'centre',ground[300,300],'roof samples',len(roofs),'canopy peaks',len(crowns))
