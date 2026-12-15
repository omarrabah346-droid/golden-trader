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
          if (noisy === 'photo') { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#101820'); g.addColorStop(.5, '#c9a227'); g.addColorStop(1, '#2a1a40'); x.fillStyle = g; x.fillRect(0, 0, w, h);
            const d = x.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = ((i * 2654435761 >>> 26) & 31) - 16; d.data[i] += n; d.data[i+1] += n; d.data[i+2] += n; } x.putImageData(d, 0, 0);
            x.fillStyle = '#fff'; x.font = 'bold 120px sans-serif'; x.fillText('VEXORA CONTEST 2026', 80, h / 2); }
          else if (noisy) { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i++) d.data[i] = (i * 2654435761 >>> 24) & 255; x.putImageData(d, 0, 0); }
          else { x.fillStyle = '#c9a227'; x.fillRect(0, 0, w, h); }
          const b = await new Promise(r => c.toBlob(r, 'image/png')); return new File([b], 'a.png', { type: 'image/png' }); };
        const big = await mk(2400, 1350, true), small = await mk(200, 100, false);
        const o1 = await vxShrink(big), o2 = await vxShrink(small);
        const bm = await createImageBitmap(o1);
        const ph = await mk(2400, 1600, 'photo'), o3 = await vxShrink(ph);
        return { bigIn: big.size, bigOut: o1.size, type: o1.type, w: bm.width, h: bm.height, smallSame: o2 === small, photoIn: ph.size, photoOut: o3.size, photoType: o3.type };
    }""", src)
    print("SHRINK", res)
    assert res["bigIn"] > 2_000_000, res
    assert res["type"] == "image/webp" and res["w"] == 1600 and res["h"] == 900, res
    assert res["bigOut"] < res["bigIn"] / 2, res
    assert res["smallSame"] is True
    assert res["photoIn"] > 1_000_000 and res["photoType"] == "image/webp" and res["photoOut"] <= 400 * 1024, res   # سقف 400KB لصورة مسابقة واقعية
    ctx.close()
