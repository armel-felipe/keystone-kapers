#!/usr/bin/env python3
"""Pipeline determinístico para gerar sprites do ladrão a partir de uma ficha de referência.

Subcomandos:
  detect   --ref IMG --out DIR [--right-panel x0 y0 x1 y1]
  extract  --config DIR/layout.json --out DIR [--no-screenshot]
  validate --sprites DIR/sprites.json
  import   --sprites DIR/sprites.json [--html kk.html] [--version vX.Y.Z] [--dry-run]

Saídas de `extract` em DIR:
  sprites.json  matrizes + paleta + mapeamento para o jogo
  preview.html  folha autocontida para APROVAÇÃO HUMANA (não altera kk.html)
  preview.png   screenshot da prévia (via scripts/screenshot_preview.js)

Dependências: Python 3 com opencv-python (cv2), numpy e Pillow (para a prévia).
Node + Playwright são usados apenas para o screenshot da prévia.
"""
import argparse
import base64
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

KEYS = list('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')
ROW_ORDER = ['views', 'idle', 'walk', 'run', 'crouch', 'interact']
DEFAULT_COUNTS = {'views': 4, 'idle': 6, 'walk': 6, 'run': 6, 'crouch': 6, 'interact': 6}


# ----------------------------------------------------------------------------
# imagem / máscara / componentes
# ----------------------------------------------------------------------------
def load_rgb(path):
    im = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if im is None:
        raise SystemExit(f'ERRO: não consegui abrir a imagem: {path}')
    return im[:, :, ::-1]


def hsv_of(img):
    hsv = cv2.cvtColor(img[:, :, ::-1], cv2.COLOR_BGR2HSV)
    return hsv[:, :, 1], hsv[:, :, 2]


def raw_mask(img, reg, sat_thr=105, val_thr=65, dark_thr=30):
    x0, y0, x1, y1 = [int(v) for v in reg]
    s, v = hsv_of(img)
    return (((s[y0:y1, x0:x1] > sat_thr) & (v[y0:y1, x0:x1] > val_thr)) |
            (v[y0:y1, x0:x1] < dark_thr)).astype(np.uint8)


def fill_holes(comp):
    inv = (1 - comp).astype(np.uint8)
    padded = np.pad(inv, 1, constant_values=1)
    ff = padded.copy()
    m = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, m, (0, 0), 2)
    return (np.pad(comp, 1, constant_values=0) | ((ff == 1).astype(np.uint8)))[1:-1, 1:-1]


def find_sprites(img, reg, opt=None):
    opt = opt or {}
    x0, y0, x1, y1 = [int(v) for v in reg]
    raw = raw_mask(img, reg, opt.get('sat_thr', 105), opt.get('val_thr', 65), opt.get('dark_thr', 30))
    close = int(opt.get('close', 5))
    min_area = int(opt.get('min_area', 250))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close, close))
    closed = cv2.morphologyEx(raw, cv2.MORPH_CLOSE, k)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(closed)
    out = []
    for i in range(1, n):
        x, y, w, h, a = stats[i]
        if a <= min_area or h <= opt.get('min_h', 20) or w <= opt.get('min_w', 8):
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


def connected_components_count(grid):
    H, W = len(grid), len(grid[0])
    seen = [[False] * W for _ in range(H)]
    n = 0
    for y in range(H):
        for x in range(W):
            if grid[y][x] == '.' or seen[y][x]:
                continue
            n += 1
            q = [(x, y)]
            seen[y][x] = True
            while q:
                cx, cy = q.pop()
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and grid[ny][nx] != '.' and not seen[ny][nx]:
                        seen[ny][nx] = True
                        q.append((nx, ny))
    return n


# ----------------------------------------------------------------------------
# DETECT: sugere layout.json + debug_layout.png
# ----------------------------------------------------------------------------
def cmd_detect(args):
    img = load_rgb(args.ref)
    H, W = img.shape[:2]
    outdir = Path(args.out)
    outdir.mkdir(parents=True, exist_ok=True)
    if args.right_panel:
        x0, y0p, x1, y1p = [int(v) for v in args.right_panel]
    else:
        x0, x1 = int(W * 0.42), int(W * 0.982)
        y0p, y1p = 0, H
        print(f'[detect] painel direito assumido: x={x0}..{x1} (ajuste com --right-panel se necessário)')

    s, v = hsv_of(img)
    strong = (((s > 110) & (v > 70)) | (v < 28)).astype(np.uint8)
    sub = strong[:, x0:x1]
    proj = sub.sum(axis=1)
    pw = max(1, x1 - x0)
    border = proj > 0.55 * pw
    for i in np.where(border)[0]:
        border[max(y0p, i - 2):min(y1p, i + 3)] = True
    rows = (proj > 8) & (~border)
    rows[:y0p] = False
    rows[y1p:] = False

    bands = []
    start = None
    for y in range(y0p, y1p):
        if rows[y]:
            if start is None:
                start = y
        elif start is not None:
            if y - start > 24:
                bands.append((start, y))
            start = None
    if start is not None and y1p - start > 24:
        bands.append((start, y1p))

    detected = []
    for (a, b) in bands:
        cols = strong[a:b, x0:x1].sum(axis=0)
        xs = np.where(cols > 0)[0]
        runs = []
        if len(xs):
            st = pr = xs[0]
            for x in xs[1:]:
                if x - pr > 7:
                    runs.append((st + x0, pr + x0 + 1))
                    st = x
                pr = x
            runs.append((st + x0, pr + x0 + 1))
        runs = [r for r in runs if r[1] - r[0] >= 10]
        # recorta y para a área colorida real dos sprites (evita bordas arredondadas do painel)
        ys = np.where(strong[a:b, x0:x1].sum(axis=1) > 8)[0]
        if len(ys) == 0:
            continue
        yy0, yy1 = a + int(ys.min()), a + int(ys.max()) + 1
        detected.append({'band': [int(x0), int(yy0), int(x1), int(yy1)],
                         'count': len(runs),
                         'approx_x': [[int(r[0]), int(r[1])] for r in runs]})

    # nomeação automática: ficha padrão tem 6 faixas (views + 5 animações)
    rows_cfg = {}
    if len(detected) == 6:
        names = ROW_ORDER
        for name, d in zip(names, detected):
            rows_cfg[name] = {'band': d['band'], 'count': d['count']}
    elif len(detected) >= 2:
        print(f'[detect] AVISO: {len(detected)} faixas encontradas (esperado 6). Nomeie/ajuste manualmente no layout.json.')
        idx = 0
        for d in detected:
            if idx == 0 and d['count'] == 4:
                name = 'views'
            else:
                name = ROW_ORDER[1 + (idx - (1 if detected[0]['count'] == 4 else 0))] if (idx - (1 if detected[0]['count'] == 4 else 0)) < 5 else f'row{idx + 1}'
            rows_cfg[name] = {'band': d['band'], 'count': d['count']}
            idx += 1
    else:
        raise SystemExit('[detect] ERRO: não encontrei faixas de sprites; use --right-panel x0 y0 x1 y1 ou escreva o layout manualmente.')

    cfg = {
        'character': args.character,
        'input': os.path.abspath(args.ref),
        'logical_height': 44,
        'ref_height_px': 84,
        'rows': rows_cfg,
        'options': {
            'sat_thr': 105, 'val_thr': 65, 'dark_thr': 30,
            'min_area': 250, 'close': 5, 'palette_size': 32,
            'forbid_midgray_middle': True,
            'crouch_source': 'crouch', 'crouch_frame': 2, 'crouch_target_height': 22,
        },
    }
    layout_path = outdir / 'layout.json'
    layout_path.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding='utf-8')

    # debug visual com retângulos
    dbg = img[:, :, ::-1].copy()
    for name, r in rows_cfg.items():
        x0b, y0b, x1b, y1b = r['band']
        cv2.rectangle(dbg, (x0b, y0b), (x1b, y1b), (0, 220, 0), 2)
        cv2.putText(dbg, f"{name} (n={r['count']})", (x0b + 4, max(16, y0b - 4)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 220, 0), 2, cv2.LINE_AA)
    dbg_path = outdir / 'debug_layout.png'
    cv2.imwrite(str(dbg_path), dbg)

    print(f'[detect] layout salvo em: {layout_path}')
    print(f'[detect] overlay salvo em: {dbg_path}')
    for name, r in rows_cfg.items():
        print(f"  {name:9s} count={r['count']} band={r['band']}")
    expected = [ROW_ORDER[i] for i in range(min(6, len(rows_cfg)))]
    for name in expected:
        if name in rows_cfg and rows_cfg[name]['count'] != DEFAULT_COUNTS[name]:
            print(f"[detect] ATENÇÃO: {name} tem {rows_cfg[name]['count']} sprites; o padrão é {DEFAULT_COUNTS[name]}.")
    print('[detect] PRÓXIMO PASSO: abra debug_layout.png e confira se cada retângulo envolve a linha certa e a contagem bate.')
    print('[detect] Se algo estiver errado, edite layout.json (band=[x0,y0,x1,y1], count) antes de rodar extract.')


# ----------------------------------------------------------------------------
# EXTRAÇÃO + PALETA
# ----------------------------------------------------------------------------
def load_layout(cfg_path):
    p = Path(cfg_path)
    if not p.exists():
        raise SystemExit(f'ERRO: layout não encontrado: {p}')
    cfg = json.loads(p.read_text(encoding='utf-8'))
    # input relativo ao diretório do layout ou ao cwd
    inp = Path(cfg['input'])
    if not inp.is_absolute() and not inp.exists():
        cand = p.parent / inp
        if cand.exists():
            cfg['_input_path'] = str(cand)
        else:
            raise SystemExit(f'ERRO: imagem de entrada não encontrada: {cfg["input"]}')
    else:
        cfg['_input_path'] = str(inp)
    return cfg


def natural_size(box, ref_height_px, logical_height):
    bx0, by0, bx1, by1 = box
    bw, bh = bx1 - bx0, by1 - by0
    H = max(22, min(logical_height, int(round(bh * logical_height / float(ref_height_px)))))
    W = max(12, int(round(H * bw / float(bh))))
    return W, H


def extract_grid(img, sp, W, H, pal_rgb, gray_mask, forbid_midgray=True, alpha_thr=0.36):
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
    all_idx = list(range(len(pal_rgb)))
    clean_idx = [i for i in all_idx if i not in gray_mask]
    grid = []
    for j in range(H):
        allowed = all_idx if (j < 7 or j >= H - 5 or not forbid_midgray) else clean_idx
        if not allowed:
            allowed = all_idx
        row = ''
        for i in range(W):
            if alpha[j, i] < alpha_thr:
                row += '.'
                continue
            d = ((pal_rgb[allowed] - color[j, i]) ** 2).sum(axis=1)
            row += KEYS[allowed[int(d.argmin())]]
        grid.append(row)
    return keep_largest(grid)


def build_palette(samples, K, seed=42):
    K = max(4, min(48, int(K)))
    if len(samples) < K:
        K = max(2, len(samples))
    X = samples.reshape(-1, 3).astype(np.float32)
    if len(X) > 80000:
        rng = np.random.default_rng(seed)
        X = X[rng.choice(len(X), 80000, replace=False)]
    cv2.setRNGSeed(seed)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 45, 1.0)
    _, labels, cent = cv2.kmeans(X, K, None, crit, 5, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.ravel(), minlength=K).astype(float)
    cent = cent.astype(np.float32)
    lum = 0.2126 * cent[:, 0] + 0.7152 * cent[:, 1] + 0.0722 * cent[:, 2]
    order = np.lexsort((cent[:, 2], cent[:, 1], cent[:, 0], lum))
    pal = []
    for pos, idx in enumerate(order):
        r, g, b = [int(round(float(v))) for v in cent[idx]]
        r, g, b = max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b))
        pal.append({'k': KEYS[pos], 'hex': f'#{r:02x}{g:02x}{b:02x}', 'weight': round(float(counts[idx] / counts.sum()), 4)})
    return pal


def gray_palette_indices(pal):
    gray = set()
    for i, p in enumerate(pal):
        hx = p['hex'].lstrip('#')
        r, g, b = int(hx[0:2], 16), int(hx[2:4], 16), int(hx[4:6], 16)
        hsv = cv2.cvtColor(np.uint8([[[b, g, r]]]), cv2.COLOR_BGR2HSV)[0, 0]
        s, v = int(hsv[1]), int(hsv[2])
        if s < 50 and 45 < v < 230:
            gray.add(i)
    return gray


def resample_grid_nearest(grid, W, H):
    sh, sw = len(grid), len(grid[0])
    out = []
    for y in range(H):
        sy = min(sh - 1, int((y + 0.5) * sh / H))
        row = ''
        for x in range(W):
            sx = min(sw - 1, int((x + 0.5) * sw / W))
            row += grid[sy][sx]
        out.append(row)
    return keep_largest(out)


def cmd_extract(args):
    cfg = load_layout(args.config)
    img = load_rgb(cfg['_input_path'])
    opt = dict(cfg.get('options', {}))
    outdir = Path(args.out)
    outdir.mkdir(parents=True, exist_ok=True)

    # 1) localizar sprites por linha
    row_sprites = {}
    for name, r in cfg['rows'].items():
        sprites = find_sprites(img, r['band'], opt)
        want = int(r.get('count', DEFAULT_COUNTS.get(name, len(sprites))))
        if len(sprites) != want:
            raise SystemExit(
                f"ERRO em '{name}': esperados {want} sprites, encontrei {len(sprites)} na banda {r['band']}.\n"
                f"Ajuste band=[x0,y0,x1,y1] em {args.config} e rode de novo (veja imagens em debug_layout.png).")
        if not sprites:
            raise SystemExit(f"ERRO em '{name}': nenhum sprite encontrado.")
        row_sprites[name] = sprites

    # 2) paleta: override do layout ou k-means dos pixels mascarados
    if cfg.get('palette'):
        pal = [{'k': str(p['k']), 'hex': p['hex']} for p in cfg['palette']]
        for i, p in enumerate(pal):
            if len(p['k']) != 1 or p['k'] == '.':
                p['k'] = KEYS[i]
        if len(pal) > len(KEYS):
            raise SystemExit('ERRO: paleta maior que 62 cores.')
    else:
        samples = []
        for sprites in row_sprites.values():
            for sp in sprites:
                x0, y0, x1, y1 = sp['reg']
                m = sp['mask'].astype(bool)
                pix = img[y0:y1, x0:x1][m]
                if len(pix):
                    samples.append(pix)
        if not samples:
            raise SystemExit('ERRO: nenhum pixel de sprite para montar a paleta.')
        allpix = np.concatenate(samples, axis=0)
        K = opt.get('palette_size', 32)
        pal = build_palette(allpix, K)
        pal = [{'k': p['k'], 'hex': p['hex']} for p in pal]
    key_to_idx = {p['k']: i for i, p in enumerate(pal)}
    pal_rgb = np.array([[int(p['hex'][i:i + 2], 16) for i in (1, 3, 5)] for p in pal], dtype=np.float32)
    gray_mask = gray_palette_indices(pal)

    # 3) extrair grades
    rows = {}
    dims = {}
    ref_h = float(cfg.get('ref_height_px', 84))
    logical_h = int(cfg.get('logical_height', 44))
    for name, sprites in row_sprites.items():
        grids, ds = [], []
        for sp in sprites:
            W, H = natural_size(sp['box'], ref_h, logical_h)
            g = extract_grid(img, sp, W, H, pal_rgb, gray_mask, opt.get('forbid_midgray_middle', True))
            grids.append(g)
            ds.append(f'{W}x{H}')
        rows[name] = grids
        dims[name] = ds

    # 4) quadro de agachamento na altura da hitbox (22 px)
    csrc = opt.get('crouch_source', 'crouch')
    cframe = int(opt.get('crouch_frame', 2))
    crouch_game = None
    if csrc in rows and rows[csrc]:
        base = rows[csrc][min(cframe, len(rows[csrc]) - 1)]
        ch = int(opt.get('crouch_target_height', 22))
        cw = max(10, int(round(len(base[0]) * ch / float(len(base)))))
        crouch_game = resample_grid_nearest(base, cw, ch)

    # 5) mapeamento para o jogo (ladrão)
    def pick(row, idx, fallback=None):
        if row in rows and rows[row]:
            return rows[row][min(idx, len(rows[row]) - 1)]
        return fallback

    game = {
        'idle': rows.get('idle'),
        'run': rows.get('run'),
        'travel': pick('walk', 2, pick('run', 2)),
        'board': pick('interact', 3, pick('idle', 0)),
        'crouch': crouch_game,
    }
    data = {
        'character': cfg.get('character', 'ladrao'),
        'version': 1,
        'source': cfg['_input_path'],
        'palette': pal,
        'rows': rows,
        'dimensions': dims,
        'game': game,
    }
    sprites_path = outdir / 'sprites.json'
    sprites_path.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
    (outdir / 'layout.usado.json').write_text(json.dumps({k: v for k, v in cfg.items() if not k.startswith('_')},
                                                          ensure_ascii=False, indent=2), encoding='utf-8')

    # 6) prévia HTML autocontida
    html_path = outdir / 'preview.html'
    html_path.write_text(render_preview_html(data, cfg, outdir), encoding='utf-8')
    print(f'[extract] paleta: {len(pal)} cores | linhas: ' + ', '.join(f'{k}={len(v)}' for k, v in rows.items()))
    for name, ds in dims.items():
        print(f'  {name:9s}: ' + ', '.join(ds))
    print(f'[extract] sprites: {sprites_path}')
    print(f'[extract] preview: {html_path}')

    if not args.no_screenshot:
        shot = Path(__file__).resolve().parent / 'screenshot_preview.js'
        png_path = outdir / 'preview.png'
        r = subprocess.run(['node', str(shot), str(html_path.resolve()), str(png_path.resolve())],
                           cwd=str(Path.cwd()), capture_output=True, text=True)
        if r.returncode != 0:
            print('[extract] AVISO: screenshot da prévia falhou (rode manualmente):')
            print((r.stderr or r.stdout or '').strip()[:800])
        else:
            print(f'[extract] screenshot: {png_path}')
            print((r.stdout or '').strip())
    print('[extract] PARE AQUI. Mostre a preview/screenshot ao humano e peça aprovação explícita ANTES de importar em kk.html.')


# ----------------------------------------------------------------------------
# PRÉVIA (HTML autocontido)
# ----------------------------------------------------------------------------
def render_preview_html(data, cfg, outdir):
    ref_path = cfg['_input_path']
    ref_b64 = base64.b64encode(Path(ref_path).read_bytes()).decode('ascii')
    char = data['character']
    char_title = {'ladrao': 'Ladrão', 'ladrão': 'Ladrão', 'policial': 'Policial', 'policial': 'Policial'}.get(char, char.capitalize())
    rows = data['rows']
    game = data['game']

    views = []
    if 'views' in rows:
        labels = ['Frente', 'Perfil →', 'Costas', '← Perfil']
        for i, g in enumerate(rows['views']):
            views.append({'label': labels[i] if i < len(labels) else f'Vista {i + 1}', 'grid': g})
    row_defs = []
    if views:
        row_defs.append(('views', 'Vistas', f'({len(views)} direções)', views))
    for key, label, sub in [
        ('idle', 'Idle', '(loop)'), ('walk', 'Andar', '(6 quadros)'), ('run', 'Correr', '(6 quadros)'),
        ('crouch', 'Agachar / Levantar', '(6 quadros)'), ('interact', 'Interagir / Coletar', '(6 quadros)')]:
        if key in rows:
            row_defs.append((key, label, sub, [{'label': f'quadro {i + 1}', 'grid': g} for i, g in enumerate(rows[key])]))

    data_js = {
        'character': char_title,
        'palette': [{'k': p['k'], 'hex': p['hex']} for p in data['palette']],
        'hero': (rows.get('idle') or [[".", "."]])[0],
        'rows': [{'key': k, 'title': t, 'sub': s, 'frames': fs} for k, t, s, fs in row_defs],
        'game': {'idle': game.get('idle'), 'run': game.get('run'), 'crouch': game.get('crouch')},
    }
    html = PREVIEW_TEMPLATE
    html = html.replace('__TITLE__', f'{char_title} — prévia fiel à referência (aprovação)')
    html = html.replace('__CHAR__', char_title)
    html = html.replace('__REF_B64__', ref_b64)
    html = html.replace('/*__DATA__*/null', json.dumps(data_js, ensure_ascii=False))
    return html


PREVIEW_TEMPLATE = r'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
<style>
  :root{--bg:#0c1220;--panel:#101827;--panel2:#141e30;--line:#2b3e63;--gold:#f6d564;--blue:#7a92e0;--ink:#e8edf7;--muted:#9fb0cf}
  *{box-sizing:border-box}
  body{margin:0;background:radial-gradient(1200px 500px at 50% -10%,#1a2948,#0c1220 60%);color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
  .wrap{max-width:1420px;margin:0 auto;padding:26px 24px 44px}
  header{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:18px}
  h1{margin:0;font-size:28px;letter-spacing:.2px;color:var(--gold)}
  h1 span{color:var(--ink);font-weight:600}
  .sub{color:var(--muted);font-size:14px;margin-top:6px;max-width:900px;line-height:1.5}
  .badge{border:1px solid #6c5a22;background:#2a2412;color:var(--gold);padding:8px 12px;border-radius:999px;font-size:12.5px;font-weight:700;white-space:nowrap}
  .grid{display:grid;grid-template-columns:350px minmax(0,1fr);gap:20px;align-items:start}
  .grid > *{min-width:0}
  .panel{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:14px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.25)}
  .panel h2{margin:0 0 10px;font-size:15px;color:var(--gold);letter-spacing:.3px;display:flex;align-items:center;justify-content:space-between;gap:10px}
  .panel h2 small{color:var(--muted);font-weight:500;font-size:12px}
  .heroBox{display:flex;flex-direction:column;align-items:center;padding:8px 0 4px}
  .heroStage{position:relative;padding:18px 30px 22px;background:linear-gradient(rgba(122,146,224,.10) 1px,transparent 1px),linear-gradient(90deg,rgba(122,146,224,.10) 1px,transparent 1px),#0d1524;background-size:12px 12px;border:1px solid #243558;border-radius:10px}
  canvas{image-rendering:pixelated;display:block}
  .heroCap{margin-top:9px;color:var(--muted);font-size:12px;text-align:center;line-height:1.45}
  .pal{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
  .sw{width:26px;height:26px;border-radius:5px;border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
  .palNote{color:var(--muted);font-size:11.5px;line-height:1.45;margin:8px 0 0}
  .stack{display:flex;flex-direction:column;gap:14px;min-width:0}
  .rowCard{display:flex;align-items:stretch;gap:14px;background:linear-gradient(180deg,#162236,#101a2c);border:1px solid var(--line);border-radius:12px;padding:10px 14px 10px 12px;overflow:hidden;min-width:0}
  .rowLabel{flex:0 0 128px;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:6px 10px;background:#0d1627;border:1px solid #24365a;border-radius:9px}
  .rowLabel b{font-size:14px;color:var(--ink)} .rowLabel span{font-size:11.5px;color:var(--muted)}
  .frames{display:flex;align-items:flex-end;gap:10px;flex:1;min-width:0;min-height:192px;padding:6px 2px 2px;overflow-x:auto}
  .frame{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px;min-width:78px;flex:1 1 0}
  .frame canvas{background:linear-gradient(180deg,rgba(122,146,224,.10),rgba(122,146,224,.02));border-radius:7px}
  .frame em{font-style:normal;font-size:10.5px;color:var(--muted)}
  .sectionTitle{margin:26px 0 10px;font-size:17px;color:var(--gold);display:flex;align-items:center;gap:10px}
  .sectionTitle:after{content:"";height:1px;flex:1;background:linear-gradient(90deg,var(--line),transparent)}
  .compare{display:grid;grid-template-columns:1fr 1fr;gap:18px}
  .refBox{display:flex;flex-direction:column;align-items:center;gap:8px;margin:0}
  .refBox img{max-width:100%;border-radius:10px;border:1px solid #31476d;box-shadow:0 8px 24px rgba(0,0,0,.3)}
  .refBox figcaption{color:var(--muted);font-size:12px;text-align:center}
  .scaleRow{display:flex;align-items:flex-end;gap:26px;flex-wrap:wrap;padding:14px 16px 10px;background:linear-gradient(180deg,#0e1729 0 78%,#24365a 78% 80%,#0b1220 80%);border-radius:10px;border:1px solid #24365a;min-height:150px}
  .scaleItem{display:flex;flex-direction:column;align-items:center;gap:6px} .scaleItem span{font-size:11px;color:var(--muted)}
  .scaleStage{display:flex;align-items:flex-end;gap:6px;padding-bottom:2px}
  .note{color:var(--muted);font-size:12.5px;line-height:1.55;margin:10px 0 0}
  .okList{margin:8px 0 0;padding-left:18px;color:var(--muted);font-size:12.5px;line-height:1.65} .okList b{color:var(--ink)}
  .approve{margin-top:22px;border:1px solid #6c5a22;background:linear-gradient(90deg,#241f10,#101827);border-radius:12px;padding:14px 18px;display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap}
  .approve b{color:var(--gold)} .approve p{margin:0;color:var(--muted);font-size:12.5px;line-height:1.5;max-width:980px}
  .pill{display:inline-block;padding:2px 7px;border-radius:999px;background:#1b2b48;border:1px solid #31476d;color:var(--blue);font-size:11px;font-weight:700}
  @media(max-width:1080px){.grid{grid-template-columns:1fr}.compare{grid-template-columns:1fr}}
  @media print{body{background:#0c1220}}
</style></head><body>
<div class="wrap">
  <header>
    <div>
      <h1>__CHAR__ <span>— fiel à referência</span></h1>
      <div class="sub">Sprites extraídos, limpos e quantizados diretamente da imagem de referência fornecida. Dimensões por quadro preservam a proporção original (poses mais abertas ficam mais largas; agachamento fica mais baixo), com os pés ancorados no chão.</div>
    </div>
    <div class="badge">PRÉVIA PARA APROVAÇÃO · kk.html não foi alterado</div>
  </header>

  <div class="grid">
    <aside class="stack">
      <section class="panel">
        <h2>Herói <small>idle 0 · <span id="heroDim"></span></small></h2>
        <div class="heroBox">
          <div class="heroStage" id="heroStage"></div>
          <div class="heroCap">Aumentado 12× com pixels nítidos.<br>É o mesmo quadro usado no jogo, sem redesenho manual.</div>
        </div>
      </section>
      <section class="panel">
        <h2>Paleta <small><span id="palCount"></span> cores extraídas</small></h2>
        <div class="pal" id="pal"></div>
        <p class="palNote">Paleta quantizada a partir dos pixels da referência. Cinzas médios ficam restritos a viseira/rosto (topo) e botas (base), evitando manchas cinzas no torso.</p>
      </section>
      <section class="panel">
        <h2>O que conferir <small>antes de aprovar</small></h2>
        <ul class="okList">
          <li><b>Silhueta e proporção:</b> corpo, cabeça, pernas e pés iguais à referência.</li>
          <li><b>Marca registrada do personagem:</b> máscara/boné, camisa listrada, saco, luvas e botas conforme a imagem.</li>
          <li><b>Cores:</b> paleta geral, contornos e sombreamento sem manchas ou pixels órfãos.</li>
          <li><b>Animação:</b> idle, andar, correr, agachar/levantar e interagir/coletar com todos os quadros.</li>
          <li><b>Vistas:</b> frente, perfil, costas e perfil espelhado.</li>
          <li><b>Escala de jogo:</b> legível em 1×, 2× e 3×.</li>
        </ul>
      </section>
    </aside>
    <main class="stack" id="rows"></main>
  </div>

  <h2 class="sectionTitle">Referência fornecida × nova folha</h2>
  <div class="compare">
    <figure class="panel refBox">
      <img src="data:image/png;base64,__REF_B64__" alt="Imagem de referência fornecida">
      <figcaption>Imagem de referência original — o conceito a reproduzir.</figcaption>
    </figure>
    <section class="panel">
      <h2>Próximo passo <small>somente após aprovação explícita</small></h2>
      <p class="note">Esta página é a <b>renderização de aprovação</b>. Se o humano aprovar, rode a importação para aplicar estas matrizes em <code>kk.html</code> (substituindo apenas o sprite do personagem e sua paleta) e depois rode a suíte Playwright + screenshot em jogo.</p>
      <ul class="okList">
        <li>hitboxes e regras existentes permanecem intactas;</li>
        <li>o quadro agachado usado no jogo é reduzido proporcionalmente para <b>22 px</b> de altura;</li>
        <li>pés ancorados no piso e espelhamento horizontal pela direção;</li>
        <li>desenho por matriz de pixels (Canvas 2D), sem PNG/SVG externo no jogo.</li>
      </ul>
      <p class="note"><span class="pill">Prévia isolada</span> &nbsp;Nenhuma linha de <code>kk.html</code> foi modificada nesta etapa.</p>
    </section>
  </div>

  <h2 class="sectionTitle">Leitura em escala de jogo</h2>
  <section class="panel">
    <div class="scaleRow" id="scaleRow"></div>
    <p class="note">1× é o tamanho real dentro do buffer 640×480; 2× e 3× mostram como aparece ampliado na tela.</p>
  </section>

  <div class="approve">
    <p><b>Aprovação pendente.</b> Esta página é uma prévia autocontida. Se aprovar, importe os sprites em <code>kk.html</code>, rode a suíte completa de testes e gere o screenshot em jogo.</p>
    <span class="pill">preview.html</span>
  </div>
</div>
<script>
const DATA = /*__DATA__*/null;
const COL = {}; DATA.palette.forEach(p => COL[p.k] = p.hex);

function drawGrid(canvas, grid, scale, bg){
  const h = grid.length, w = grid[0].length;
  canvas.width = w; canvas.height = h;
  canvas.style.width = (w*scale)+'px'; canvas.style.height = (h*scale)+'px';
  const ctx = canvas.getContext('2d');
  if(bg){ ctx.fillStyle = bg; ctx.fillRect(0,0,w,h); }
  for(let y=0;y<h;y++){
    const row = grid[y];
    for(let x=0;x<w;x++){
      const ch = row[x]; if(ch==='.') continue;
      const c = COL[ch]; if(!c) continue;
      ctx.fillStyle = c; ctx.fillRect(x,y,1,1);
    }
  }
}

(function(){
  const stage = document.getElementById('heroStage');
  const cv = document.createElement('canvas');
  drawGrid(cv, DATA.hero, 12, null);
  stage.appendChild(cv);
  document.getElementById('heroDim').textContent = DATA.hero[0].length+'×'+DATA.hero.length+' px';
  const pal = document.getElementById('pal');
  document.getElementById('palCount').textContent = DATA.palette.length;
  DATA.palette.forEach(p => {
    const d = document.createElement('div'); d.className='sw'; d.style.background=p.hex;
    d.title = p.k+' · '+p.hex; pal.appendChild(d);
  });
})();

(function(){
  const root = document.getElementById('rows');
  DATA.rows.forEach(r => {
    const card = document.createElement('section'); card.className='rowCard';
    const lab = document.createElement('div'); lab.className='rowLabel';
    const first = r.frames[0].grid, last = r.frames[r.frames.length-1].grid;
    lab.innerHTML = '<b>'+r.title+'</b><span>'+r.sub+'</span><span style="margin-top:6px;color:#6f84aa">'+first[0].length+'×'+first.length+' … '+last[0].length+'×'+last.length+' px</span>';
    const fr = document.createElement('div'); fr.className='frames';
    r.frames.forEach(f => {
      const box = document.createElement('div'); box.className='frame';
      const base = document.createElement('div');
      base.style.height=(44*4)+'px'; base.style.display='flex'; base.style.alignItems='flex-end';
      const cv = document.createElement('canvas');
      drawGrid(cv, f.grid, 4, 'rgba(10,16,30,.55)');
      base.appendChild(cv);
      const cap = document.createElement('em'); cap.textContent = f.label+' · '+f.grid[0].length+'×'+f.grid.length;
      box.append(base, cap); fr.appendChild(box);
    });
    card.append(lab, fr); root.appendChild(card);
  });
})();

(function(){
  const row = document.getElementById('scaleRow');
  function item(label, entries, scale){
    const it = document.createElement('div'); it.className='scaleItem';
    const st = document.createElement('div'); st.className='scaleStage';
    entries.forEach(grid => { const cv=document.createElement('canvas'); drawGrid(cv, grid, scale, null); st.appendChild(cv); });
    const sp = document.createElement('span'); sp.textContent=label;
    it.append(st, sp); row.appendChild(it);
  }
  if(DATA.game.idle){
    item('idle 1×', [DATA.game.idle[0]], 1);
    item('idle 2×', [DATA.game.idle[0]], 2);
    item('idle 3×', [DATA.game.idle[0]], 3);
  }
  if(DATA.game.run){
    item('corrida 1× (6 quadros)', DATA.game.run, 1);
    item('corrida 2×', DATA.game.run.slice(1,4), 2);
    item('corrida 3×', [DATA.game.run[4]], 3);
  }
  if(DATA.game.crouch) item('agachado 1×', [DATA.game.crouch], 1);
})();
</script>
</body></html>
'''


# ----------------------------------------------------------------------------
# VALIDATE
# ----------------------------------------------------------------------------
def cmd_validate(args):
    p = Path(args.sprites)
    if not p.exists():
        raise SystemExit(f'ERRO: sprites.json não encontrado: {p}')
    data = json.loads(p.read_text(encoding='utf-8'))
    errs = []
    warns = []
    pal = data.get('palette', [])
    if len(pal) < 4:
        errs.append('paleta tem menos de 4 cores')
    keys = [x['k'] for x in pal]
    if len(set(keys)) != len(keys):
        errs.append('chaves de paleta duplicadas')
    for x in pal:
        if len(x['k']) != 1 or x['k'] == '.' or not re.match(r'^[0-9A-Za-z]$', x['k']):
            errs.append(f'chave de paleta inválida: {x["k"]!r}')
        if not re.match(r'^#[0-9a-fA-F]{6}$', x.get('hex', '')):
            errs.append(f'hex inválido: {x.get("hex")!r}')
    keyset = set(keys)
    rows = data.get('rows', {})
    if 'idle' not in rows or 'run' not in rows:
        errs.append('faltam linhas obrigatórias: idle e run')
    total_frames = 0
    for name, grids in rows.items():
        if not isinstance(grids, list) or not grids:
            errs.append(f'{name}: sem quadros')
            continue
        sizes = set()
        for i, g in enumerate(grids):
            total_frames += 1
            if not g or not g[0]:
                errs.append(f'{name}[{i}]: grade vazia'); continue
            W = len(g[0]); H = len(g)
            if any(len(r) != W for r in g):
                errs.append(f'{name}[{i}]: linhas com larguras diferentes')
            if H < 22 or H > 44:
                errs.append(f'{name}[{i}]: altura {H} fora de 22..44')
            for r in g:
                for ch in r:
                    if ch != '.' and ch not in keyset:
                        errs.append(f'{name}[{i}]: caractere fora da paleta: {ch!r}'); break
                else:
                    continue
                break
            ncomp = connected_components_count(g)
            if ncomp != 1:
                errs.append(f'{name}[{i}]: {ncomp} componentes conexos (esperado 1)')
            solid_rows = [y for y, r in enumerate(g) if any(c != '.' for c in r)]
            if not solid_rows or solid_rows[-1] < H - 2:
                errs.append(f'{name}[{i}]: pés não ancorados (última linha sólida {solid_rows[-1] if solid_rows else None}, altura {H})')
            sizes.add(f'{W}x{H}')
        print(f'  {name:9s}: {len(grids)} quadros | ' + ', '.join(sorted(sizes)))
    g = data.get('game', {})
    if not isinstance(g.get('idle'), list) or len(g.get('idle', [])) < 2:
        errs.append('game.idle deve ser uma lista de quadros (loop)')
    if not isinstance(g.get('run'), list) or len(g.get('run', [])) < 2:
        errs.append('game.run deve ser uma lista de quadros')
    cg = g.get('crouch')
    if cg is not None and len(cg) != 22:
        errs.append(f'game.crouch deve ter 22 px de altura (tem {len(cg)})')
    if not g.get('travel') or not g.get('board'):
        errs.append('game.travel/game.board ausentes')
    if len(pal) < 16:
        warns.append(f'paleta com apenas {len(pal)} cores; confira se não perdeu detalhes')
    print(f'[validate] sprites={data.get("character")} | cores={len(pal)} | quadros={total_frames}')
    for w in warns:
        print('[validate] AVISO:', w)
    if errs:
        print(f'[validate] FALHOU ({len(errs)} erros):')
        for e in errs[:30]:
            print('  -', e)
        raise SystemExit(1)
    print('[validate] OK — sprites prontos para importação (mas só após aprovação humana da prévia).')


# ----------------------------------------------------------------------------
# IMPORT (ladrão)
# ----------------------------------------------------------------------------
def cmd_import(args):
    data = json.loads(Path(args.sprites).read_text(encoding='utf-8'))
    if data.get('character') not in ('ladrao', 'ladrão'):
        raise SystemExit(f"ERRO: este importador é para o ladrão; sprites.character={data.get('character')!r}")
    html_path = Path(args.html)
    if not html_path.exists():
        raise SystemExit(f'ERRO: kk.html não encontrado: {html_path}')
    html = html_path.read_text(encoding='utf-8')

    pal = {p['k']: p['hex'] for p in data['palette']}
    tpal_js = 'const TPAL=' + json.dumps(pal, ensure_ascii=False, separators=(',', ':')) + ';'
    if re.search(r"const TPAL=\{[^;]+\};", html):
        html = re.sub(r"const TPAL=\{[^;]+\};", lambda m: tpal_js, html, count=1)
    else:
        m = re.search(r"const OPAL=\{[^;]+\};", html)
        if m:
            html = html[:m.end()] + '\n' + tpal_js + html[m.end():]
        else:
            m = re.search(r"const CPAL=\{[^;]+\};", html)
            if not m:
                raise SystemExit('ERRO: não achei const OPAL/CPAL em kk.html para inserir TPAL.')
            html = html[:m.end()] + '\n' + tpal_js + html[m.end():]

    rows = data['rows']
    game = data['game']
    thief = {
        'idle': game['idle'],
        'run': game['run'],
        'travel': game['travel'],
        'board': game['board'],
    }
    if game.get('crouch') is not None:
        thief['crouch'] = game['crouch']
    if rows.get('views'):
        thief['front'] = rows['views'][0]
        if len(rows['views']) >= 3:
            thief['back'] = rows['views'][2]
    thief_js = '  thief:{\n' + ',\n'.join('   ' + k + ':' + json.dumps(v, ensure_ascii=False, separators=(',', ':')) for k, v in thief.items()) + ',\n  },'
    si = html.find('const SPR={')
    if si < 0:
        raise SystemExit('ERRO: const SPR={ não encontrado em kk.html.')
    ti = html.find('\n  thief:{', si)
    if ti < 0:
        raise SystemExit('ERRO: bloco thief:{ não encontrado dentro de SPR.')
    end = html.find('\n  },\n};', ti)
    if end < 0:
        raise SystemExit('ERRO: fim do bloco thief:{ não encontrado (esperado "\\n  },\\n};").')
    html = html[:ti] + '\n' + thief_js + html[end + len('\n  },'):]

    # branch do ladrão em drawChar: idle em loop, corrida 6 quadros, paleta TPAL
    ib = html.find('if(isThief){')
    ie = html.find('}else{', ib)
    if ib < 0 or ie < 0:
        raise SystemExit('ERRO: branch if(isThief){...}else{ não encontrado em drawChar.')
    block = html[ib:ie]
    block2 = re.sub(r'g=SPR\.thief\.idle(?:\[[^\]]*\])?;',
                    'g=SPR.thief.idle[Math.floor(artT*4)%SPR.thief.idle.length];', block)
    block2 = re.sub(r'SPR\.thief\.run\[[^\]]*\]',
                    'SPR.thief.run[Math.floor(animT*6)%SPR.thief.run.length]', block2)
    block2 = block2.replace('SPR.thief.idle;', 'SPR.thief.idle[Math.floor(artT*4)%SPR.thief.idle.length];')
    block2 = re.sub(r'drawSpr\(g,x,feetY,flip,1,CPAL\);', 'drawSpr(g,x,feetY,flip,1,TPAL);', block2)
    if 'TPAL' not in block2:
        raise SystemExit('ERRO: não consegui trocar CPAL por TPAL no branch do ladrão.')
    block2 = block2.replace('corrida: 8 quadros (T3)', 'corrida: 6 quadros (sheet aprovado)')
    block2 = block2.replace('espera', 'espera (loop 6 quadros)')
    html = html[:ib] + block2 + html[ie:]

    if args.version:
        if not re.match(r'^v\d+\.\d+\.\d+$', args.version):
            raise SystemExit('ERRO: --version deve ser vX.Y.Z')
        html = re.sub(r"const KK_VERSION='[^']+';", f"const KK_VERSION='{args.version}';", html, count=1)

    if args.dry_run:
        print('[import] DRY-RUN ok: TPAL, SPR.thief (idle/run/travel/board) e drawChar seriam atualizados.')
        print(f'[import] quadros: idle={len(thief["idle"])} run={len(thief["run"])} | cores TPAL={len(pal)}')
        return
    html_path.write_text(html, encoding='utf-8')
    print(f'[import] {html_path} atualizado: TPAL ({len(pal)} cores), SPR.thief e drawChar do ladrão.')
    if args.version:
        print(f'[import] versão: {args.version}')
    print('[import] PRÓXIMO PASSO: rodar a suíte Playwright + screenshot em jogo e conferir visualmente.')


# ----------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser(description='Pipeline de sprites a partir de ficha de referência (Keystone Kapers).')
    sub = ap.add_subparsers(dest='cmd', required=True)

    d = sub.add_parser('detect', help='detecta faixas/contagens e sugere layout.json + debug_layout.png')
    d.add_argument('--ref', required=True)
    d.add_argument('--out', required=True)
    d.add_argument('--character', default='ladrao')
    d.add_argument('--right-panel', nargs=4, metavar=('X0', 'Y0', 'X1', 'Y1'))
    d.set_defaults(func=cmd_detect)

    e = sub.add_parser('extract', help='extrai sprites, monta paleta e gera preview.html/png')
    e.add_argument('--config', required=True, help='caminho do layout.json')
    e.add_argument('--out', required=True)
    e.add_argument('--no-screenshot', action='store_true')
    e.set_defaults(func=cmd_extract)

    v = sub.add_parser('validate', help='valida sprites.json (tamanhos, paleta, componentes, pés)')
    v.add_argument('--sprites', required=True)
    v.set_defaults(func=cmd_validate)

    i = sub.add_parser('import', help='aplica sprites.json aprovado em kk.html (somente ladrão)')
    i.add_argument('--sprites', required=True)
    i.add_argument('--html', default='kk.html')
    i.add_argument('--version', default=None)
    i.add_argument('--dry-run', action='store_true')
    i.set_defaults(func=cmd_import)

    args = ap.parse_args()
    args.func(args)


if __name__ == '__main__':
    main()
