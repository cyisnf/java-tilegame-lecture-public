/* 講義資料のデモ。
   ゲームの動作はサンプルコード（code/TileBasedGameAnimation2.java など）と同じ規則で再現しています。 */
(function () {
  "use strict";

  var IMAGE_BASE = "code/";
  var reducedMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, className, onClick) {
    var node = el("button", className, label);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  }

  function loadImage(name) {
    var image = new Image();
    image.src = IMAGE_BASE + name;
    return image;
  }

  /* 織姫のダンス: girlMotion の値と切り替える画像の対応（サンプルと同じ） */
  var DANCE_STEPS = [
    [0, 1], [18, 2], [60, 1], [66, 2], [72, 1], [78, 2], [84, 1], [102, 2]
  ];
  var DANCE_LENGTH = 120;

  function poseAt(frame) {
    var pose = 2;
    DANCE_STEPS.forEach(function (step) {
      if (frame >= step[0]) pose = step[1];
    });
    return pose;
  }

  /* ---------- トロフィー（サンプルの Trophy クラスを移植） ---------- */
  var TROPHY_XX = [5, 20, 30, 35, 30, 15, 30, 10, 15, 20];
  var TROPHY_YY = [-60, -55, -40, -30, -20, -10, -25, 25, 35, 50];
  var TROPHY_DELTA = Math.PI / 5;

  /* コンストラクタと同じ手順で、10本の輪郭の点 x[i][j], y[i][j], z[i][j] を作ります */
  function buildTrophyPoints() {
    var x = [], y = [], z = [], i, j;
    for (i = 0; i < 10; i++) { x[i] = []; y[i] = []; z[i] = []; }
    for (j = 0; j < 10; j++) { x[0][j] = TROPHY_XX[j]; y[0][j] = TROPHY_YY[j]; z[0][j] = 0; }
    for (i = 0; i < 9; i++) {
      for (j = 0; j < 10; j++) {
        x[i + 1][j] = x[i][j] * Math.cos(TROPHY_DELTA) + z[i][j] * Math.sin(TROPHY_DELTA);
        y[i + 1][j] = y[i][j];
        z[i + 1][j] = -x[i][j] * Math.sin(TROPHY_DELTA) + z[i][j] * Math.cos(TROPHY_DELTA);
      }
    }
    return { x: x, y: y, z: z };
  }

  /* rotate メソッドと同じ計算です */
  function rotateTrophyPoints(p, alpha, beta, gamma) {
    var ca = Math.cos(alpha), sa = Math.sin(alpha);
    var cb = Math.cos(beta), sb = Math.sin(beta);
    var cg = Math.cos(gamma), sg = Math.sin(gamma);
    for (var a = 0; a < 10; a++) {
      for (var b = 0; b < 10; b++) {
        var x1 = p.x[a][b], y1 = p.y[a][b], z1 = p.z[a][b];
        var x2 = x1, y2 = y1 * ca - z1 * sa, z2 = y1 * sa + z1 * ca;
        var x3 = x2 * cb + z2 * sb, y3 = y2;
        p.x[a][b] = x3 * cg - y3 * sg;
        p.y[a][b] = x3 * sg + y3 * cg;
        p.z[a][b] = -x2 * sb + z2 * cb;
      }
    }
  }

  /* draw メソッドと同じく、奥行き z を無視して x と y だけで線を引きます。
     o.count 本目までの輪郭だけを描き、横の線・縦の線はそれぞれ切り替えられます */
  function drawTrophyWire(ctx, p, o) {
    var count = o.count === undefined ? 10 : o.count;
    var s = o.scale;
    function px(i, j) { return p.x[i][j] * s + o.ox; }
    function py(i, j) { return p.y[i][j] * s + o.oy; }
    ctx.strokeStyle = o.color || "#ffff00";
    ctx.lineWidth = o.lineWidth || 1;
    ctx.beginPath();
    for (var a = 0; a < count; a++) {
      var next = (a + 1) % 10;
      for (var b = 0; b < 10; b++) {
        if (o.horizontal !== false && (count === 10 || a + 1 < count)) {
          ctx.moveTo(px(a, b), py(a, b));
          ctx.lineTo(px(next, b), py(next, b));
        }
        if (o.vertical !== false && b < 9) {
          ctx.moveTo(px(a, b), py(a, b));
          ctx.lineTo(px(a, b + 1), py(a, b + 1));
        }
      }
    }
    ctx.stroke();
  }

  function createTrophy() {
    var p = buildTrophyPoints(), angle = Math.PI / 90;
    return {
      rotate: function () { rotateTrophyPoints(p, angle, angle, angle); },
      draw: function (ctx, ox, oy) {
        drawTrophyWire(ctx, p, { scale: 1 / 3, ox: ox, oy: oy, lineWidth: 0.5 });
      }
    };
  }

  /* ---------- タイルマップのデモ ---------- */
  var INITIAL_MAP = ["T    G", "BLB BB", " L    ", "BLBLB ", " LML  ", "BBBBBB"];
  var MX = 6, MY = 6, TILE = 40;

  var BLOCK_RECTS = [[0, 0, 26, 10], [32, 0, 8, 10], [0, 15, 10, 10],
    [16, 15, 24, 10], [0, 30, 18, 10], [24, 30, 16, 10]];
  var LADDER_RECTS = [[4, 0, 4, 40], [32, 0, 4, 40], [8, 8, 24, 4], [8, 28, 24, 4]];

  function initTileDemo(root) {
    var compact = root.hasAttribute("data-compact");
    var smooth = root.hasAttribute("data-smooth") && !reducedMotion;
    /* 2章・3章用：トロフィーは回転せず、取得もしない（アニメーションを加える前の状態） */
    var fixedTrophy = root.hasAttribute("data-fixed-trophy");
    /* 8章の制限時間（秒）。data-time-limit="30" のように指定します */
    var timeLimit = Number(root.getAttribute("data-time-limit")) || 0;
    var startTime, remaining, gameover, boySize;
    var drawX, drawY, falling, fallSpeed, pendingItem, lastFrame = 0;
    var images = {
      boy: loadImage("hikoboshi.gif"),
      girl1: loadImage("orihime01.gif"),
      girl2: loadImage("orihime02.gif")
    };
    var map, boyX, boyY, girlX, girlY, trophyX, trophyY, hasTrophy, girlMotion, girlPose;
    var trophy = createTrophy();

    root.classList.add("demo", "tile-demo");
    if (compact) root.classList.add("is-compact");

    var stage = el("div", "tile-demo-stage");
    var canvas = el("canvas");
    canvas.width = TILE * MX * 2;
    canvas.height = TILE * MY * 2;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.setAttribute("aria-label",
      "タイルマップのゲーム画面。矢印キーで彦星を動かせます。");
    stage.appendChild(canvas);

    var pad = el("div", "tile-demo-pad");
    pad.appendChild(button("▲", "pad-up", function () { press(1); }));
    pad.appendChild(button("◀", "pad-left", function () { press(2); }));
    pad.appendChild(button("▼", "pad-down", function () { press(3); }));
    pad.appendChild(button("▶", "pad-right", function () { press(0); }));
    pad.appendChild(button("最初に戻す", "pad-reset", function () { reset(); canvas.focus(); }));
    pad.children[0].setAttribute("aria-label", "上へ移動");
    pad.children[1].setAttribute("aria-label", "左へ移動");
    pad.children[2].setAttribute("aria-label", "下へ移動");
    pad.children[3].setAttribute("aria-label", "右へ移動");
    stage.appendChild(pad);
    root.appendChild(stage);

    var log = el("p", "tile-demo-log");
    log.setAttribute("aria-live", "polite");

    var cells = [];
    var readout;
    if (compact) {
      stage.appendChild(log);
    } else {
      var side = el("div", "tile-demo-side");
      var table = el("table", "tile-demo-grid");
      var caption = el("caption", "visually-hidden", "配列 map の内容");
      table.appendChild(caption);
      var head = el("tr");
      head.appendChild(el("th", "", "y\\x"));
      for (var hx = 0; hx <= MX + 1; hx++) head.appendChild(el("th", "", String(hx)));
      table.appendChild(head);
      for (var y = 0; y <= MY + 1; y++) {
        var row = el("tr");
        row.appendChild(el("th", "", String(y)));
        cells[y] = [];
        for (var x = 0; x <= MX + 1; x++) {
          var cell = el("td");
          cells[y][x] = cell;
          row.appendChild(cell);
        }
        table.appendChild(row);
      }
      side.appendChild(table);
      readout = el("p", "demo-readout");
      side.appendChild(readout);
      side.appendChild(log);
      root.appendChild(side);
    }

    var ctx = canvas.getContext("2d");

    function reset() {
      map = [];
      for (var y = 0; y <= MY + 1; y++) {
        map[y] = [];
        for (var x = 0; x <= MX + 1; x++) {
          if (y === 0 || y === MY + 1 || x === 0 || x === MX + 1) {
            map[y][x] = "B";
          } else {
            map[y][x] = INITIAL_MAP[y - 1].charAt(x - 1);
            if (map[y][x] === "M") { boyX = x; boyY = y; }
            if (map[y][x] === "G") { girlX = x; girlY = y; }
            if (map[y][x] === "T") { trophyX = x; trophyY = y; }
          }
        }
      }
      drawX = (boyX - 1) * TILE + 11;
      drawY = (boyY - 1) * TILE;
      falling = false;
      fallSpeed = 0;
      pendingItem = false;
      hasTrophy = false;
      girlMotion = 0;
      girlPose = 1;
      startTime = 0;
      remaining = timeLimit;
      gameover = false;
      boySize = 39;
      log.textContent = timeLimit
        ? "矢印キーで彦星を動かしてください。動かすと" + timeLimit + "秒の制限時間が始まります。"
        : "矢印キーで彦星を動かしてください。";
      updateSide();
      draw();
    }

    function show(x) { return x === " " ? "空白" : "'" + x + "'"; }

    /* サンプルの boyMove と同じ判定を行い、結果を文章で表示します */
    function boyMove(dir) {
      var dx = 0, dy = 0;
      if (dir === 0) dx = 1;
      if (dir === 1) dy = -1;
      if (dir === 2) dx = -1;
      if (dir === 3) dy = 1;

      var targetX = boyX + dx, targetY = boyY + dy;
      if (map[targetY][targetX] === "B") {
        return "map[" + targetY + "][" + targetX + "] は 'B' なので移動しません。";
      }
      boyX = targetX;
      boyY = targetY;
      var message = "map[" + boyY + "][" + boyX + "] へ移動しました。";

      var fell = false;
      while (map[boyY][boyX] === " " && map[boyY + 1][boyX] === " ") {
        boyY += 1;
        fell = true;
      }
      if (fell) message = "足元が空白なので map[" + boyY + "][" + boyX + "] まで落ちました。";
      falling = fell;

      if (map[boyY][boyX] === "T" && !hasTrophy && !fixedTrophy) {
        if (smooth) {
          pendingItem = true;
        } else {
          hasTrophy = true;
          message = "トロフィーを取りました。織姫が踊り始めます。";
        }
      }
      return message;
    }

    function targetX() { return (boyX - 1) * TILE + 11; }
    function targetY() { return (boyY - 1) * TILE; }
    function isMoving() { return drawX !== targetX() || drawY !== targetY(); }

    function approach(current, target, step) {
      if (Math.abs(target - current) <= step) return target;
      return current + Math.sign(target - current) * step;
    }

    /* サンプル TileBasedGameAnimation4.java の updateBoyPosition と同じ計算です */
    function updatePosition(dt) {
      if (!isMoving()) return;
      if (drawX !== targetX()) {
        drawX = approach(drawX, targetX(), 160 * dt);
      } else if (falling) {
        fallSpeed += 1200 * dt;
        drawY = approach(drawY, targetY(), fallSpeed * dt);
      } else {
        drawY = approach(drawY, targetY(), 160 * dt);
      }
      if (!isMoving()) {
        falling = false;
        fallSpeed = 0;
        if (pendingItem && !gameover) {
          pendingItem = false;
          hasTrophy = true;
          log.textContent = "トロフィーを取りました。織姫が踊り始めます。";
        }
      }
      updateReadout();
    }

    /* サンプル TileBasedGameAnimation3.java の displayTime と同じ判定です */
    function updateTime(now) {
      if (!timeLimit || !startTime || hasTrophy || gameover) return;
      remaining = Math.max(timeLimit - Math.floor((now - startTime) / 1000), 0);
      if (remaining === 0) {
        gameover = true;
        if (reducedMotion) boySize = -5;
        log.textContent = "時間切れです。「最初に戻す」で再挑戦できます。";
      }
    }

    function press(dir) {
      if (gameover) return; // ゲームオーバー後は操作できない
      if (smooth && isMoving()) return;
      if (timeLimit && !startTime) startTime = performance.now();
      log.textContent = boyMove(dir);
      updateSide();
      draw();
    }

    function updateSide() {
      if (compact) return;
      for (var y = 0; y <= MY + 1; y++) {
        for (var x = 0; x <= MX + 1; x++) {
          var value = map[y][x];
          var outer = y === 0 || y === MY + 1 || x === 0 || x === MX + 1;
          var name = "";
          if (outer) name = "is-outer";
          else if (value === "B") name = "is-wall";
          else if (value === "L") name = "is-ladder";
          if (x === boyX && y === boyY) name = "is-boy";
          cells[y][x].className = name;
          cells[y][x].textContent = value === " " ? "" : value;
        }
      }
      updateReadout();
    }

    function updateReadout() {
      if (compact) return;
      if (smooth) {
        readout.textContent = "判定: boyX = " + boyX + ", boyY = " + boyY +
          "　表示: drawX = " + Math.round(drawX + 60) + ", drawY = " + Math.round(drawY + 60);
        return;
      }
      readout.textContent = "boyX = " + boyX + ", boyY = " + boyY +
        "　今の場所: " + show(map[boyY][boyX]) +
        "　足元: " + show(map[boyY + 1][boyX]);
    }

    function rects(list, color, px, py) {
      ctx.fillStyle = color;
      list.forEach(function (r) { ctx.fillRect(px + r[0], py + r[1], r[2], r[3]); });
    }

    function draw() {
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, TILE * MX, TILE * MY);

      for (var y = 1; y <= MY; y++) {
        for (var x = 1; x <= MX; x++) {
          var px = (x - 1) * TILE, py = (y - 1) * TILE;
          if (map[y][x] === "B") rects(BLOCK_RECTS, "#008000", px, py);
          if (map[y][x] === "L") rects(LADDER_RECTS, "#00ffff", px, py);
        }
      }
      if (!hasTrophy) {
        trophy.draw(ctx, (trophyX - 1) * TILE + 20, (trophyY - 1) * TILE + 20);
      }
      var girl = girlPose === 1 ? images.girl1 : images.girl2;
      if (girl.complete && girl.naturalWidth) {
        ctx.drawImage(girl, (girlX - 1) * TILE + 11, (girlY - 1) * TILE);
      }
      drawBoy(smooth ? drawX : targetX(), smooth ? drawY : targetY());
      if (timeLimit) drawTime();
    }

    /* ゲームオーバー後は彦星を少しずつ小さくし、×印を出して消します */
    function drawBoy(bx, by) {
      if (boySize >= 39) {
        if (images.boy.complete && images.boy.naturalWidth) ctx.drawImage(images.boy, bx, by);
      } else if (boySize > 0) {
        if (images.boy.complete && images.boy.naturalWidth) {
          ctx.drawImage(images.boy, bx + (10 - boySize / 4), by + (20 - boySize / 2),
            boySize / 2, boySize);
        }
      } else {
        var xx = bx + 10, yy = by + 20, s = Math.max(boySize, -5);
        ctx.strokeStyle = "#00ffff";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(xx + s, yy + s); ctx.lineTo(xx - s, yy - s);
        ctx.moveTo(xx - s, yy + s); ctx.lineTo(xx + s, yy - s);
        ctx.stroke();
      }
    }

    function drawTime() {
      var label = "Time: " + remaining, color = "#ffa500";
      if (hasTrophy) { label = "Clear!"; color = "#ffff00"; }
      else if (gameover) { label = "Game Over"; color = "#ff0000"; }
      ctx.font = "18px Serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = color;
      ctx.fillText(label, 52, 26);
    }

    canvas.addEventListener("keydown", function (event) {
      var keys = { ArrowRight: 0, ArrowUp: 1, ArrowLeft: 2, ArrowDown: 3 };
      if (keys[event.key] === undefined) return;
      event.preventDefault();
      press(keys[event.key]);
    });
    canvas.addEventListener("click", function () { canvas.focus(); });

    Object.keys(images).forEach(function (key) {
      images[key].addEventListener("load", draw);
    });

    reset();

    if (!reducedMotion || timeLimit) {
      (function loop(now) {
        if (now) updateTime(now);
        if (!reducedMotion) {
          if (smooth && now) {
            if (lastFrame) updatePosition(Math.min((now - lastFrame) / 1000, 0.05));
            lastFrame = now;
          }
          if (!fixedTrophy) trophy.rotate();
          if (hasTrophy) {
            girlMotion = (girlMotion + 1) % DANCE_LENGTH;
            girlPose = poseAt(girlMotion);
          }
          if (gameover && boySize >= -5) boySize -= 0.25;
        }
        draw();
        window.requestAnimationFrame(loop);
      })();
    }
  }

  /* ---------- 織姫のダンスのデモ ---------- */
  function initDanceDemo(root) {
    var frame = 0, playing = false, last = 0, acc = 0;
    var images = { 1: IMAGE_BASE + "orihime01.gif", 2: IMAGE_BASE + "orihime02.gif" };

    root.classList.add("demo", "dance-demo");
    var body = el("div", "dance-demo-body");
    var sprite = el("img", "dance-sprite");
    sprite.alt = "踊る織姫";
    sprite.src = images[1];
    body.appendChild(sprite);

    var side = el("div");
    var legend = el("p", "dance-legend");
    legend.innerHTML = '<b class="key-1">水色</b>は orihime01.gif、<b class="key-2">桃色</b>は orihime02.gif を表示する区間です。';
    side.appendChild(legend);

    var track = el("div", "dance-track");
    DANCE_STEPS.forEach(function (step, index) {
      var next = index + 1 < DANCE_STEPS.length ? DANCE_STEPS[index + 1][0] : DANCE_LENGTH;
      var part = el("span", "pose-" + step[1]);
      part.style.width = ((next - step[0]) / DANCE_LENGTH * 100) + "%";
      track.appendChild(part);
    });
    var head = el("i");
    track.appendChild(head);
    side.appendChild(track);

    var range = el("input");
    range.type = "range";
    range.min = 0;
    range.max = DANCE_LENGTH - 1;
    range.value = 0;
    range.setAttribute("aria-label", "girlMotion の値");
    range.addEventListener("input", function () {
      setPlaying(false);
      frame = Number(range.value);
      render();
    });
    side.appendChild(range);

    var readout = el("p", "demo-readout");
    side.appendChild(readout);
    body.appendChild(side);
    root.appendChild(body);

    var toggle = button("再生する", "is-primary", function () { setPlaying(!playing); });
    toggle.style.marginTop = "0.9rem";
    root.appendChild(toggle);

    function setPlaying(next) {
      playing = next;
      toggle.textContent = playing ? "停止する" : "再生する";
      if (playing) {
        last = 0;
        acc = 0;
        window.requestAnimationFrame(tick);
      }
    }

    function tick(now) {
      if (!playing) return;
      if (last) acc += now - last;
      last = now;
      while (acc >= 1000 / 60) {
        frame = (frame + 1) % DANCE_LENGTH;
        acc -= 1000 / 60;
      }
      render();
      window.requestAnimationFrame(tick);
    }

    function render() {
      var pose = poseAt(frame);
      var src = images[pose];
      if (sprite.getAttribute("src") !== src) sprite.setAttribute("src", src);
      head.style.left = (frame / DANCE_LENGTH * 100) + "%";
      range.value = frame;
      readout.textContent = "girlMotion = " + frame + "　表示中: orihime0" + pose + ".gif";
    }

    render();
  }

  /* ---------- トロフィーの段階ごとのデモ（trophy.qmd） ----------
     data-trophy-demo の値で段階を選びます。
     profile: 輪郭の点 / lathe: 輪郭を回して立体を作る / lines: 点を線で結ぶ / rotate: 回転させる */
  var PINK = "#ef7fb0", MUTED = "#aab4d8", CYAN = "#5fe3f0";

  function makeView(width, height, caption, label) {
    var figure = el("figure", "trophy-demo-view");
    var canvas = el("canvas");
    var ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", label);
    figure.appendChild(canvas);
    if (caption) figure.appendChild(el("figcaption", "", caption));
    var ctx = canvas.getContext("2d");
    return {
      figure: figure,
      ctx: ctx,
      width: width,
      height: height,
      /* 論理座標（width × height）で描けるように変換を戻してから、背景を塗ります */
      clear: function (zoom) {
        ctx.setTransform(ratio * (zoom || 1), 0, 0, ratio * (zoom || 1), 0, 0);
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, width, height);
        ctx.setLineDash([]);
      }
    };
  }

  function rangeControl(labelText, min, max, value, onInput) {
    var wrap = el("label", "trophy-demo-range");
    var head = el("span", "trophy-demo-range-head");
    var name = el("span", "", labelText);
    var out = el("output");
    head.appendChild(name);
    head.appendChild(out);
    var input = el("input");
    input.type = "range";
    input.min = min;
    input.max = max;
    input.step = 1;
    input.value = value;
    input.addEventListener("input", function () { onInput(Number(input.value)); });
    wrap.appendChild(head);
    wrap.appendChild(input);
    return { node: wrap, input: input, output: out };
  }

  function checkControl(labelText, checked, onChange) {
    var wrap = el("label", "trophy-demo-check");
    var input = el("input");
    input.type = "checkbox";
    input.checked = checked;
    input.addEventListener("change", function () { onChange(input.checked); });
    wrap.appendChild(input);
    wrap.appendChild(el("span", "", labelText));
    return { node: wrap, input: input };
  }

  function text(ctx, value, x, y, color, align) {
    ctx.fillStyle = color || MUTED;
    ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function dashedLine(ctx, x1, y1, x2, y2, color) {
    ctx.save();
    ctx.strokeStyle = color || "rgba(170, 180, 216, 0.55)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function dot(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /* 正面から見た図の軸（x は右向き、y は下向きが正） */
  function frontAxes(v, ox, oy) {
    var ctx = v.ctx;
    dashedLine(ctx, ox, 6, ox, v.height - 6);
    dashedLine(ctx, 6, oy, v.width - 6, oy, "rgba(170, 180, 216, 0.3)");
    text(ctx, "x →", v.width - 8, oy - 10, MUTED, "right");
    text(ctx, "y ↓", ox + 6, v.height - 12);
  }

  function initTrophyDemo(root) {
    var mode = root.getAttribute("data-trophy-demo");
    root.classList.add("demo", "trophy-demo");
    var views = el("div", "trophy-demo-views");
    var controls = el("div", "trophy-demo-controls");
    var readout = el("p", "demo-readout");
    readout.setAttribute("aria-live", "polite");
    root.appendChild(views);
    root.appendChild(controls);

    if (mode === "profile") initProfile();
    else if (mode === "lathe") initLathe();
    else if (mode === "lines") initLines();
    else if (mode === "rotate") initRotate();

    /* 1. 輪郭の点 */
    function initProfile() {
      var S = 1.9, OX = 130, OY = 126;
      var view = makeView(260, 240, "0本目の輪郭（右半分）",
        "トロフィーの右半分の輪郭を表す10個の点");
      views.appendChild(view.figure);
      var selected = 3;
      var range = rangeControl("点の番号 j", 0, 9, selected, function (value) {
        selected = value;
        render();
      });
      controls.appendChild(range.node);
      controls.appendChild(readout);

      function render() {
        var ctx = view.ctx;
        view.clear();
        frontAxes(view, OX, OY);
        text(ctx, "中心軸", OX - 6, 12, MUTED, "right");

        /* 回転で作られる左半分（参考） */
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 0, 0.25)";
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        TROPHY_XX.forEach(function (value, j) {
          var x = OX - value * S, y = OY + TROPHY_YY[j] * S;
          if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = "#ffff00";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        TROPHY_XX.forEach(function (value, j) {
          var x = OX + value * S, y = OY + TROPHY_YY[j] * S;
          if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();

        var sx = OX + TROPHY_XX[selected] * S, sy = OY + TROPHY_YY[selected] * S;
        dashedLine(ctx, OX, sy, sx, sy, PINK);
        dashedLine(ctx, sx, OY, sx, sy, CYAN);

        TROPHY_XX.forEach(function (value, j) {
          var x = OX + value * S, y = OY + TROPHY_YY[j] * S;
          var on = j === selected;
          dot(ctx, x, y, on ? 5 : 3, on ? PINK : "#fff");
          text(ctx, String(j), x + 8, y, on ? PINK : MUTED);
        });
        range.output.textContent = String(selected);
        var yy = TROPHY_YY[selected];
        readout.textContent = "xx[" + selected + "] = " + TROPHY_XX[selected] +
          "（中心軸から右へ " + TROPHY_XX[selected] + "）\n" +
          "yy[" + selected + "] = " + yy + "（y = 0 から" + (yy < 0 ? "上へ " + (-yy) : "下へ " + yy) + "）";
      }
      render();
    }

    /* 2. 輪郭を縦の軸の周りに回して立体を作る */
    function initLathe() {
      root.classList.add("is-wide");
      var p = buildTrophyPoints();
      var front = makeView(220, 220, "正面から（x と y）：draw で描かれる見え方",
        "正面から見た輪郭。奥行き z は無視されます");
      var top = makeView(220, 220, "真上から（x と z）",
        "真上から見た輪郭。36度ずつ回っています");
      views.appendChild(front.figure);
      views.appendChild(top.figure);
      var count = 1, timer = null;
      var range = rangeControl("作った輪郭の本数", 1, 10, count, function (value) {
        stop();
        count = value;
        render();
      });
      var play = button("順に作る", "is-primary", function () {
        if (timer) { stop(); return; }
        if (count >= 10) count = 1;
        render();
        play.textContent = "停止する";
        timer = window.setInterval(function () {
          count += 1;
          render();
          if (count >= 10) stop();
        }, 600);
      });
      var buttons = el("div", "trophy-demo-buttons");
      buttons.appendChild(play);
      controls.appendChild(range.node);
      controls.appendChild(buttons);
      controls.appendChild(readout);

      function stop() {
        if (timer) window.clearInterval(timer);
        timer = null;
        play.textContent = "順に作る";
      }

      function render() {
        var newest = count - 1, i, j;
        /* 正面 */
        var S = 1.6, OX = 110, OY = 118, ctx = front.ctx;
        front.clear();
        frontAxes(front, OX, OY);
        drawTrophyWire(ctx, p, { scale: S, ox: OX, oy: OY, count: newest, horizontal: false });
        for (i = 0; i < newest; i++) {
          for (j = 0; j < 10; j++) dot(ctx, p.x[i][j] * S + OX, p.y[i][j] * S + OY, 1.6, "#fff");
        }
        for (j = 0; j < 9; j++) {
          ctx.strokeStyle = PINK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x[newest][j] * S + OX, p.y[newest][j] * S + OY);
          ctx.lineTo(p.x[newest][j + 1] * S + OX, p.y[newest][j + 1] * S + OY);
          ctx.stroke();
        }
        for (j = 0; j < 10; j++) dot(ctx, p.x[newest][j] * S + OX, p.y[newest][j] * S + OY, 2.4, PINK);

        /* 真上 */
        var T = 2.6, C = 110;
        ctx = top.ctx;
        top.clear();
        dashedLine(ctx, 6, C, top.width - 6, C);
        dashedLine(ctx, C, 6, C, top.height - 6);
        text(ctx, "x →", top.width - 8, C - 10, MUTED, "right");
        text(ctx, "z ↓", C + 6, top.height - 12);
        ctx.strokeStyle = "rgba(255, 255, 0, 0.18)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(C, C, 35 * T, 0, Math.PI * 2);
        ctx.stroke();
        for (i = 0; i < count; i++) {
          var on = i === newest;
          ctx.strokeStyle = on ? PINK : "rgba(255, 255, 0, 0.7)";
          ctx.lineWidth = on ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(C, C);
          ctx.lineTo(p.x[i][3] * T + C, p.z[i][3] * T + C);
          ctx.stroke();
          for (j = 0; j < 10; j++) {
            dot(ctx, p.x[i][j] * T + C, p.z[i][j] * T + C, on ? 2.4 : 1.6, on ? PINK : "#fff");
          }
          text(ctx, String(i), p.x[i][3] * T * 1.14 + C, p.z[i][3] * T * 1.14 + C,
            on ? PINK : MUTED, "center");
        }
        if (newest > 0) {
          ctx.strokeStyle = CYAN;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(C, C, 22, 0, -TROPHY_DELTA * newest, true);
          ctx.stroke();
        }

        range.input.value = count;
        range.output.textContent = count + " 本";
        readout.textContent = newest === 0
          ? "i = 0：xx と yy をそのまま使った輪郭（z = 0）"
          : "i = " + newest + "：0本目の輪郭を y 軸の周りに 36° × " + newest +
            " = " + (36 * newest) + "° 回した輪郭";
      }
      render();
    }

    /* 3. 点を線で結ぶ */
    function initLines() {
      var p = buildTrophyPoints();
      var S = 1.9, OX = 130, OY = 126;
      var big = makeView(260, 240, "正面から見た図",
        "10本の輪郭の点を、横の線と縦の線で結んだトロフィー");
      views.appendChild(big.figure);
      var show = { horizontal: true, vertical: true, dots: false };
      var checks = el("div", "trophy-demo-checks");
      checks.appendChild(checkControl("横の線（輪郭どうしを結ぶ）", true, function (on) { show.horizontal = on; render(); }).node);
      checks.appendChild(checkControl("縦の線（1本の輪郭に沿う）", true, function (on) { show.vertical = on; render(); }).node);
      checks.appendChild(checkControl("点を表示する", false, function (on) { show.dots = on; render(); }).node);
      controls.appendChild(checks);
      controls.appendChild(readout);

      function render() {
        var ctx = big.ctx;
        big.clear();
        frontAxes(big, OX, OY);
        if (show.horizontal) {
          drawTrophyWire(ctx, p, { scale: S, ox: OX, oy: OY, vertical: false, color: "#ffff00" });
        }
        if (show.vertical) {
          drawTrophyWire(ctx, p, { scale: S, ox: OX, oy: OY, horizontal: false, color: show.horizontal ? CYAN : "#ffff00" });
        }
        if (show.dots) {
          for (var i = 0; i < 10; i++) {
            for (var j = 0; j < 10; j++) dot(ctx, p.x[i][j] * S + OX, p.y[i][j] * S + OY, 2, PINK);
          }
        }
        var parts = [];
        if (show.horizontal) parts.push("横の線 10 × 10 = 100 本");
        if (show.vertical) parts.push("縦の線 10 × 9 = 90 本");
        readout.textContent = parts.length ? parts.join("　") : "線を表示していません。";
      }
      render();
    }

    /* 4. 回転させる */
    function initRotate() {
      var p, frame, playing = false, last = 0, acc = 0;
      var S = 1.6, OX = 130, OY = 120;
      var big = makeView(260, 240, "桃色の点は x[0][0], y[0][0]",
        "x 軸、y 軸、z 軸の周りに回転するトロフィー");
      views.appendChild(big.figure);

      var angles = { alpha: 2, beta: 2, gamma: 2 };
      var ranges = {};
      [["alpha", "alpha（x 軸の周り）"], ["beta", "beta（y 軸の周り）"], ["gamma", "gamma（z 軸の周り）"]]
        .forEach(function (item) {
          var r = rangeControl(item[1], -6, 6, angles[item[0]], function (value) {
            angles[item[0]] = value;
            label(item[0]);
            render();
          });
          ranges[item[0]] = r;
          controls.appendChild(r.node);
        });

      var buttons = el("div", "trophy-demo-buttons");
      var toggle = button("再生する", "is-primary", function () { setPlaying(!playing); });
      buttons.appendChild(toggle);
      buttons.appendChild(button("1フレーム進める", "", function () {
        setPlaying(false);
        step();
        render();
      }));
      buttons.appendChild(button("最初に戻す", "", function () {
        setPlaying(false);
        reset();
      }));
      controls.appendChild(buttons);
      controls.appendChild(readout);

      function label(key) {
        var value = angles[key];
        ranges[key].output.textContent = value + "°";
      }

      function reset() {
        p = buildTrophyPoints();
        frame = 0;
        render();
      }

      function step() {
        var r = Math.PI / 180;
        rotateTrophyPoints(p, angles.alpha * r, angles.beta * r, angles.gamma * r);
        frame += 1;
      }

      function setPlaying(next) {
        playing = next;
        toggle.textContent = playing ? "停止する" : "再生する";
        if (playing) {
          last = 0;
          acc = 0;
          window.requestAnimationFrame(tick);
        }
      }

      function tick(now) {
        if (!playing) return;
        if (last) acc += Math.min(now - last, 100);
        last = now;
        while (acc >= 1000 / 60) {
          step();
          acc -= 1000 / 60;
        }
        render();
        window.requestAnimationFrame(tick);
      }

      function render() {
        var ctx = big.ctx;
        big.clear();
        frontAxes(big, OX, OY);
        drawTrophyWire(ctx, p, { scale: S, ox: OX, oy: OY });
        dot(ctx, p.x[0][0] * S + OX, p.y[0][0] * S + OY, 4, PINK);
        readout.textContent = "フレーム: " + frame + "（約 " + (frame / 60).toFixed(1) + " 秒）\n" +
          "x[0][0] = " + p.x[0][0].toFixed(1) +
          ", y[0][0] = " + p.y[0][0].toFixed(1) +
          ", z[0][0] = " + p.z[0][0].toFixed(1);
      }

      label("alpha");
      label("beta");
      label("gamma");
      reset();
    }
  }

  /* トップページの日程: 「12月9日（水）」のような文字列のリストを月ごとのカレンダーに描き直します。
     年は書かれていないので、曜日が一致する年（今年の前後1年）を選びます。 */
  var WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
  var KIND_NAMES = { "class": "演習", event: "報告会", deadline: "提出締切" };

  function guessYear(month, day, weekday, today) {
    var base = today.getFullYear();
    var candidates = [base, base + 1, base - 1];
    for (var i = 0; i < candidates.length; i++) {
      var d = new Date(candidates[i], month - 1, day);
      if (WEEKDAYS[d.getDay()] === weekday) return candidates[i];
    }
    return base;
  }

  function dateKey(y, m, d) {
    return y + "-" + m + "-" + d;
  }

  function initScheduleCalendar(root) {
    var today = new Date();
    var entries = {};
    var months = [];
    var pattern = /(\d{1,2})月(\d{1,2})日（(.)）\s*(\d{1,2}:\d{2})?/g;

    root.querySelectorAll("li").forEach(function (item) {
      var label = item.querySelector(".cal-label");
      if (!label) return;
      var kind = label.getAttribute("data-kind") || "class";
      var full = label.textContent.trim();
      var short = label.getAttribute("data-short") || full;
      var match;
      pattern.lastIndex = 0;
      while ((match = pattern.exec(item.textContent)) !== null) {
        var m = +match[1], d = +match[2];
        var y = guessYear(m, d, match[3], today);
        var key = dateKey(y, m, d);
        (entries[key] = entries[key] || []).push({
          kind: kind, full: full, short: short, time: match[4] || ""
        });
        var monthKey = y * 12 + (m - 1);
        if (months.indexOf(monthKey) < 0) months.push(monthKey);
      }
    });
    if (!months.length) return;
    months.sort(function (a, b) { return a - b; });

    var wrap = el("figure", "cal");
    var caption = root.getAttribute("data-caption");
    if (caption) wrap.appendChild(el("figcaption", "cal-caption", caption));

    var legend = el("ul", "cal-legend");
    Object.keys(KIND_NAMES).forEach(function (kind) {
      legend.appendChild(el("li", "cal-entry cal-" + kind, KIND_NAMES[kind]));
    });
    wrap.appendChild(legend);

    var todayKey = dateKey(today.getFullYear(), today.getMonth() + 1, today.getDate());

    months.forEach(function (monthKey) {
      var year = Math.floor(monthKey / 12);
      var month = monthKey % 12;
      var table = el("table", "cal-month");
      table.appendChild(el("caption", "", year + "年" + (month + 1) + "月"));

      var head = el("tr");
      WEEKDAYS.forEach(function (name, i) {
        var th = el("th", i === 0 ? "cal-sun" : i === 6 ? "cal-sat" : "", name);
        th.scope = "col";
        head.appendChild(th);
      });
      table.appendChild(el("thead")).appendChild(head);

      var body = el("tbody");
      var first = new Date(year, month, 1).getDay();
      var days = new Date(year, month + 1, 0).getDate();
      var row;
      for (var cell = 0; cell < Math.ceil((first + days) / 7) * 7; cell++) {
        if (cell % 7 === 0) row = body.appendChild(el("tr"));
        var day = cell - first + 1;
        var td = el("td");
        if (day < 1 || day > days) {
          td.className = "cal-blank";
          row.appendChild(td);
          continue;
        }
        var key = dateKey(year, month + 1, day);
        var classes = [];
        if (cell % 7 === 0) classes.push("cal-sun");
        if (cell % 7 === 6) classes.push("cal-sat");
        if (key === todayKey) classes.push("cal-today");
        if (new Date(year, month, day) < new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
          classes.push("cal-past");
        }
        td.className = classes.join(" ");
        var num = el("span", "cal-day", String(day));
        if (key === todayKey) num.setAttribute("aria-label", day + "日（今日）");
        td.appendChild(num);
        (entries[key] || []).forEach(function (entry) {
          var note = el("span", "cal-entry cal-" + entry.kind);
          note.title = entry.full + (entry.time ? " " + entry.time : "");
          var shortText = el("span", "", entry.short);
          shortText.setAttribute("aria-hidden", "true");
          note.appendChild(shortText);
          note.appendChild(el("span", "visually-hidden", entry.full));
          if (entry.time) note.appendChild(el("time", "cal-time", entry.time));
          td.appendChild(note);
          td.classList.add("cal-has-entry");
        });
        row.appendChild(td);
      }
      table.appendChild(body);
      wrap.appendChild(table);
    });

    root.classList.add("is-calendar");
    root.appendChild(wrap);
  }

  function initAll() {
    document.querySelectorAll(".schedule-calendar").forEach(initScheduleCalendar);
    document.querySelectorAll("[data-tile-demo]").forEach(initTileDemo);
    document.querySelectorAll("[data-dance-demo]").forEach(initDanceDemo);
    document.querySelectorAll("[data-trophy-demo]").forEach(initTrophyDemo);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }
})();
