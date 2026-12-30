/** Claude Stage 1 prototype adapter for the existing SOLO Babylon.js game scene. */
import * as L from './poison-river-layout.mjs';
import { buildTerrain, buildRiver } from './poison-river-stage1.mjs';
import { buildCrossings } from './poison-river-crossings.mjs';
import { buildTactics } from './poison-river-tactics-view.mjs';
import { applyNaturalGround } from './poison-river-ground.mjs?v=chatgpt-fps-r2';
import { buildBuildings } from './poison-river-buildings-view.mjs';
import * as T from './poison-river-tactics.mjs';
export const POISON_RIVER_STAGE1_ID='poison-river-stage1';
const zoneCenter=(name)=>{const z=L.ZONES[name];return L.planToWorld((z.u0+z.u1)/2,(z.v0+z.v1)/2);};
export function getStage1Spawn(team){if(team!=='T'&&team!=='CT')throw new TypeError('Stage 1 spawn team must be T or CT');const p=zoneCenter(team);return Object.freeze({x:p.x,z:p.z,y:L.walkHeight(p.x,p.z),yaw:team==='CT'?Math.PI:0});}
export function getStage1Objective(name){if(name!=='A'&&name!=='B')throw new TypeError('Stage 1 objective must be A or B');const p=zoneCenter(name);return Object.freeze({x:p.x,z:p.z,radius:9});}
export const sampleStage1WalkHeight=(x,z)=>L.walkHeight(x,z);
export const isStage1Walkable=(x,z)=>L.isWalkableAt(x,z);
export const isStage1ChannelAt=(x,z)=>x<L.RIVER.endX&&Math.abs(z-L.riverCentreZ(x))<L.riverHalfWidth(x);
export const isStage1WaterAt=(x,z,footY=0)=>L.isToxicWater(x,z,footY);
export const isStage1TunnelAt=(x,z)=>L.inTunnelCut(x,z,-.1);
export function getStage1JumpRoute(){const c=L.CROSSINGS.cubes,x=L.planToWorld(c.u,1000).x,platforms=[...L.CUBES].sort((a,b)=>a.z-b.z).map(p=>({...p,halfWidth:p.size/2,halfDepth:p.size/2})),start={x,z:c.z0-.5},end={x,z:c.z1+.5},nodes=[start,...platforms,end];return{start,end,platforms,links:nodes.slice(1).map((p,i)=>[nodes[i],p])};}
export function findStage1JumpPadAt(x,z,margin=.35){if(!Number.isFinite(x+z))return -1;return L.CUBES.findIndex(p=>Math.abs(x-p.x)<=Math.max(.05,p.size/2-margin)&&Math.abs(z-p.z)<=Math.max(.05,p.size/2-margin));}
export function getStage1WaterProbe(){const x=0,z=L.riverCentreZ(0);return{x,z,y:L.walkHeight(x,z)};}
export function getStage1BridgeRoute(){const c=L.CROSSINGS.bridge,x=L.planToWorld(c.u,1000).x;return{from:{x,z:c.z0-2},to:{x,z:c.z1+2}};}
export function getStage1TunnelRoute(){const c=L.CROSSINGS.tunnel,x=L.planToWorld(c.u,1000).x;return{from:{x,z:c.z0-2},to:{x,z:c.z1+2}};}
export function findStage1Route(from,to,allow=['bridge','tunnel','cubes']){const route=T.findRoute(from,to,allow);return route?.points?.map(p=>[p.x,p.z])||null;}
function nowMs(){return typeof performance!=='undefined'?performance.now():0;}

/** Installs optional Babylon CPU/GPU counters; samples are diagnostic, not a device benchmark. */
export function installPoisonRiverPerformanceMonitor(B,scene,engine=scene?.getEngine?.()){
 if(!scene||!engine||scene.metadata?.poisonRiverPerformance?.monitorInstalled)return null;
 const state={monitorInstalled:true,samples:[],gpuTimerRequested:false};
 scene.metadata=scene.metadata||{};
 let engineStats=null,sceneStats=null;
 try{
  if(B.EngineInstrumentation){
   engineStats=new B.EngineInstrumentation(engine);
   engineStats.captureGPUFrameTime=true;
   state.gpuTimerRequested=true;
  }
  if(B.SceneInstrumentation){
   sceneStats=new B.SceneInstrumentation(scene);
   sceneStats.captureFrameTime=true;
   sceneStats.captureRenderTime=true;
   sceneStats.captureActiveMeshesEvaluationTime=true;
  }
 }catch(error){state.instrumentationError=String(error);state.gpuTimerRequested=false;}
 let frameStart=0;
 const before=scene.onBeforeRenderObservable?.add(()=>{frameStart=nowMs();});
 const after=scene.onAfterRenderObservable?.add(()=>{
  const meshes=scene.getActiveMeshes?.();
  const sample={
   cpuFrameMs:frameStart?Math.max(0,nowMs()-frameStart):null,
   gpuFrameMs:engineStats?.gpuFrameTimeCounter?.current!=null?engineStats.gpuFrameTimeCounter.current/1e6:null,
   drawCalls:sceneStats?.drawCallsCounter?.current??null,
   frameTimeMs:sceneStats?.frameTimeCounter?.current??null,
   activeMeshes:meshes?.length??null,
   totalMeshes:scene.meshes?.length??null,
   fps:engine.getFps?.()??null,
   renderWidth:engine.getRenderWidth?.()??null,
   renderHeight:engine.getRenderHeight?.()??null,
   hardwareScalingLevel:engine.getHardwareScalingLevel?.()??null,
   renderMs:sceneStats?.renderTimeCounter?.current??null,
   activeMeshEvaluationMs:sceneStats?.activeMeshesEvaluationTimeCounter?.current??null
  };
  state.samples.push(sample);if(state.samples.length>120)state.samples.shift();
  state.latest=sample;
 });
 state.dispose=()=>{scene.onBeforeRenderObservable?.remove(before);scene.onAfterRenderObservable?.remove(after);engineStats?.dispose?.();sceneStats?.dispose?.();state.monitorInstalled=false;};
 scene.metadata.poisonRiverPerformance=state;
 if(typeof window!=='undefined')window.__SOLO_POISON_RIVER_PERF__=state;
 return state;
}

export function buildPoisonRiverStage1Map(B,scene,mobile=false){
 if(!B?.MeshBuilder||!scene)throw new TypeError('Babylon.js scene is required for Poison River Stage 1');
 const buildStarted=nowMs(),phase={};
 const root=new B.TransformNode('poison-river-stage1-world-root',scene),firstMesh=scene.meshes.length;
 let t=nowMs(),terrain=buildTerrain(B,scene,{step:mobile?1.15:.75,margin:12}),water=buildRiver(B,scene);phase.terrainAndRiverMs=nowMs()-t;
 t=nowMs();buildCrossings(B,scene);phase.crossingsMs=nowMs()-t;
 t=nowMs();buildTactics(B,scene,{overlay:false});phase.tacticsMs=nowMs()-t;
 t=nowMs();buildBuildings(B,scene,{A:L.ELEVATIONS.A,B:L.ELEVATIONS.B});phase.buildingsMs=nowMs()-t;
 t=nowMs();const ground=applyNaturalGround(B,scene,terrain,mobile);phase.naturalGroundMs=nowMs()-t;
 const created=scene.meshes.slice(firstMesh),solid=/PR (?:bridge (?:rail post|upper handrail|lower handrail|longitudinal bearer|cross bearer|timber pile)|tunnel (?:side wall|portal pier)|chemical cube (?:body|corner rib|front band|rear band|left band|right band|lid)|cover |building collider )/i;
 const projectileSolid=/PR (?:bridge (?:deck plank|end threshold|rail post|upper handrail|lower handrail|longitudinal bearer|cross bearer|timber pile)|tunnel (?:walk floor|side wall|portal pier|inner concrete vault|earth-covered crown|arched portal|portal footing)|chemical cube (?:body|corner rib|front band|rear band|left band|right band|lid|filler ring|filler cap)|cover |building collider )/i;
 for(const mesh of created){mesh.parent=root;mesh.checkCollisions=solid.test(mesh.name);mesh.isPickable=mesh.checkCollisions||projectileSolid.test(mesh.name);if(mesh.isPickable)mesh.metadata={...(mesh.metadata||{}),soloProjectileBlocker:true};if(mesh!==terrain&&mesh!==water)mesh.receiveShadows=!mobile;}
 const enabledMeshes=created.filter(mesh=>mesh.isEnabled?.()!==false&&mesh.isVisible!==false);
 const generation={...phase,ground,initialGenerationMs:nowMs()-buildStarted,createdMeshes:created.length,enabledMeshes:enabledMeshes.length};
 root.metadata={mapId:POISON_RIVER_STAGE1_ID,source:'claude/poison-river-build',coordinateSystem:'Babylon XYZ; author plan mapped by poison-river-layout.mjs',meshCount:created.length,generation};
 scene.metadata=scene.metadata||{};scene.metadata.poisonRiverStage1WorldRoot=root;
 scene.metadata.poisonRiverStage1={mapId:POISON_RIVER_STAGE1_ID,meshCount:created.length,terrain:terrain.name,water:water.name,spawnAnchors:{T:getStage1Spawn('T'),CT:getStage1Spawn('CT')},objectives:{A:getStage1Objective('A'),B:getStage1Objective('B')},routes:Object.keys(T.ROUTES)};
 installPoisonRiverPerformanceMonitor(B,scene);
 return {...scene.metadata.poisonRiverStage1,generation,ready:true};
}
