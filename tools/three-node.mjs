// كود اللعبة بيكتب 'three' والمتصفح بيوصّلها من الـimportmap. ده نفس التوصيل لـnode: استورده الأول، وبعده import() لملفات اللعبة
import { registerHooks } from 'node:module';
const at = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: at, shortCircuit: true } : next(s, c) });
