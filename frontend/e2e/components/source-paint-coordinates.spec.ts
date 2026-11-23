import {test,expect} from '@playwright/test';
test('actual gradient pixels retain node coordinates when painted path bounds change',async({page})=>{
 await page.goto('/paint-coordinates');
 const sample=()=>page.evaluate(async()=>{
  const svg=document.querySelector('[data-testid="paint-coordinate-region"] svg')!.cloneNode(true) as SVGSVGElement;
  svg.setAttribute('width','100');svg.setAttribute('height','50');
  const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(Error('Diagnostic SVG image failed'));});
  const canvas=document.createElement('canvas');canvas.width=100;canvas.height=50;
  const ctx=canvas.getContext('2d')!;ctx.drawImage(image,0,0);
  return Array.from(ctx.getImageData(10,10,1,1).data);
 });
 const before=await sample();
 expect(before[0]).toBeGreaterThan(220);expect(before[2]).toBeLessThan(40);
 await page.getByTestId('paint-path-wider').click();
 const after=await sample();
 after.forEach((channel,i)=>expect(Math.abs(channel-before[i])).toBeLessThanOrEqual(1));
});
