"""Arena: a server hall. The fight happens along x at z = 0 on the main aisle; rows of racks run away behind it."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
start(); K, G = Kit('city'), Kit('glow'); M, DK, YE = '#aeb6ba', '#23292f', '#e2ac22'; LED = ['#4fd8ff', '#3f8cff', '#5fe08a', '#4fd8ff', '#4fd8ff', '#ff8a3c']
def rack(x, z, ry=0, h=2.9):
    with at(x, 0, z, ry):
        K.box(0, h / 2, -.55, 1.12, h, 1.1, '#3a4249'); K.box(0, h / 2, .02, 1.0, h - .16, .06, '#101418')
        for i in range(17):
            y = .2 + i * .155; K.box(0, y, .06, .92, .11, .05, R.choice(['#2a3138', '#333b43', '#1c2228'])); a = -.38
            while a < .38: w = R.choice([.03, .03, .06, .14]); R.random() < .62 and G.box(a + w / 2, y + R.uniform(-.02, .02), .09, w, .022, .02, R.choice(LED), k=R.uniform(.8, 2.2), grad=0); a += w + R.uniform(.03, .1)
        for i in range(3): K.wire((-.44 + i * .05, h - .1, .1), (-.42 + i * .3, .25, .1), -.04, r=.012, col=R.choice(['#2f7fd0', '#2fa08a', '#e0a030']), n=5)
def block(x, z, n, ry=0):
    """a short row with a white end panel and a glass aisle door beside it"""
    with at(x, 0, z, ry):
        for i in range(n): rack(.56, -i * 1.16 - .6, math.pi / 2); 
        K.box(0, 1.5, -.02, 1.24, 3.0, .08, '#8fa0a8', grad=.3); G.box(-.5, 1.5, .03, .035, 2.7, .02, '#4fc8ff', k=1.6, grad=.4); K.box(.42, 1.45, .04, .05, .3, .04, '#4a5258'); K.box(0, 2.72, .05, .9, .18, .03, '#2f6fb0')
for i in range(-6, 7):
    x = i * 4.0; block(x - .9, -5.2, 7); 
    with at(x + 1.2, 0, 0):
        for k in range(7): rack(-.56 + .0, -5.8 - k * 1.16, -math.pi / 2)
        K.box(.0, 1.5, -5.22, 1.24, 3.0, .08, '#8fa0a8', grad=.3); [K.box(.0, .5 + j * .16, -5.16, .9, .05, .02, '#3a464e') for j in range(5)]; G.box(.5, 1.5, -5.17, .035, 2.7, .02, '#4fc8ff', k=1.6, grad=.4)
    # the aisle door between two rows, lit from inside
    K.box(x + .15, 3.1, -5.2, 1.0, .34, .22, '#cfd6d8'); G.box(x + .15, 3.1, -5.07, .84, .18, .03, '#eaf6ff', k=1.8); [K.box(x + .15 + s * .5, 1.5, -5.2, .07, 3, .12, M) for s in (-1, 1)]; G.box(x + .15, 1.4, -13.5, 1.0, 2.6, .05, '#5fbfe8', k=.35, grad=.5)
# steel over the aisle: columns, beams, cross braces, yellow cable trays and strip lights
for i in range(-4, 5):
    x = i * 6.0 - 3; K.box(x, 3.6, -4.7, .24, 7.2, .24, M); K.box(x, 6.6, .9, .22, .34, 11.4, '#c4cacc'); K.box(x, 5.2, -9, .18, .26, 8.6, M)
    if i < 4: K.box(x + 3, 5.9, -4.7, 6.2, .14, .14, M, rz=.24); K.box(x + 3, 5.9, -4.7, 6.2, .14, .14, M, rz=-.24); G.box(x + 3, 6.36, -1.6, 2.6, .1, .2, '#eef6ff', k=2.6); G.box(x + 3, 6.36, 2.8, 2.6, .1, .2, '#eef6ff', k=2.6); G.box(x + 3, 5.7, -10, 1.8, .08, .16, '#dff0ff', k=2)
for z, y, c in ((-4.0, 4.7, YE), (-3.2, 5.5, '#8e989c'), (4.6, 5.3, YE)):
    for s in (-1, 1): K.box(0, y, z + s * .32, 50, .16, .04, c)
    for i in range(100): K.box(-25 + i * .5, y - .06, z, .05, .04, .64, c)
    for i in range(7): K.wire((-25, y + .03, z - .24 + i * .08), (25, y + .03, z - .24 + i * .08), .0, r=.035, col=['#2f7fd0', '#e0a030', '#2fa08a', '#30363c'][i % 4], n=6)
K.box(0, 5.95, -4.4, 50, .12, .12, '#c8382e'); [K.cyl(-20 + i * 8, 5.7, -4.4, .05, .05, .5, '#c8382e', n=6) for i in range(6)]
for i in range(-6, 7): [K.wire((i * 4 + a * .3, 4.7, -4), (i * 4 - .6 + a * .35, 3.0, -5.6), .3, r=.03, col=c) for a, c in enumerate(['#2f7fd0', '#2fa08a', '#e0a030', '#2f7fd0'])]
# end walls: cooling units and a yellow guard rail; dark ceiling
for s in (-1, 1):
    K.box(s * 24, 3.6, -3, .5, 7.4, 26, '#39424a', grad=.4); [K.box(s * 23.5, 1.5, -10 + i * 2.6, .7, 3, 2.2, '#c8ced0') for i in range(7)]; [G.box(s * 23.1, 2.4, -10 + i * 2.6, .05, .16, .6, '#5fe08a', k=1.5) for i in range(7)]
    for i in range(7):
        z = -10 + i * 2.6
        for j in range(6): K.box(s * 23.12, .5 + j * .25, z, .06, .06, 1.8, '#7a848a')
    K.box(s * 21.5, 1.0, -1, .08, .08, 9, YE); K.box(s * 21.5, .55, -1, .08, .08, 9, YE); [K.box(s * 21.5, .5, -5.4 + i * 2.2, .1, 1.05, .1, YE) for i in range(5)]
K.box(0, 7.5, -2, 50, .2, 30, '#14181c', bottom=True); [K.box(0, 7.2, -14 + i * 2.6, 50, .3, .16, '#2a3036') for i in range(10)]; K.box(0, 3.6, -14.6, 50, 7.4, .3, '#1c2228')
export(sys.argv[-1], [K, G])
