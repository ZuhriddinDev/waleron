
// Generate a seamless domain-warped ripple field once, off the render thread.
const N = 256;
async function gpuField() {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw Error('CPU fallback');
  const device = await adapter.requestDevice();
  try {
    const size = N*N*4;
    const dst = device.createBuffer({size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC});
    const read = device.createBuffer({size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST});
    const module = device.createShaderModule({code:`
      @group(0) @binding(0) var<storage,read_write> field: array<f32>;
      @compute @workgroup_size(8,8)
      fn main(@builtin(global_invocation_id) id: vec3u) {
        let x = f32(id.x)*0.0245436926;
        let y = f32(id.y)*0.0245436926;
        var a = 0.5;
        for (var i=1.; i<=12.; i+=1.) {
          a += 0.15*sin(x*i+sin(y*3.+i))*cos(y*i*3.+sin(x*2.))/sqrt(i);
        }
        field[id.x+id.y*256u] = clamp(a,0.,1.);
      }`});
    const pipe = await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipe);
    pass.setBindGroup(0,device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:dst}}]}));
    pass.dispatchWorkgroups(32,32);
    pass.end();
    encoder.copyBufferToBuffer(dst,0,read,0,size);
    device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    return new Float32Array(read.getMappedRange().slice(0));
  } finally { device.destroy(); }
}

function cpuField() {
  return Float32Array.from({length:N*N},(_,p)=>{
    const x = (p%N)*Math.PI/128, y = (p>>8)*Math.PI/128;
    let a = 0.5;
    for (let i=1;i<=12;i++)
      a += 0.15*Math.sin(x*i+Math.sin(y*3+i))*Math.cos(y*i*3+Math.sin(x*2))/Math.sqrt(i);
    return Math.min(1,Math.max(0,a));
  });
}

// Grayscale BC1 endpoints and four palette indices per byte.
function compress(field) {
  const bytes = new Uint8Array(N*N/2);
  const view = new DataView(bytes.buffer);
  const gray = n => (n<<11) | (Math.round(n*63/31)<<5) | n;
  let offset = 0;
  for (let y=0;y<N;y+=4) for(let x=0;x<N;x+=4) {
    let lo=1,hi=0,bits=0;
    const base=y*N+x;
    for(let j=0;j<16;j++) {
      const v=field[base+(j>>2)*N+(j&3)];
      lo=Math.min(lo,v); hi=Math.max(hi,v);
    }
    const low=Math.min(30,Math.floor(lo*31)), high=Math.max(low+1,Math.ceil(hi*31));
    for(let j=0;j<16;j++) {
      const v=field[base+(j>>2)*N+(j&3)];
      bits |= [1,3,2,0][Math.round((v*31-low)*3/(high-low))] << (2*j);
    }
    view.setUint16(offset,gray(high),true);
    view.setUint16(offset+2,gray(low),true);
    view.setUint32(offset+4,bits,true);
    offset+=8;
  }
  return bytes;
}

self.onmessage = async ({data}) => {
  let field, backend='CPU';
  try { field=await gpuField(); backend='WebGPU'; } catch { field=cpuField(); }
  const bytes=data.bc1 ? compress(field) : Uint8Array.from(field,v=>v*255);
  self.postMessage({bytes,backend,bc1:data.bc1},[bytes.buffer]);
};
