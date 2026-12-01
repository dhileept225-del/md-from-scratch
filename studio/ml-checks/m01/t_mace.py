import time, warnings; warnings.filterwarnings('ignore')
import torch; torch.set_num_threads(2)
from ase.io import read
from mace.calculators import mace_mp
A=read('water32.xyz')
for size in ('small','medium'):
    calc=mace_mp(model=size, device='cpu', default_dtype='float64')
    a=A.copy(); a.calc=calc; a.get_forces()
    ts=[]
    for k in range(5):
        a.positions+=0.001; t=time.time(); a.get_forces(); ts.append(time.time()-t)
    print(size, min(ts), sum(p.numel() for p in calc.models[0].parameters()), flush=True)
