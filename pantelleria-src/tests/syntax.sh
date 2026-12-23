#!/bin/bash
# syntax check of the viewer's module script, with real line numbers
python3 - <<'P'
import re
s=open('map.src.html').read(); a=s.index('<script type="module">')+22; b=s.index('</script>',a)
open('/tmp/_m.mjs','w').write('\n'*s[:a].count('\n')+s[a:b])
P
node --check /tmp/_m.mjs 2>&1 | head -6
