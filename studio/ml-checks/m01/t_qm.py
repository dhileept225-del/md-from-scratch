import time, numpy as np, json
from ase.io import read
A=read('water32.xyz')
out={}
# xTB GFN2 (tblite), periodic 32 waters
from tblite.ase import TBLite
a=A.copy(); a.calc=TBLite(method='GFN2-xTB', verbosity=0)
t=time.time(); e=a.get_potential_energy(); f=a.get_forces(); out['xtb32']=time.time()-t
a.positions+=0.001; t=time.time(); a.get_forces(); out['xtb32_2']=time.time()-t
print('xtb', out)
# DFT PBE/def2-SVP gradients on clusters of n waters (first n molecules, gas phase, unwrapped)
from pyscf import gto, dft
X=A.get_positions(); S=A.get_chemical_symbols()
for n in (1,2,4,8):
    atoms=[(S[i],X[i]) for i in range(3*n)]
    # unwrap: put each molecule's atoms near its O, cluster as is (molecules near each other in box sense not required for timing)
    mol=gto.M(atom=[[s,tuple(x)] for s,x in atoms],basis='def2-svp',verbose=0)
    mf=dft.RKS(mol); mf.xc='pbe'; mf.conv_tol=1e-8
    t=time.time(); mf.kernel(); g=mf.nuc_grad_method().kernel(); dt=time.time()-t
    out[f'dft{n}']=dt; out[f'nbf{n}']=mol.nao; out[f'cyc{n}']=mf.cycles if hasattr(mf,'cycles') else None
    print(n, mol.nao, dt, flush=True)
json.dump(out,open('qm.json','w'))
