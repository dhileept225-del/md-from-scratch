import time
from ase.io import read
from pyscf import gto, dft
A=read('water32.xyz'); X=A.get_positions(); S=A.get_chemical_symbols()
for n in (16,):
    mol=gto.M(atom=[[S[i],tuple(X[i])] for i in range(3*n)],basis='def2-svp',verbose=0)
    mf=dft.RKS(mol); mf.xc='pbe'; mf.conv_tol=1e-8
    t=time.time(); mf.kernel(); t1=time.time(); g=mf.nuc_grad_method().kernel(); t2=time.time()
    print(n, mol.nao, t1-t, t2-t1, t2-t, mf.converged, flush=True)
