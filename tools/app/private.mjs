// الأصول اللي رخصتها للتطبيق بس. مكانها assets-private/ في جذر المشروع، متجاهل من git، ومايتنشرش في المستودع ولا الرابط.
import { execFileSync } from 'node:child_process'; import { join, dirname, resolve } from 'node:path';
// علامة جوه كل ملف منهم: tests/pages.mjs بيفشل لو لقاها في أي ملف متسجّل في git، حتى لو اسمه اتغيّر
export const PRIVATE = 'DN-APP-ONLY: do not redistribute';
// جذر المشروع نفسه، حتى لو بنشتغل من git worktree. DN_PRIVATE بيغيّر المكان (للاختبار)
export const home = from => process.env.DN_PRIVATE || join(dirname(resolve(from, execFileSync('git', ['-C', from, 'rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim())), 'assets-private');
