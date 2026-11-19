export const sourceAspects = ['STRUCTURE', 'RESPONSIVE_GEOMETRY', 'TEXT_STYLE', 'PAINT_EFFECT', 'MOTION_INTERACTION', 'DATA_BINDING'];

/** @param {{checks: Record<string, string>, dataEvidence: string}} record */
export function isStrictSourcePass(record) {
  return Object.keys(record.checks).length === sourceAspects.length
    && sourceAspects.every(aspect => record.checks[aspect] === 'PASS')
    && ['existing-api', 'readonly-api-snapshot'].includes(record.dataEvidence);
}

/**
 * @template {{frameId: string, sourceSha256: string, checks: Record<string, string>, dataEvidence: string}} T
 * @param {T[]} records
 * @param {readonly string[]} expectedFrames
 * @param {string} expectedSourceHash
 */
export function summarizeSourceAcceptance(records, expectedFrames, expectedSourceHash) {
  const ids = records.map(record => record.frameId);
  if (ids.length !== expectedFrames.length || new Set(ids).size !== ids.length
    || new Set(expectedFrames).size !== expectedFrames.length
    || expectedFrames.some(id => !ids.includes(id))) throw Error('Incomplete source states');
  if (!/^[0-9a-f]{64}$/.test(expectedSourceHash)
    || records.some(record => record.sourceSha256 !== expectedSourceHash)) throw Error('Mixed or invalid source versions');
  return { overall: records.every(isStrictSourcePass) ? 'PASS' : 'INCOMPLETE', records };
}

export function bindMeasuredSourcePath({actual,candidates}){
 const missing=reason=>({status:'INCOMPLETE',reason,checks:{placement:'INCOMPLETE',solidPaint:'INCOMPLETE',fillRule:'INCOMPLETE'}});
 if(actual.isDefinition)return missing('A definition path is not a displayed primitive');
 if(actual.effectiveVisible===false)return missing('A hidden path is not a displayed primitive');
 const matrixMatches=expected=>Array.isArray(expected)&&expected.length===6&&Array.isArray(actual.screenMatrix)&&actual.screenMatrix.length===6&&expected.every((v,i)=>Number.isFinite(v)&&Number.isFinite(actual.screenMatrix[i])&&Math.abs(v-actual.screenMatrix[i])<=(i<4?0.00001:0.01));
 const identified=candidates.filter(c=>c.nodeId===actual.sourceOwner);
 const eligible=identified.length?identified:candidates.filter(c=>matrixMatches(c.screenMatrix));
 const ids=[...new Set(eligible.map(c=>c.nodeId))];
 if(ids.length!==1)return missing(ids.length?'More than one source owner fits the measured path':'No source owner fits the measured path');
 const kinds=[...new Set(eligible.map(c=>c.kind))];
 if(kinds.length!==1)return missing('Fill, stroke, and glyph attribution is ambiguous');
 if(!Array.isArray(actual.screenMatrix))return missing('Measured screen matrix missing');
 const placement=eligible.some(c=>matrixMatches(c.screenMatrix))?'PASS':'FAIL';
 const fillRule=eligible.every(c=>c.fillRule!==undefined)?eligible.some(c=>c.fillRule===(actual.attributes['fill-rule']??'nonzero'))?'PASS':'FAIL':'INCOMPLETE';
 const paints=eligible.flatMap(c=>c.solidPaints??[]);
 const unique=[...new Map(paints.map(p=>[JSON.stringify(p),p])).values()];
 const solidPaint=unique.length===1&&Number.isFinite(actual.effectiveOpacity)?unique[0].color.toUpperCase()===(actual.attributes.fill??'').toUpperCase()&&Math.abs(unique[0].effectiveOpacity-actual.effectiveOpacity)<=0.000001?'PASS':'FAIL':'INCOMPLETE';
 const checks={placement,solidPaint,fillRule};
 return {status:Object.values(checks).includes('FAIL')?'FAIL':Object.values(checks).includes('INCOMPLETE')?'INCOMPLETE':'PASS',nodeId:ids[0],kind:kinds[0],checks,sourceGeometryIndexes:[...new Set(eligible.map(c=>c.geometryIndex))],actualMatrix:actual.screenMatrix,expectedMatrices:eligible.map(c=>c.screenMatrix)};
}
