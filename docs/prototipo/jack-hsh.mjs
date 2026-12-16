// MNA minimo: admitancias complexas, LU com pivo parcial
function solve(n,Ar,Ai,br,bi){
  for(let k=0;k<n;k++){
    let p=k,m=-1;for(let i=k;i<n;i++){const a=Ar[i*n+k]**2+Ai[i*n+k]**2;if(a>m){m=a;p=i}}
    if(p!==k){for(let j=k;j<n;j++){let t=Ar[k*n+j];Ar[k*n+j]=Ar[p*n+j];Ar[p*n+j]=t;t=Ai[k*n+j];Ai[k*n+j]=Ai[p*n+j];Ai[p*n+j]=t}
      let t=br[k];br[k]=br[p];br[p]=t;t=bi[k];bi[k]=bi[p];bi[p]=t}
    const d=Ar[k*n+k]**2+Ai[k*n+k]**2,ir=Ar[k*n+k]/d,ii=-Ai[k*n+k]/d;
    for(let i=k+1;i<n;i++){const r=Ar[i*n+k],q=Ai[i*n+k];if(!r&&!q)continue;const fr=r*ir-q*ii,fi=r*ii+q*ir;
      for(let j=k;j<n;j++){const x=Ar[k*n+j],y=Ai[k*n+j];Ar[i*n+j]-=fr*x-fi*y;Ai[i*n+j]-=fr*y+fi*x}
      br[i]-=fr*br[k]-fi*bi[k];bi[i]-=fr*bi[k]+fi*br[k]}}
  for(let i=n-1;i>=0;i--){let r=br[i],q=bi[i];for(let j=i+1;j<n;j++){r-=Ar[i*n+j]*br[j]-Ai[i*n+j]*bi[j];q-=Ar[i*n+j]*bi[j]+Ai[i*n+j]*br[j]}
    const a=Ar[i*n+i],b=Ai[i*n+i],d=a*a+b*b;br[i]=(r*a+q*b)/d;bi[i]=(q*a-r*b)/d}}
// parts: [tipo,a,b,valor]; no 0 = terra
function run(N,parts,out,fs){const n=N+parts.filter(p=>p[0]=='V').length,Ar=new Float64Array(n*n),Ai=new Float64Array(n*n),br=new Float64Array(n),bi=new Float64Array(n),res=[];
  for(const f of fs){Ar.fill(0);Ai.fill(0);br.fill(0);bi.fill(0);const w=2*Math.PI*f;let v=N;
    for(const [t,a,b,x] of parts){if(t=='V'){if(a){Ar[(a-1)*n+v]=1;Ar[v*n+a-1]=1}if(b){Ar[(b-1)*n+v]=-1;Ar[v*n+b-1]=-1}br[v++]=x;continue}
      const g=t=='R'?1/x:0,s=t=='C'?w*x:t=='L'?-1/(w*x):0;
      for(const [i,j,q] of [[a,a,1],[b,b,1],[a,b,-1],[b,a,-1]])if(i&&j){Ar[(i-1)*n+j-1]+=q*g;Ai[(i-1)*n+j-1]+=q*s}}
    solve(n,Ar,Ai,br,bi);res.push(20*Math.log10(Math.hypot(br[out-1],bi[out-1])))}
  return res}
// DC: cada bobina = fonte + R. Chave de 2 polos. Ligacao do PDF da DiMarzio.
const bob={ponteA:8495,ponteB:8495,meio:6400,bracoA:6245,bracoB:6245}; // UIUC: Tone Zone 16,99k / Air Norton 12,49k, metades iguais (suposicao)
// nos: 1 quente ponte,2 elo ponte,3 quente meio,4 quente braco,5 elo braco,6 saida da chave,7 cursor(jack); 8.. internos
const RON=1e-3;
function dc(pos,{vol=1,erro}={}){
  const A={1:[1],2:[1,3],3:[3],4:[3,4],5:[4]}[pos],B={1:[2],2:[2],3:[],4:[5],5:[5]}[pos];
  const eloTerra=pos==2||pos==4; const P=500e3;
  const mk=(nome)=>{const v={ponteA:[1,2],ponteB:[2,0],meio:[3,0],bracoA:[4,5],bracoB:[5,0]};const p=[];let k=8;
    for(const c in bob){let [a,b]=v[c];if(erro=='meio invertido'&&c=='meio')[a,b]=[b,a];
      p.push(['V',k,b,nome==c?1:0]);if(!(erro=='ponte solta'&&c=='ponteA'))p.push(['R',k,a,bob[c]]);k++}
    for(const n of A)p.push(['R',n,6,RON]);if(eloTerra)for(const n of B)p.push(['R',n,0,RON]);
    p.push(['R',6,7,Math.max(RON,P*(1-vol))],['R',7,0,Math.max(RON,P*vol)]);for(let n=1;n<=12;n++)p.push(['R',n,0,1e12]);return p};
  const V=(parts,I)=>{const n=12+5,Ar=new Float64Array(n*n),Ai=new Float64Array(n*n),br=new Float64Array(n),bi=new Float64Array(n);let v=12;
    for(const [t,a,b,x] of parts){if(t=='V'){if(a){Ar[(a-1)*n+v]=1;Ar[v*n+a-1]=1}if(b){Ar[(b-1)*n+v]=-1;Ar[v*n+b-1]=-1}br[v++]=x;continue}
      for(const [i,j,q] of [[a,a,1],[b,b,1],[a,b,-1],[b,a,-1]])if(i&&j)Ar[(i-1)*n+j-1]+=q/x}
    br[6]+=I;solve(n,Ar,Ai,br,bi);return br[6]};
  const R=V(mk(),1e-6)/1e-6;const at=Object.keys(bob).map(c=>[c,V(mk(c),0)]).filter(([,x])=>Math.abs(x)>1e-3).map(([c,x])=>c+(x<0?'(-)':'(+)'));
  return `${(R/1000).toFixed(2)} k  ${at.join(' ')||'nenhuma'}`}
for(let p=1;p<=5;p++)console.log('pos',p,dc(p));
console.log('vol 0, pos 1:',dc(1,{vol:0}));console.log('ponte solta, pos 1:',dc(1,{erro:'ponte solta'}));console.log('meio invertido, pos 2:',dc(2,{erro:'meio invertido'}));
