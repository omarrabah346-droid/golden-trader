"""Supabase Cached Egress: صور المسابقات تتصغّر قبل الرفع (vxShrink من app.js الحقيقي، بمتصفح حقيقي)."""
import subprocess, pathlib
from test_vexora import open_page, ROOT

def test_vxshrink_compresses_large_png_and_keeps_small(browser, base):
    src = subprocess.check_output(["node", str(pathlib.Path(ROOT) / "tests/unit/extract_cli.cjs"), str(pathlib.Path(ROOT) / "app.js"), "vxShrink"], text=True)
    assert "async function vxShrink" in src
    ctx, pg, mock, errors = open_page(browser, base, "index.html", w=1366, h=900)
    res = pg.evaluate("""async (src) => {
        const vxShrink = new Function(src + "; return vxShrink;")();
        const mk = async (w, h, noisy) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
          if (noisy) { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i++) d.data[i] = (i * 2654435761 >>> 24) & 255; x.putImageData(d, 0, 0); }
          else { x.fillStyle = '#c9a227'; x.fillRect(0, 0, w, h); }
          const b = await new Promise(r => c.toBlob(r, 'image/png')); return new File([b], 'a.png', { type: 'image/png' }); };
        const big = await mk(2400, 1350, true), small = await mk(200, 100, false);
        const o1 = await vxShrink(big), o2 = await vxShrink(small);
        const bm = await createImageBitmap(o1);
        return { bigIn: big.size, bigOut: o1.size, type: o1.type, w: bm.width, h: bm.height, smallSame: o2 === small };
    }""", src)
    print("SHRINK", res)
    assert res["bigIn"] > 2_000_000, res
    assert res["type"] == "image/webp" and res["w"] == 1600 and res["h"] == 900, res
    assert res["bigOut"] < res["bigIn"] / 2, res
    assert res["smallSame"] is True
    ctx.close()
