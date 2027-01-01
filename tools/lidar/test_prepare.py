"""Run with python tools/lidar/test_prepare.py after installing requirements."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

import laspy
import numpy as np
from pyproj import CRS

with tempfile.TemporaryDirectory() as folder:
    out = Path(folder)
    header = laspy.LasHeader(point_format=3, version="1.2")
    header.add_crs(CRS.from_epsg(32631))
    header.offsets = [500000,0,0]
    cloud = laspy.LasData(header)
    pts = [(x,y,20,2) for x in range(-40,41) for y in range(-40,41)]
    for x,y,h,c in [(0,0,12,5),(3,0,6,5),(12,12,8,6),(15,12,9,6),(12,15,8,6),(15,15,8,6)]:
        pts.extend((x+dx,y,20+h,c) for dx in [-0.2,0,0.2])
    x,y,z,cls = np.array(pts).T
    cloud.x,cloud.y,cloud.z = 500000+x,y,z
    cloud.classification = cls.astype('uint8')
    cloud.write(out/'test.laz')
    subprocess.run([sys.executable,str(Path(__file__).with_name('prepare.py')),str(out/'test.laz'),
                    '--centre','0','3','--credit','Synthetic test','--out',str(out)],check=True)
    index = json.loads((out/'index.json').read_text())
    assert index['crowns']==[[0,0,12]],index['crowns']
    assert len(index['roofs'])==4
    grid = np.fromfile(out/'ground.bin',dtype=[('cm','<i4'),('alpha','u1')]).reshape(601,601)
    assert grid[300,300].tolist()==(2000,255)
    assert grid[0,0]['alpha']==0
