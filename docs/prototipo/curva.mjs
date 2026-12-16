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
const fs=(k)=>Array.from({length:k},(_,i)=>20*1000**(i/(k-1)));
const F=fs(4000);
const ckt=(R,L,C,pot,cab,tone=1,tc=22e-9)=>[['V',1,0,1],['R',1,2,R],['L',2,3,L],['C',3,0,C],['R',3,0,pot],['R',3,4,Math.max(1,pot*tone)],['C',4,0,tc],['C',3,0,cab],['R',3,0,1e6]];
const peak=h=>{let m=h.indexOf(Math.max(...h));return `${F[m].toFixed(0)} Hz  +${(h[m]-h[0]).toFixed(1)} dB`};
for(const [n,a] of Object.entries({'Strat 250k':[5800,2.2,100e-12,250e3,500e-12],'Strat 500k':[5800,2.2,100e-12,500e3,500e-12],'PAF 250k':[8000,4.5,150e-12,250e3,500e-12],'PAF 500k':[8000,4.5,150e-12,500e3,500e-12],'PAF 500k cabo 3m':[8000,4.5,150e-12,500e3,300e-12],'Strat 250k tone 0':[5800,2.2,100e-12,250e3,500e-12,0]}))console.log(n.padEnd(20),peak(run(4,ckt(...a),3,F)));
// conferencia por formula fechada (Strat 250k)
const A=[5800,2.2,600e-12,250e3];const h=run(4,ckt(5800,2.2,100e-12,250e3,500e-12),3,F);let e=0;
F.forEach((f,i)=>{const w=2*Math.PI*f,xc=-1/(w*22e-9),d=250e3**2+xc*xc;const gr=1/250e3+1e-6+250e3/d,gi=w*600e-12-xc/d;const r=1+5800*gr-w*2.2*gi,q=5800*gi+w*2.2*gr;e=Math.max(e,Math.abs(h[i]+20*Math.log10(Math.hypot(r,q))))});
console.log('erro max vs formula',e.toExponential(1),'dB');
// custo: circuito grande, 30 nos, 6 bobinas
const big=[];for(let c=0;c<6;c++)big.push(['V',c*4+1,0,1],['R',c*4+1,c*4+2,4000],['L',c*4+2,c*4+3,2],['C',c*4+3,0,1e-10],['R',c*4+3,c*4+4,1e5],['R',c*4+4,25,1e4]);
for(let i=25;i<30;i++)big.push(['R',i,i+1,1e4],['C',i+1,0,1e-10]);big.push(['R',30,0,1e6]);
const g=fs(256);for(let i=0;i<30;i++)run(30,big,30,g);const t=performance.now();for(let i=0;i<50;i++)run(30,big,30,g);console.log('30 nos + 6 fontes, 256 freq:',((performance.now()-t)/50).toFixed(2),'ms');
