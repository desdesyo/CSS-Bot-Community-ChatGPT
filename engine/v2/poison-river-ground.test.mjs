import test from 'node:test';
import assert from 'node:assert/strict';
import { surfaceWeights } from './poison-river-ground.mjs';
import * as L from './poison-river-layout.mjs';

test('every point of the map gets a bounded surface mix; trails are dirt',()=>{
  for(let x=-75;x<=75;x+=5)for(let z=-150;z<=150;z+=5){
    const w=surfaceWeights(x,z,L.terrainHeight(x,z));
    assert.equal(w.length,4);w.forEach(v=>assert.ok(v>=0&&v<=1,String(v)));
  }
  const p=L.planToWorld(...L.TRAILS['t-to-a'][3]);
  assert.ok(surfaceWeights(p.x,p.z,L.terrainHeight(p.x,p.z))[0]>.9);
});


test('ground detail batching reports its cell count and uses wider mobile culling cells',async()=>{
  const {scatterGroundDetail}=await import('./poison-river-ground.mjs');
  const makeScene=()=>({meshes:[]});
  class Mesh{
    constructor(name,scene){this.name=name;scene.meshes.push(this);}
    thinInstanceSetBuffer(_name,buffer){this.instanceCount=buffer.length/16;}
    thinInstanceRefreshBoundingInfo(){}
  }
  class VertexData{applyToMesh(mesh){mesh.vertexData=this;}}
  class StandardMaterial{}
  class Color3{static Black(){return new Color3();}}
  const B={Mesh,VertexData,StandardMaterial,Color3};
  const mobile=scatterGroundDetail(B,makeScene(),true);
  const desktop=scatterGroundDetail(B,makeScene(),false);
  assert.equal(mobile.cellSize,45);
  assert.equal(desktop.cellSize,30);
  assert.equal(mobile.detailMeshes,mobile.grassCells+mobile.pebbleCells);
  assert.equal(desktop.detailMeshes,desktop.grassCells+desktop.pebbleCells);
  assert.ok(mobile.detailMeshes<=desktop.detailMeshes,'mobile batching should not create more detail meshes');
});
