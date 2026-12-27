/* 一定間隔の試写出力。描画負荷、端末のリフレッシュレートと音の時刻を分離する。 */
(function(root){
  'use strict';
  const fps=30,rate=48000;
  const video={codec:'vp8',width:1536,height:864,framerate:fps,bitrate:8500000,latencyMode:'quality'};
  const audio={codec:'opus',sampleRate:rate,numberOfChannels:2,bitrate:192000};
  const delay=()=>new Promise(resolve=>setTimeout(resolve,0));
  async function supported(){
    if(!root.VideoEncoder||!root.VideoFrame)return false;
    try{return (await VideoEncoder.isConfigSupported(video)).supported}catch{return false}
  }
  // WebM container for the two fixed encoder formats. Each cluster starts on
  // an independent video key frame. Relative cue positions let players seek.
  function integer(n,size=1) {
    while(n>=2**(size*8))size++;
    const bytes=new Uint8Array(size);
    for(let i=size-1;i>=0;i--){bytes[i]=n%256;n=Math.floor(n/256)}
    return bytes;
  }
  function size(n){
    let width=1;
    while(n>=2**(7*width)-1)width++;
    return integer(n+2**(7*width),width);
  }
  function element(id,...parts){
    const payload=new Blob(parts);
    return new Blob([integer(id),size(payload.size),payload]);
  }
  function real(n){
    const data=new ArrayBuffer(8);new DataView(data).setFloat64(0,n);return data;
  }
  const number=(id,n)=>element(id,integer(n));
  function webm(frames,sound,duration,opusHead){
    const format=element(0x1a45dfa3,number(0x4286,1),number(0x42f7,1),number(0x42f2,4),
      number(0x42f3,8),element(0x4282,'webm'),number(0x4287,4),number(0x4285,2));
    const app='Valdia';
    const info=element(0x1549a966,number(0x2ad7b1,1000000),element(0x4489,real(duration*1000)),
      element(0x4d80,app),element(0x5741,app));
    const tracks=[element(0xae,number(0xd7,1),number(0x73c5,1),number(0x83,1),
      element(0x86,'V_VP8'),number(0x23e383,Math.round(1e9/fps)),
      element(0xe0,number(0xb0,video.width),number(0xba,video.height)))];
    if(sound.length){
      const head=new Uint8Array(opusHead);
      if(head.length<19||new TextDecoder().decode(head.slice(0,8))!=='OpusHead')
        throw Error('音声の形式を確認できません。通常の録画をお使いください。');
      const skip=(head[10]+256*head[11])/rate;
      tracks.push(element(0xae,number(0xd7,2),number(0x73c5,2),number(0x83,2),element(0x86,'A_OPUS'),
        element(0x63a2,head),number(0x56aa,Math.round(skip*1e9)),number(0x56bb,80000000),
        element(0xe1,element(0xb5,real(rate)),number(0x9f,2))));
    }
    const parts=[info,element(0x1654ae6b,...tracks)],cues=[];
    let pos=parts[0].size+parts[1].size,cluster=[],start=0;
    function flush(){
      if(!cluster.length)return;
      const data=element(0x1f43b675,number(0xe7,start),...cluster);
      parts.push(data);
      cues.push(element(0xbb,number(0xb3,start),element(0xb7,number(0xf7,1),number(0xf1,pos))));
      pos+=data.size;cluster=[];
    }
    for(const x of [...frames,...sound].sort((a,b)=>a.ms-b.ms||a.track-b.track)){
      if(x.track===1&&x.key){flush();start=x.ms}
      const t=x.ms-start;
      cluster.push(element(0xa3,Uint8Array.of(128+x.track,t>>8,t&255,x.key?128:0),x.data));
    }
    flush();parts.push(element(0x1c53bb6b,...cues));
    return new Blob([format,element(0x18538067,...parts)],{type:'video/webm'});
  }
  async function encode({canvas,seconds,speed,draw,track,check,progress}){
    const count=Math.ceil(fps*seconds/speed),duration=count/fps;
    if(duration>120)throw Error('2分を超える場合は通常の録画をお使いください。');
    const frames=[],sound=[];
    let v,a,fault=null,header;
    const error=e=>{fault=e};
    const output=(list,index)=>(chunk,meta)=>{
      if(index===2&&meta?.decoderConfig?.description)header=meta.decoderConfig.description;
      const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
      const ms=Math.round((chunk.timestamp-(list[0]?.origin??chunk.timestamp))/1000);
      list.push({ms,origin:chunk.timestamp,track:index,key:chunk.type==='key',data});
    };
    function guard(){check();if(fault)throw fault}
    try{
      if(track){
        if(!root.AudioEncoder||!root.AudioData||!(await AudioEncoder.isConfigSupported(audio)).supported)
          throw Error('この端末の音声付き動画は通常の録画をご利用ください。');
        guard();const wave=await track(duration,speed);guard();
        a=new AudioEncoder({output:output(sound,2),error});a.configure(audio);
        const n=960,buffer=new Float32Array(n*2);
        for(let i=0;i<wave.length;i+=n){
          while(a.encodeQueueSize>20){guard();await delay()}
          guard();buffer.fill(0);
          for(let ch=0;ch<2;ch++)buffer.set(wave.getChannelData(ch).subarray(i,i+n),ch*n);
          const packet=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:n,numberOfChannels:2,
            timestamp:Math.round(i*1e6/rate),data:buffer});
          try{a.encode(packet)}finally{packet.close()}
        }
        await a.flush();guard();
        if(!sound.length)throw Error('音声を作成できませんでした。');
      }
      v=new VideoEncoder({output:output(frames,1),error});v.configure(video);
      const at=i=>Math.round(i*1e6/fps);
      for(let i=0;i<count;i++){
        guard();
        while(v.encodeQueueSize>5){guard();await delay()}
        guard();await draw(i*speed/fps);guard();
        const picture=new VideoFrame(canvas,{timestamp:at(i),duration:at(i+1)-at(i)});
        try{v.encode(picture,{keyFrame:i%fps===0})}finally{picture.close()}
        progress(i+1,count);
        if(i%3===0)await delay();
      }
      await v.flush();guard();
      if(frames.length!==count)throw Error('映像のコマが不足しています。通常の録画をお試しください。');
      return webm(frames,sound,duration,header);
    }finally{
      for(const encoder of [v,a])if(encoder&&encoder.state!=='closed')encoder.close();
    }
  }
  root.ValdiaFilmFrames={supported,encode};
})(globalThis);
