#!/bin/zsh
# قياس العين الموحّد (مكتب القياس). كل رقم «محاكاة على الماك، مش موبايل».
#   zsh tools/eye-measure.sh run <outdir> <جولات> <configs بفاصلة> [سيرفر=http://127.0.0.1:8471] [-- args زيادة لـhit.mjs game]
#   configs: exact | fast | pp | ppz | ppza   (أو أي اسم في CFG تحت). بالتبادل: جولة ورا جولة، كل جولة بتعدّي على كل configs بنفس الترتيب
#   بيكتب <outdir>/<cfg>_r<جولة>: res-pixel-tune-normal-t<tag>-000.json (الخام لكل طلقة) و load.log (uptime قبل وبعد كل تشغيلة)
# اشغّله من جوه الـworktree (من غير ما تلفّه في slot.py: كل config بيدخل الطابور لوحده، لأن حد heavy 1200 ثانية للأمر كله). لو وقع في النص بيكمّل من .part لما تعيد نفس الأمر
[ -n "$ZSH_VERSION" ] || exec zsh "$0" "$@"
typeset -A CFG; CFG=(exact "" fast "--fast" pp "--part --pair" ppz "--part --pair --zoom" ppza "--part --pair --zoom --aimon" ppzf "--part --pair --zoom --face" ppzh "--part --pair --zoom --hand" ppzb "--part --pair --zoom --big" ppzx "--part --pair --zoom --face --hand --big")
[ "$1" = run ] || { sed -n 2,7p "$0"; exit 1; }; O=$2; R=$3; L=(${(s:,:)4}); U=${5:-http://127.0.0.1:8471}; shift 5 2>/dev/null; [ "$1" = -- ] && shift
COMMON=(--set=tune --kinds=body,ring,far,phone --every=3 --knob=every:120)   # نفس أمر s23 (z.sh)
mkdir -p $O
for r in $(seq 1 $R); do for c in $L; do
  [ -n "${CFG[$c]+x}" ] || { echo "config مجهول $c"; exit 1; }
  t=${c}_r$r; echo "$(date +%T) قبل $t $(uptime | sed 's/.*load/load/')" >> $O/load.log
  python3 /Users/mac/Projects/darb-nar/.claude/slot.py heavy node tests/hit.mjs game $U $O $COMMON ${=CFG[$c]} "$@" --tag=$t >> $O/$t.log 2>&1; echo "$(date +%T) بعد $t rc=$? $(uptime | sed 's/.*load/load/')" >> $O/load.log
done; done
