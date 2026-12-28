#!/usr/bin/env python3
"""Gera a PRÉVIA (para aprovação humana) dos sprites do policial extraídos e
limpos a partir da referência anexada.

NÃO altera kk.html. Saída:
  - docs/preview-policial-referencia.html  (autocontido, sem dependências)
  - via tests/screenshot-preview-referencia.js: docs/screenshots/policial-referencia-preview.png

Fonte da arte: docs/references/policial-16bit-referencia-v2.png (grade da
referência) + docs/references/policial-16bit-referencia-anexo.png (quadro 1 da
corrida, que na v2 está coberto pelo rótulo "Captura de Tela").

Pipeline: máscara de silhueta (cor saturada + contorno escuro), preenchimento
de buracos, reamostragem para a grade lógica (~44 px de altura), quantização em
paleta de 33 cores por material e remoção de fragmentos soltos. Dimensões por
quadro preservam a proporção da referência (corrida é mais larga; agachar tem
altura menor), ancoradas pelos pés.
"""
import base64
import json
import os
import subprocess
import sys

import cv2
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
REF_V2 = os.path.join(ROOT, 'docs', 'references', 'policial-16bit-referencia-v2.png')
REF_ANEXO = os.path.join(ROOT, 'docs', 'references', 'policial-16bit-referencia-anexo.png')
OUT_HTML = os.path.join(ROOT, 'docs', 'preview-policial-referencia.html')

PAL = [
    ('k', '#050506', 'contorno'),
    ('0', '#0c0e22', 'azul quase preto'),
    ('1', '#191e48', 'azul sombra'),
    ('2', '#212678', 'azul escuro'),
    ('3', '#2a3094', 'azul médio-escuro'),
    ('4', '#333cae', 'azul base'),
    ('5', '#3c47c3', 'azul médio'),
    ('6', '#4755d7', 'azul claro'),
    ('7', '#5869e9', 'azul luz'),
    ('8', '#7a92e0', 'azul brilho'),
    ('g', '#8a5a10', 'dourado sombra'),
    ('h', '#c9821c', 'dourado escuro'),
    ('i', '#f2ac42', 'dourado base'),
    ('j', '#f6d564', 'dourado claro'),
    ('l', '#ffe89a', 'dourado brilho'),
    ('m', '#8c4a2f', 'pele sombra'),
    ('n', '#c9683a', 'pele escuro'),
    ('o', '#e67e47', 'pele queimado'),
    ('p', '#f2945e', 'pele médio'),
    ('q', '#f8b581', 'pele base'),
    ('r', '#ffd0a0', 'pele claro'),
    ('a', '#44261b', 'cabelo profundo'),
    ('b', '#653f27', 'cabelo escuro'),
    ('c', '#905836', 'cabelo base'),
    ('d', '#a87640', 'cabelo luz'),
    ('e', '#16161c', 'bota profunda'),
    ('f', '#262631', 'bota escura'),
    ('s', '#3f3c4a', 'bota base'),
    ('t', '#63606e', 'bota luz'),
    ('u', '#9d98a4', 'visor escuro'),
    ('v', '#bfbfd8', 'visor claro'),
    ('w', '#e6dede', 'visor brilho'),
    ('x', '#ffffff', 'olho branco'),
]
KEYS = [k for k, _, _ in PAL]
PAL_RGB = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for _, h, _ in PAL], dtype=np.float32)
GRAY = set('efstuvwx')


def raw_mask(img, x0, y0, x1, y1, vthr=30, sthr=105, bthr=65):
    hsv = cv2.cvtColor(img[:, :, ::-1], cv2.COLOR_BGR2HSV)
    s, v = hsv[:, :, 1], hsv[:, :, 2]
    return (((s[y0:y1, x0:x1] > sthr) & (v[y0:y1, x0:x1] > bthr)) |
            (v[y0:y1, x0:x1] < vthr)).astype(np.uint8)


def fill_holes(comp):
    inv = (1 - comp).astype(np.uint8)
    padded = np.pad(inv, 1, constant_values=1)
    ff = padded.copy()
    m = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, m, (0, 0), 2)
    return (np.pad(comp, 1, constant_values=0) | ((ff == 1).astype(np.uint8)))[1:-1, 1:-1]


def find_sprites(img, x0, y0, x1, y1, min_a=250, close=5):
    raw = raw_mask(img, x0, y0, x1, y1)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close, close))
    closed = cv2.morphologyEx(raw, cv2.MORPH_CLOSE, k)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(closed)
    out = []
    for i in range(1, n):
        x, y, w, h, a = stats[i]
        if a <= min_a or h <= 20 or w <= 8:
            continue
        cc = (lab == i).astype(np.uint8)
        area = cv2.dilate(cc, np.ones((5, 5), np.uint8))
        raw_in = raw * area
        n2, lab2, st2, _ = cv2.connectedComponentsWithStats(raw_in)
        if n2 <= 1:
            continue
        j = 1 + int(np.argmax(st2[1:, cv2.CC_STAT_AREA]))
        comp = np.zeros_like(raw)
        comp[lab2 == j] = 1
        comp = fill_holes(comp)
        ys, xs = np.where(comp)
        bx0, bx1 = int(xs.min()) + x0, int(xs.max()) + x0 + 1
        by0, by1 = int(ys.min()) + y0, int(ys.max()) + y0 + 1
        out.append({'reg': (x0, y0, x1, y1), 'mask': comp,
                    'box': (bx0, by0, bx1, by1), 'area': int(comp.sum())})
    out.sort(key=lambda d: (d['box'][0], d['box'][1]))
    return out


def keep_largest(grid):
    H, W = len(grid), len(grid[0])
    seen = [[False] * W for _ in range(H)]
    comps = []
    for y in range(H):
        for x in range(W):
            if grid[y][x] != '.' and not seen[y][x]:
                q = [(x, y)]
                seen[y][x] = True
                cells = []
                while q:
                    cx, cy = q.pop()
                    cells.append((cx, cy))
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < W and 0 <= ny < H and grid[ny][nx] != '.' and not seen[ny][nx]:
                            seen[ny][nx] = True
                            q.append((nx, ny))
                comps.append(cells)
    comps.sort(key=len, reverse=True)
    keep = set(comps[0]) if comps else set()
    return [''.join(grid[y][x] if (x, y) in keep else '.' for x in range(W)) for y in range(H)]


def extract(img, sp, W, H, alpha_thr=0.36):
    x0, y0, x1, y1 = sp['reg']
    bx0, by0, bx1, by1 = sp['box']
    mask_full = np.zeros(img.shape[:2], np.float32)
    mask_full[y0:y1, x0:x1] = sp['mask']
    bw, bh = bx1 - bx0, by1 - by0
    if bw / bh > W / H:
        nh = bw * H / W
        py = (nh - bh) / 2
        cx0, cx1, cy0, cy1 = bx0, bx1, by0 - py, by1 + py
    else:
        nw = bh * W / H
        px = (nw - bw) / 2
        cx0, cx1, cy0, cy1 = bx0 - px, bx1 + px, by0, by1
    xs = (cx0 + (np.arange(W) + 0.5) * (cx1 - cx0) / W - 0.5).astype(np.float32)
    ys = (cy0 + (np.arange(H) + 0.5) * (cy1 - cy0) / H - 0.5).astype(np.float32)
    mapx, mapy = np.meshgrid((xs + 0.5).astype(np.float32), (ys + 0.5).astype(np.float32))
    color = cv2.remap(img, mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    alpha = cv2.remap(mask_full, mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    # Cinzas ficam restritos a viseira/olho (topo) e botas (base); nunca no torso/pernas.
    clean = [i for i, k in enumerate(KEYS) if k not in GRAY]
    all_idx = list(range(len(KEYS)))
    grid = []
    for j in range(H):
        allowed = all_idx if (j < 7 or j >= H - 5) else clean
        row = ''
        for i in range(W):
            if alpha[j, i] < alpha_thr:
                row += '.'
                continue
            d = ((PAL_RGB[allowed] - color[j, i]) ** 2).sum(axis=1)
            row += KEYS[allowed[int(d.argmin())]]
        grid.append(row)
    return keep_largest(grid)


def natural_size(box):
    bx0, by0, bx1, by1 = box
    bw, bh = bx1 - bx0, by1 - by0
    H = max(22, min(44, int(round(bh * 44 / 84.0))))
    W = max(12, int(round(H * bw / bh)))
    return W, H


def build():
    ref = cv2.imread(REF_V2)[:, :, ::-1]
    att = cv2.imread(REF_ANEXO)[:, :, ::-1]
    if ref is None or att is None:
        raise SystemExit('Referência não encontrada em docs/references/')
    bands = {
        'views': (455, 14, 1028, 114),
        'idle': (455, 142, 1028, 226),
        'walk': (455, 244, 1028, 326),
        'run': (458, 346, 1028, 422),
        'crouch': (455, 441, 1028, 532),
        'interact': (455, 549, 1028, 640),
    }
    data = {}
    for name, reg in bands.items():
        sprites = find_sprites(ref, *reg)
        if len(sprites) != (4 if name == 'views' else 6):
            raise SystemExit(f'{name}: esperado {4 if name == "views" else 6} sprites, achou {len(sprites)}')
        grids = []
        for sp in sprites:
            W, H = natural_size(sp['box'])
            grids.append(extract(ref, sp, W, H))
        data[name] = grids

    # Quadro 1 da corrida: na v2 está sob o rótulo "Captura de Tela"; na imagem
    # anexada (menor) ele está limpo. Extraímos dela e mantemos os demais da v2.
    att_sprites = find_sprites(att, 200, 167, 240, 204, min_a=100, close=3)
    sp0 = max(att_sprites, key=lambda c: c['area'])
    W0, H0 = 33, 44
    data['run'][0] = extract(att, sp0, W0, H0)

    # Quadro de agachamento profundo reduzido proporcionalmente para 22 px de
    # altura (hitbox agachado do jogo): 29x34 -> 19x22 por vizinho mais próximo.
    deep = data['crouch'][2]
    sh, sw = len(deep), len(deep[0])
    cw, ch = 19, 22
    crouch_game = [''.join(deep[min(sh - 1, int((y + 0.5) * sh / ch))][min(sw - 1, int((x + 0.5) * sw / cw))]
                              for x in range(cw)) for y in range(ch)]

    views = data['views']
    data_js = {
        'palette': [{'k': k, 'hex': h, 'label': lab} for k, h, lab in PAL],
        'hero': data['idle'][0],
        'views': [
            {'label': 'Frente', 'grid': views[0]},
            {'label': 'Perfil →', 'grid': views[1]},
            {'label': 'Costas', 'grid': views[2]},
            {'label': '← Perfil', 'grid': views[3]},
        ],
        'idle': data['idle'],
        'andar': data['walk'],
        'correr': data['run'],
        'agachar': data['crouch'],
        'interagir': data['interact'],
        'crouchGame': crouch_game,
    }

    # Sprites atuais (v1.5.0) para comparação "antes x novo" — apenas leitura de kk.html.
    old = {'opal': {}, 'idle': [], 'run': [], 'front': [], 'back': []}
    try:
        js = r"""
const fs=require('fs');
const h=fs.readFileSync('kk.html','utf8');
const opal=JSON.parse(h.match(/const OPAL=(\{[^;]+\});/)[1]);
const oi=h.indexOf('  officer:{');
const ti=h.indexOf('\n  },\n  thief:{',oi);
const off=eval('({'+h.slice(oi+'  officer:{'.length,ti)+'})');
process.stdout.write(JSON.stringify({opal,idle:off.idle,run:off.run,front:off.front,back:off.back}));
"""
        old = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
    except Exception as exc:  # comparação é opcional
        print('aviso: não foi possível ler sprites atuais de kk.html:', exc, file=sys.stderr)

    ref_b64 = base64.b64encode(open(REF_ANEXO, 'rb').read()).decode('ascii')

    html = HTML_TEMPLATE
    html = html.replace('/*__DATA__*/null', json.dumps(data_js, ensure_ascii=False))
    html = html.replace('/*__OLD__*/null', json.dumps(old, ensure_ascii=False))
    html = html.replace('__REF_B64__', ref_b64)
    with open(OUT_HTML, 'w', encoding='utf-8') as f:
        f.write(html)
    print('Preview:', OUT_HTML)
    for name in ('views', 'idle', 'walk', 'run', 'crouch', 'interact'):
        print(f'  {name}: ' + ', '.join(f"{len(g[0])}x{len(g)}" for g in data[name]))


HTML_TEMPLATE = r'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Policial — prévia fiel à referência (aprovação)</title>
<style>
  :root{--bg:#0c1220;--panel:#101827;--panel2:#141e30;--line:#2b3e63;--gold:#f6d564;--blue:#7a92e0;--ink:#e8edf7;--muted:#9fb0cf}
  *{box-sizing:border-box}
  body{margin:0;background:radial-gradient(1200px 500px at 50% -10%,#1a2948,#0c1220 60%);color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
  .wrap{max-width:1420px;margin:0 auto;padding:26px 24px 44px}
  header{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:18px}
  h1{margin:0;font-size:28px;letter-spacing:.2px;color:var(--gold)}
  h1 span{color:var(--ink);font-weight:600}
  .sub{color:var(--muted);font-size:14px;margin-top:6px;max-width:860px;line-height:1.5}
  .badge{border:1px solid #6c5a22;background:#2a2412;color:var(--gold);padding:8px 12px;border-radius:999px;font-size:12.5px;font-weight:700;white-space:nowrap}
  .grid{display:grid;grid-template-columns:350px minmax(0,1fr);gap:20px;align-items:start}
  .grid > *{min-width:0}
  .panel{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:14px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.25)}
  .panel h2{margin:0 0 10px;font-size:15px;color:var(--gold);letter-spacing:.3px;display:flex;align-items:center;justify-content:space-between;gap:10px}
  .panel h2 small{color:var(--muted);font-weight:500;font-size:12px}
  .heroBox{display:flex;flex-direction:column;align-items:center;padding:8px 0 4px}
  .heroStage{position:relative;padding:18px 30px 22px;background:
      linear-gradient(rgba(122,146,224,.10) 1px,transparent 1px),
      linear-gradient(90deg,rgba(122,146,224,.10) 1px,transparent 1px),#0d1524;
    background-size:12px 12px;border:1px solid #243558;border-radius:10px}
  .dim{position:absolute;color:var(--muted);font-size:11px;font-weight:700;letter-spacing:.4px}
  .dim.w{top:5px;left:50%;transform:translateX(-50%)}
  .dim.h{left:7px;top:50%;transform:translateY(-50%) rotate(-90deg);white-space:nowrap}
  canvas{image-rendering:pixelated;display:block}
  .heroCap{margin-top:9px;color:var(--muted);font-size:12px;text-align:center;line-height:1.45}
  .pal{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
  .sw{width:26px;height:26px;border-radius:5px;border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
  .palNote{color:var(--muted);font-size:11.5px;line-height:1.45;margin:8px 0 0}
  .stack{display:flex;flex-direction:column;gap:14px;min-width:0}
  .rowCard{display:flex;align-items:stretch;gap:14px;background:linear-gradient(180deg,#162236,#101a2c);border:1px solid var(--line);border-radius:12px;padding:10px 14px 10px 12px;overflow:hidden;min-width:0}
  .rowLabel{flex:0 0 128px;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:6px 10px;background:#0d1627;border:1px solid #24365a;border-radius:9px}
  .rowLabel b{font-size:14px;color:var(--ink)}
  .rowLabel span{font-size:11.5px;color:var(--muted)}
  .frames{display:flex;align-items:flex-end;gap:10px;flex:1;min-width:0;min-height:192px;padding:6px 2px 2px;overflow-x:auto}
  .frame{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px;min-width:78px;flex:1 1 0}
  .frame canvas{background:linear-gradient(180deg,rgba(122,146,224,.10),rgba(122,146,224,.02));border-radius:7px}
  .frame em{font-style:normal;font-size:10.5px;color:var(--muted);letter-spacing:.2px}
  .sectionTitle{margin:26px 0 10px;font-size:17px;color:var(--gold);display:flex;align-items:center;gap:10px}
  .sectionTitle:after{content:"";height:1px;flex:1;background:linear-gradient(90deg,var(--line),transparent)}
  .compare{display:grid;grid-template-columns:1fr 1fr;gap:18px}
  .refBox{display:flex;flex-direction:column;align-items:center;gap:8px}
  .refBox img{max-width:100%;border-radius:10px;border:1px solid #31476d;image-rendering:auto;box-shadow:0 8px 24px rgba(0,0,0,.3)}
  .refBox figcaption{color:var(--muted);font-size:12px;text-align:center}
  .scaleRow{display:flex;align-items:flex-end;gap:26px;flex-wrap:wrap;padding:14px 16px 10px;background:linear-gradient(180deg,#0e1729 0 78%,#24365a 78% 80%,#0b1220 80%);border-radius:10px;border:1px solid #24365a;min-height:150px}
  .scaleItem{display:flex;flex-direction:column;align-items:center;gap:6px}
  .scaleItem span{font-size:11px;color:var(--muted)}
  .scaleStage{display:flex;align-items:flex-end;gap:6px;padding-bottom:2px}
  .beforeAfter{display:grid;grid-template-columns:1fr 1fr;gap:18px}
  .baBody{display:flex;align-items:flex-end;gap:18px;flex-wrap:wrap;padding:10px 6px 2px}
  .baItem{display:flex;flex-direction:column;align-items:center;gap:6px}
  .baItem span{font-size:11px;color:var(--muted)}
  .note{color:var(--muted);font-size:12.5px;line-height:1.55;margin:10px 0 0}
  .okList{margin:8px 0 0;padding-left:18px;color:var(--muted);font-size:12.5px;line-height:1.65}
  .okList b{color:var(--ink)}
  .approve{margin-top:22px;border:1px solid #6c5a22;background:linear-gradient(90deg,#241f10,#101827);border-radius:12px;padding:14px 18px;display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap}
  .approve b{color:var(--gold)}
  .approve p{margin:0;color:var(--muted);font-size:12.5px;line-height:1.5;max-width:980px}
  .pill{display:inline-block;padding:2px 7px;border-radius:999px;background:#1b2b48;border:1px solid #31476d;color:var(--blue);font-size:11px;font-weight:700}
  @media(max-width:1080px){.grid{grid-template-columns:1fr}.compare,.beforeAfter{grid-template-columns:1fr}}
</style></head><body>
<div class="wrap">
  <header>
    <div>
      <h1>Policial <span>— fiel à referência</span></h1>
      <div class="sub">Sprites extraídos, limpos e quantizados diretamente da imagem anexada: mesmas proporções, boné com emblema e viseira, rosto 3/4, ombreiras/botões/fivela dourados, mãos de pele e botas pretas. Dimensões por quadro preservam a proporção original (a corrida é mais larga; o agachamento tem altura menor), com os pés ancorados.</div>
    </div>
    <div class="badge">PRÉVIA PARA APROVAÇÃO · kk.html não foi alterado</div>
  </header>

  <div class="grid">
    <aside class="stack">
      <section class="panel">
        <h2>Herói <small>idle 0 · <span id="heroDim"></span></small></h2>
        <div class="heroBox">
          <div class="heroStage" id="heroStage">
            <span class="dim w">≈ 22 px</span><span class="dim h">≈ 44 px</span>
          </div>
          <div class="heroCap">Aumentado 12× com pixels nítidos.<br>O mesmo quadro usado no jogo, sem redesenho manual.</div>
        </div>
      </section>
      <section class="panel">
        <h2>Paleta <small>33 cores por material</small></h2>
        <div class="pal" id="pal"></div>
        <p class="palNote">Rampas de azul (10), dourado (5), pele (6), cabelo (4), botas/visor/olho (8). Cinzas ficam restritos a viseira, olho e botas.</p>
      </section>
      <section class="panel">
        <h2>O que mudou <small>em relação à v1.5.0</small></h2>
        <ul class="okList">
          <li><b>Silhueta fiel:</b> corpo largo, cabeça grande, pernas grossas e botas cheias como na referência.</li>
          <li><b>Cap e rosto:</b> boné azul com emblema dourado, viseira clara, olho/sobrancelha e nariz 3/4.</li>
          <li><b>Uniforme:</b> ombreiras, botões e fivela dourados; cinto escuro; sem artefatos cinzas no torso.</li>
          <li><b>Animação:</b> idle, andar, correr, agachar/levantar e interagir/coletar com 6 quadros cada.</li>
          <li><b>Vistas:</b> frente, perfil, costas e perfil espelhado.</li>
        </ul>
      </section>
    </aside>

    <main class="stack" id="rows"></main>
  </div>

  <h2 class="sectionTitle">Referência anexada × nova folha</h2>
  <div class="compare">
    <figure class="panel refBox" style="margin:0">
      <img src="data:image/png;base64,__REF_B64__" alt="Imagem de referência anexada pelo usuário">
      <figcaption>Imagem anexada original (483×335) — o conceito a reproduzir.</figcaption>
    </figure>
    <section class="panel">
      <h2>Resumo do que será implementado <small>se aprovado</small></h2>
      <p class="note">A prévia acima já mostra todos os quadros na grade lógica do jogo. Na implementação em <code>kk.html</code>, o policial passa a usar esta paleta e estas matrizes (substituindo apenas <code>SPR.officer</code> / <code>OPAL</code>), mantendo:</p>
      <ul class="okList">
        <li>hitbox de pé <b>44 px</b> e agachado <b>22 px</b> (o quadro agachado será reduzido proporcionalmente para 22 px de altura);</li>
        <li>todas as regras, física, IA, tempos e tamanho do buffer <b>640×480</b>;</li>
        <li>corrida em 6 quadros e idle em loop de 6 quadros;</li>
        <li>pés ancorados no piso e espelhamento horizontal pela direção;</li>
        <li>desenho por matriz de pixels (Canvas 2D), sem PNG/SVG externo no jogo.</li>
      </ul>
      <p class="note"><span class="pill">Prévia isolada</span> &nbsp;Nenhuma linha de <code>kk.html</code> foi modificada nesta etapa.</p>
    </section>
  </div>

  <h2 class="sectionTitle">Leitura em escala de jogo</h2>
  <section class="panel">
    <div class="scaleRow" id="scaleRow"></div>
    <p class="note">1× é o tamanho real dentro do buffer 640×480; 2× e 3× mostram como aparece ampliado na tela. Mesmo em 1× o boné, a viseira, o dourado e as botas continuam legíveis.</p>
  </section>

  <h2 class="sectionTitle">Antes (v1.5.0) × novo</h2>
  <div class="beforeAfter">
    <section class="panel"><h2>v1.5.0 atual <small>magro e alongado</small></h2><div class="baBody" id="oldBody"></div></section>
    <section class="panel"><h2>Novo <small>fiel à referência</small></h2><div class="baBody" id="newBody"></div></section>
  </div>

  <div class="approve">
    <p><b>Aprovação pendente.</b> Esta página é uma prévia autocontida para avaliação visual. Se aprovar, implemento os sprites em <code>kk.html</code> e rodo a suíte completa (58 testes) + screenshot do jogo.</p>
    <span class="pill">docs/preview-policial-referencia.html</span>
  </div>
</div>

<script>
const DATA = /*__DATA__*/null;
const OLD = /*__OLD__*/null;
const COL = {}; DATA.palette.forEach(p => COL[p.k] = p.hex);
const OLD_COL = OLD && OLD.opal ? OLD.opal : {};

function drawGrid(canvas, grid, scale, col, bg){
  const h = grid.length, w = grid[0].length;
  canvas.width = w; canvas.height = h;
  canvas.style.width = (w*scale)+'px'; canvas.style.height = (h*scale)+'px';
  const ctx = canvas.getContext('2d');
  if(bg){ ctx.fillStyle = bg; ctx.fillRect(0,0,w,h); }
  for(let y=0;y<h;y++){
    const row = grid[y];
    for(let x=0;x<w;x++){
      const ch = row[x]; if(ch==='.') continue;
      const c = col[ch]; if(!c) continue;
      ctx.fillStyle = c; ctx.fillRect(x,y,1,1);
    }
  }
}

// hero
(function(){
  const stage = document.getElementById('heroStage');
  const cv = document.createElement('canvas');
  drawGrid(cv, DATA.hero, 12, COL, null);
  stage.appendChild(cv);
  document.getElementById('heroDim').textContent = DATA.hero[0].length+'×'+DATA.hero.length+' px';
})();

// paleta
(function(){
  const pal = document.getElementById('pal');
  DATA.palette.forEach(p => {
    const d = document.createElement('div');
    d.className = 'sw'; d.style.background = p.hex;
    d.title = p.k+' · '+p.label+' · '+p.hex;
    pal.appendChild(d);
  });
})();

// linhas
const ROWS = [
  ['views', 'Vistas', '4 direções', DATA.views.map(v => ({grid:v.grid, cap:v.label}))],
  ['idle', 'Idle', '(loop)', DATA.idle.map((g,i) => ({grid:g, cap:'quadro '+(i+1)}))],
  ['andar', 'Andar', '(6 quadros)', DATA.andar.map((g,i) => ({grid:g, cap:'quadro '+(i+1)}))],
  ['correr', 'Correr', '(6 quadros)', DATA.correr.map((g,i) => ({grid:g, cap:'quadro '+(i+1)}))],
  ['agachar', 'Agachar / Levantar', '(6 quadros)', DATA.agachar.map((g,i) => ({grid:g, cap:'quadro '+(i+1)}))],
  ['interagir', 'Interagir / Coletar', '(6 quadros)', DATA.interagir.map((g,i) => ({grid:g, cap:'quadro '+(i+1)}))],
];

(function(){
  const root = document.getElementById('rows');
  ROWS.forEach(([key,title,sub,frames]) => {
    const card = document.createElement('section'); card.className = 'rowCard';
    const lab = document.createElement('div'); lab.className = 'rowLabel';
    lab.innerHTML = '<b>'+title+'</b><span>'+sub+'</span><span style="margin-top:6px;color:#6f84aa">'+frames[0].grid[0].length+'×'+frames[0].grid.length+' … '+frames[frames.length-1].grid[0].length+'×'+frames[frames.length-1].grid.length+' px</span>';
    const fr = document.createElement('div'); fr.className = 'frames';
    frames.forEach(f => {
      const box = document.createElement('div'); box.className = 'frame';
      const cv = document.createElement('canvas');
      drawGrid(cv, f.grid, 4, COL, 'rgba(10,16,30,.55)');
      // alinhar todos os quadros pela base (pés no chão)
      const base = document.createElement('div');
      base.style.height = (44*4)+'px'; base.style.display='flex'; base.style.alignItems='flex-end';
      base.appendChild(cv);
      const cap = document.createElement('em'); cap.textContent = f.cap+' · '+f.grid[0].length+'×'+f.grid.length;
      box.append(base, cap); fr.appendChild(box);
    });
    card.append(lab, fr); root.appendChild(card);
  });
})();

// escala de jogo
(function(){
  const row = document.getElementById('scaleRow');
  function item(label, entries, scale){
    const it = document.createElement('div'); it.className = 'scaleItem';
    const st = document.createElement('div'); st.className = 'scaleStage';
    entries.forEach(([grid, col]) => { const cv = document.createElement('canvas'); drawGrid(cv, grid, scale, col, null); st.appendChild(cv); });
    const sp = document.createElement('span'); sp.textContent = label;
    it.append(st, sp); row.appendChild(it);
  }
  item('idle 1×', [[DATA.idle[0], COL]], 1);
  item('corrida 1× (6 quadros)', DATA.correr.map(g => [g, COL]), 1);
  item('agachado 1×', [[DATA.crouchGame, COL]], 1);
  item('idle 2×', [[DATA.idle[0], COL]], 2);
  item('corrida 2×', DATA.correr.slice(1,4).map(g => [g, COL]), 2);
  item('agachado 2×', [[DATA.crouchGame, COL]], 2);
  item('idle 3×', [[DATA.idle[0], COL]], 3);
  item('corrida 3×', [DATA.correr[4]].map(g => [g, COL]), 3);
})();

// antes x novo
(function(){
  const oldBody = document.getElementById('oldBody'), newBody = document.getElementById('newBody');
  function add(parent, grid, col, scale, cap, bg){
    const it = document.createElement('div'); it.className = 'baItem';
    const cv = document.createElement('canvas'); drawGrid(cv, grid, scale, col, bg);
    const sp = document.createElement('span'); sp.textContent = cap;
    it.append(cv, sp); parent.appendChild(it);
  }
  if(OLD && OLD.idle && OLD.idle.length){
    add(oldBody, OLD.idle[0], OLD_COL, 4, 'idle');
    add(oldBody, OLD.run[1], OLD_COL, 4, 'corrida');
    add(oldBody, OLD.front, OLD_COL, 4, 'frente');
    add(oldBody, OLD.back, OLD_COL, 4, 'costas');
  } else {
    oldBody.textContent = 'Sprites atuais não puderam ser lidos.';
  }
  add(newBody, DATA.idle[0], COL, 4, 'idle', 'rgba(10,16,30,.55)');
  add(newBody, DATA.correr[1], COL, 4, 'corrida', 'rgba(10,16,30,.55)');
  add(newBody, DATA.views[0].grid, COL, 4, 'frente', 'rgba(10,16,30,.55)');
  add(newBody, DATA.views[2].grid, COL, 4, 'costas', 'rgba(10,16,30,.55)');
})();
</script>
</body></html>
'''

if __name__ == '__main__':
    build()
