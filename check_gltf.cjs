const fs = require('fs');
const buf = fs.readFileSync('public/airplane/airplane.glb');
const start = buf.indexOf('JSON');
if(start>-1){
  const len = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20+len));
  console.log("Primitives:");
  json.meshes[0].primitives.forEach((p, i) => console.log(i, p));
}
