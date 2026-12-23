// حارس ضياع WebGL: مفيش رسم ولا compile ولا رفع خامة والسياق ضايع.
// ليه: gl.isContextLost() بتبقى true فورًا (loseContext() أو الـGPU الحقيقي بيضيع)، لكن حدث webglcontextlost بيوصل بعدها بمهمة. في الفاصل ده three لسه شايف
// _isContextLost=false فبيكمّل الرسم، وgl.getProgramInfoLog بترجّع null فبيقع «Cannot read properties of null (reading 'trim')» في WebGLProgram.getUniforms (tests/ctx.mjs بتثبته).
// بنلفّ الـrenderer الواحد (main.js) مرة واحدة، فكل اللي بيرسم عليه (السلاح، المؤثرات، الأوضة، المعرض، التسخين) محمي من غير ما نعدّل فيهم.
// بعد webglcontextrestored three بيعيد تهيئة نفسه، والفريم اللي بعده بيرسم عادي. r.glSkipped = عدد النداءات اللي اتخطّت (للاختبار)
export function guard(r) {
  const gl = r.getContext(); r.glSkipped = 0;
  const lost = () => gl.isContextLost();
  for (const [name, idle] of [['render', undefined], ['compile', undefined], ['compileAsync', s => Promise.resolve(s)], ['initTexture', undefined], ['initRenderTarget', undefined]]) {
    const f = r[name]; if (typeof f !== 'function') continue;
    r[name] = function (...a) { if (lost()) { r.glSkipped++; return idle?.(a[0]); } return f.apply(this, a); };
  }
  return r;
}
