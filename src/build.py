import re,sys
d='/home/claude/kingfisher2/'
out=open(d+'src/head.html').read()+open(d+'src/a.js').read()+open(d+'src/b.js').read()+'</script>\n</body>\n</html>\n'
open(d+'index.html','w').write(out)
boot='reset(); applyLevel(); update(0); draw();'
assert out.count(boot)==1
hook="window.__ev=function(c){return eval(c)};var __die=die;die=function(w){if(!window.__god)__die(w)};renderer.info.autoReset=false;\n"
open(d+'test.html','w').write(out.replace(boot,hook+boot))
js=re.findall(r'<script>\n(.*?)</script>',out,re.S)
open('/tmp/kf.js','w').write(js[0])
print('built',len(out),'bytes')
