import numpy as np
rng=np.random.default_rng(7); L=9.865; n=32
O=[]; 
while len(O)<n:
    p=rng.uniform(0,L,3)
    if all(np.linalg.norm((p-q)-L*np.round((p-q)/L))>2.6 for q in O): O.append(p)
def rot():
    q=rng.normal(size=4); q/=np.linalg.norm(q); a,b,c,d=q
    return np.array([[a*a+b*b-c*c-d*d,2*(b*c-a*d),2*(b*d+a*c)],[2*(b*c+a*d),a*a-b*b+c*c-d*d,2*(c*d-a*b)],[2*(b*d-a*c),2*(c*d+a*b),a*a-b*b-c*c+d*d]])
th=np.radians(104.52/2); r=0.9572
H1=np.array([r*np.sin(th),0,r*np.cos(th)]); H2=np.array([-r*np.sin(th),0,r*np.cos(th)])
X=[];S=[]
for o in O:
    R=rot(); X+= [o, o+R@H1, o+R@H2]; S+=['O','H','H']
X=np.array(X)
with open('water32.xyz','w') as f:
    f.write(f'{len(S)}\nLattice="{L} 0 0 0 {L} 0 0 0 {L}" Properties=species:S:1:pos:R:3 pbc="T T T"\n')
    for s,x in zip(S,X): f.write(f'{s} {x[0]:.6f} {x[1]:.6f} {x[2]:.6f}\n')
# LAMMPS data (flexible TIP3P-like)
with open('water32.data','w') as f:
    f.write(f'water32\n\n96 atoms\n64 bonds\n32 angles\n2 atom types\n1 bond types\n1 angle types\n\n0 {L} xlo xhi\n0 {L} ylo yhi\n0 {L} zlo zhi\n\nMasses\n\n1 15.9994\n2 1.008\n\nAtoms\n\n')
    for i,(s,x) in enumerate(zip(S,X)):
        f.write(f'{i+1} {i//3+1} {1 if s=="O" else 2} {-0.834 if s=="O" else 0.417} {x[0]:.6f} {x[1]:.6f} {x[2]:.6f}\n')
    f.write('\nBonds\n\n'); k=1
    for m in range(n): f.write(f'{k} 1 {3*m+1} {3*m+2}\n{k+1} 1 {3*m+1} {3*m+3}\n'); k+=2
    f.write('\nAngles\n\n')
    for m in range(n): f.write(f'{m+1} 1 {3*m+2} {3*m+1} {3*m+3}\n')
print('ok')
