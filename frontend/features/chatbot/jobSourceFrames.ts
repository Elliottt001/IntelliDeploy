import type {components} from '@intellideploy/api-client';
import type {miboRenderEvidence} from '../../design/miboRenderEvidence';
import type {JobVisualKind} from './jobVisualState';
export type MiboFrameId=keyof typeof miboRenderEvidence.frames;
export function jobSourceFrame(kind:JobVisualKind,hasDetails:boolean):MiboFrameId{
 const frames:Record<JobVisualKind,MiboFrameId>={
  greeting:'845:3479',submitting:'846:3544',queued:'849:3608',thinking:'849:3608',
  clarifying:'849:3705',retrieving:'849:3794',implementing:'849:3883',
  building:hasDetails?'852:4242':'849:3972',validating:'852:4061',
  deploying:'852:4150',verifying_live:'852:4150',succeeded:'852:4391',
  waiting_user:'849:3608',paused_quota:'849:3608',failed:'849:3608',cancelled:'849:3608',working:'849:3608',
 };
 return frames[kind];
}
export const formalJobStates=[
 [48,'QUEUED','clarifying','849:3608'],[49,'RUNNING','clarifying','849:3705'],[50,'RUNNING','retrieving','849:3794'],
 [51,'RUNNING','implementing','849:3883'],[52,'RUNNING','building','849:3972'],[53,'RUNNING','validating','852:4061'],
 [54,'RUNNING','deploying','852:4150'],[55,'RUNNING','building','852:4242'],[58,'SUCCEEDED','verifying_live','852:4391'],
] as const satisfies readonly (readonly [number,components['schemas']['JobStatus'],string,MiboFrameId])[];
