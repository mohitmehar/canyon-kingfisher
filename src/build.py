"""Builds ../index.html from the parts in this folder. Run from this folder: python3 build.py"""
parts = ['head.html', 'a.js', 'b1.js', 'bird.js', 'b2.js']
out = ''.join(open(p).read() for p in parts) + '</script>\n</body>\n</html>\n'
open('../index.html', 'w').write(out)
print('wrote ../index.html', len(out), 'bytes')
