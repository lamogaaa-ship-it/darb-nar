// aud-fx: unlock() بينده ac.resume() من غير catch في سطرين (أول لمسة، ولمسة والصوت واقف). لو resume رفضت (InvalidStateError: السياق اتقفل أو المتصفح رفض) بتبقى unhandled rejection في الكونسول.
// node tests/aud-fx-audio.mjs   (node بس)
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: '', vendor: '' }, configurable: true });
globalThis.window = globalThis; globalThis.location = { search: '' }; globalThis.addEventListener = () => { };
globalThis.document = { addEventListener() { }, visibilityState: 'visible', body: { dataset: {}, classList: { contains: () => false } } };
const node = () => ({ connect(x) { return x || node(); }, disconnect() { }, gain: P(), frequency: P(), Q: P(), threshold: P(), ratio: P(), pan: P(), start() { }, stop() { }, curve: null, buffer: null, playbackRate: P() });
const P = () => ({ value: 0, setValueAtTime() { }, exponentialRampToValueAtTime() { }, linearRampToValueAtTime() { }, setTargetAtTime() { }, cancelScheduledValues() { } });
let resumes = 0;
globalThis.AudioContext = class { constructor() { this.state = 'suspended'; this.sampleRate = 8000; this.currentTime = 0; this.destination = node(); } createDynamicsCompressor() { return node(); } createWaveShaper() { return node(); } createBiquadFilter() { return node(); } createGain() { return node(); } createAnalyser() { return node(); } createBuffer(c, n) { return { getChannelData: () => new Float32Array(n), duration: n / 8000 }; } createConvolver() { return node(); } createBufferSource() { return node(); } createOscillator() { return node(); } createStereoPanner() { return node(); } resume() { resumes++; return Promise.reject(new DOMException('Cannot resume a closed AudioContext', 'InvalidStateError')); } };
const rej = []; process.on('unhandledRejection', e => rej.push(e?.name || String(e)));
const { unlock } = await import('../js/audio.js');
unlock(); await new Promise(r => setTimeout(r, 50)); const first = rej.length; unlock(); await new Promise(r => setTimeout(r, 50));
check('unlock() مابتسيبش unhandled rejection لما resume() ترفض (أول لمسة)', first === 0, { resumes, rej });
check('ولا في اللمسة التانية والصوت لسه واقف', rej.length === 0, { resumes, rej });
console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
