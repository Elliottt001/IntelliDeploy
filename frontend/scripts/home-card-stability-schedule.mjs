export function dueHomeCheckpoints(elapsedSeconds,backgrounds,restarted){
 if(!Number.isFinite(elapsedSeconds)||elapsedSeconds<0||!Number.isInteger(backgrounds)||backgrounds<0||backgrounds>5)throw Error('Invalid stability clock');
 return {backgroundsDue:Math.max(0,Math.min(5,Math.floor(elapsedSeconds/190))-backgrounds),restartDue:!restarted&&elapsedSeconds>=600};
}
