/* Registered head cels for the unmodified 17th squad. Each 168×114 cell
 * is the exact rectangle (108,0) from its 384×512 source. Clip at draw
 * time to exclude the collar and weapons. The master remains untouched. */
(function(root){
  'use strict';
  const M=root.ValdiaModel;
  // The origin is inside the skull above the neck, independent of hairstyle.
  // The control points follow the lower hairline, jaw and nape of each view.
  const rows={
    gareth:[.745,[
      [78,51,'M28 0H122V64L102 73 93 78 86 83 78 83 64 74 57 77 42 65Z'],
      [70,49,'M29 0H113V90L92 81 84 81 66 73 46 73 29 60Z'],
      [68,51,'M21 0H106V79L102 86 91 84 72 77 54 73 31 77 21 61Z'],
      [78,50,'M24 0H122V87L103 86 82 76 60 72 43 74 27 68Z'],
      [81,47,'M34 0H125V67L100 69Q80 65 59 70L40 63Z'],
      [68,49,'M21 0H121V60L98 69 81 68 64 74 41 82 29 86Z'],
      [55,46,'M11 0H103V59L85 65 66 68 48 74 33 81 18 78Z'],
      [64,47,'M18 0H115V65L92 68 76 71 59 78 46 79 28 76Z']
    ]],
    gina:[.758,[
      [86,69,'M31 0H145L120 66 129 103 106 106 98 101 89 103 75 99 56 106 45 99 40 71Z'],
      [84,70,'M28 0H139L125 75 118 103 108 104 94 101 78 99 71 106 47 104 40 96 35 60Z'],
      [81,70,'M24 0H143V72L122 104 101 100 85 97 78 104 51 107 40 101 35 67Z'],
      [83,70,'M26 0H141L120 105 97 102 79 106 54 107 48 90 45 72 35 70Z'],
      [91,69,'M38 0H135L129 58 126 74 116 102 94 107 66 104 50 97 40 65Z'],
      [91,68,'M32 0H139L134 68 127 75 115 103 85 101 69 105 51 102Z'],
      [87,68,'M20 0H142L130 75 119 100 93 102 79 99 60 99 45 104 27 88Z'],
      [77,69,'M19 0H137L128 67 126 97 103 105 89 108 78 106 73 99 60 102 49 102 42 108 31 91Z']
    ]],
    felix:[.76,[
      [87,63,'M31 0H135V86L109 90 94 98 86 97 69 90 56 83Z'],
      [82,63,'M31 0H135V94L109 100 93 95 77 90 61 89 48 84Z'],
      [84,62,'M28 0H140V95L112 98 91 91 74 90 60 89 49 88Z'],
      [85,64,'M32 0H138V93L102 95 85 91 62 89 51 86Z'],
      [83,63,'M32 0H130V84L101 89 70 89 55 90 45 72Z'],
      [84,63,'M29 0H135V83L107 89 90 88 68 91 51 97 38 91Z'],
      [82,63,'M28 0H144V78L119 88 101 88 78 91 63 96 49 96Z'],
      [81,63,'M27 0H139V80L109 88 87 92 74 97 55 99 36 91Z']
    ]],
    lucas:[.79,[
      [89,73,'M50 0H138V94L107 98 96 104 84 104 74 98 55 94Z'],
      [87,74,'M48 0H140V105L108 105 93 102 77 98 60 97Z'],
      [86,73,'M62 0H145V100L113 105 95 100 76 97 60 98 58 61 60 51Z'],
      [85,75,'M22 0H124V108L97 102 69 99 46 102Z'],
      [81,72,'M31 0H119V92L97 96 80 95 57 98 40 88Z'],
      [85,72,'M47 0H136V89L111 96 82 95 62 100 50 98Z'],
      [82,70,'M44 0H136V88L110 94 88 96 65 100 44 101Z'],
      [80,69,'M43 0H126V90L94 95 76 98 60 102 43 98Z']
    ]],
    mira:[.79,[
      [90,72,'M16 0H138V81L107 96 97 102 87 103 80 99 63 98 41 89Z'],
      [82,72,'M14 0H139V98L104 101 82 96 64 95 54 88 41 105 16 88Z'],
      [80,71,'M0 0H133V96L102 101 84 96 67 93 57 91 48 111 10 112Z'],
      [79,72,'M5 0H129V99L93 94 76 93 65 93 53 108 20 102Z'],
      [87,73,'M30 0H145V108L107 109 98 91 68 93 54 88Z'],
      [83,70,'M39 0H165V94L131 105 112 107 100 94 85 90 68 94 47 99Z'],
      [82,70,'M12 0H158V110L126 110 102 91 84 94 66 97 49 104 33 86Z'],
      [80,69,'M24 0H165V110L128 106 111 91 95 94 78 94 62 101 40 98Z']
    ]]
  };
  const order=Object.keys(rows);
  let atlas,pending;
  // Resolve the asset from the script in either editor, including subpaths.
  const url=new URL('../trial-art/turns.webp?v=20261229-1',document.currentScript.src);
  function load(){
    return pending??=(async()=>{
      const img=new Image();img.src=url;
      await img.decode();
      if(img.naturalWidth!==1344||img.naturalHeight!==570)throw Error('頭部の設定画のサイズが違います。');
      atlas=img;
    })().catch(e=>{pending=null;throw e});
  }
  function head(z){
    const a=z.a,idx=order.indexOf(a.id);
    if(!atlas||idx<0||a.visor||a.views||z.k.expr!=='auto')return;
    const src=M.people[a.id];
    if(a.style!==src[3]||a.hair!==src[4]||a.skin!==src[8]||
      Object.keys(a.parts).some(k=>k.startsWith('head/')||k.startsWith('knot/')))return;
    // Small body twists mustn't flip the face back and forth at 67.5°.
    const i=M.sector(z.angle+z.k.head);
    const [base,views]=rows[a.id],[x,y,mask]=views[i];
    const scale=base*M.headScale(a);
    return (c,pose,slot,pos,angle)=>{
      if(slot==='knot')return true;
      if(slot!=='head')return false;
      c.save();c.translate(pos[0],pos[1]);c.rotate(angle);
      c.scale(scale,scale);c.translate(-x,-y);
      c.clip(new Path2D(mask));
      c.drawImage(atlas,168*i,114*idx,168,114,0,0,168,114);
      c.restore();return true;
    };
  }
  root.ValdiaTurns={load,head};
})(globalThis);
