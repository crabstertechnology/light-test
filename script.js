(() => {
  const STRIP_COUNT = 3;
  const LEDS_PER_STRIP = 6;
  const STORAGE_KEY = "aquarium_light_3x6_v1";

  // Strictly the 5 LED colors
  const COLORS = [
    {
      id: "white",
      name: "White",
      swatch: "radial-gradient(circle at 38% 35%, #ffffff 0%, #f1f5f9 65%, #cbd5e1 100%)",
      rgb: [245, 250, 255],
      coreHex: "#ffffff",
      edgeHex: "#cbd5e1",
      key: "1",
    },
    {
      id: "red",
      name: "Red",
      swatch: "radial-gradient(circle at 38% 35%, #fca5a5 0%, #ef4444 60%, #b91c1c 100%)",
      rgb: [255, 58, 58],
      coreHex: "#ff6b6b",
      edgeHex: "#dc2626",
      key: "2",
    },
    {
      id: "green",
      name: "Green",
      swatch: "radial-gradient(circle at 38% 35%, #86efac 0%, #22c55e 60%, #15803d 100%)",
      rgb: [34, 224, 104],
      coreHex: "#4ade80",
      edgeHex: "#15803d",
      key: "3",
    },
    {
      id: "blue",
      name: "Blue",
      swatch: "radial-gradient(circle at 38% 35%, #93c5fd 0%, #3b82f6 60%, #1d4ed8 100%)",
      rgb: [59, 130, 246],
      coreHex: "#60a5fa",
      edgeHex: "#1d4ed8",
      key: "4",
    },
    {
      id: "purple",
      name: "Purple",
      swatch: "radial-gradient(circle at 38% 35%, #d8b4fe 0%, #a855f7 60%, #7e22ce 100%)",
      rgb: [176, 88, 255],
      coreHex: "#c084fc",
      edgeHex: "#7e22ce",
      key: "5",
    },
  ];

  const COLOR_MAP = Object.fromEntries(COLORS.map((c) => [c.id, c]));

  const DEFAULT_GRID = [
    ["white", "red", "white", "blue", "white", "purple"],
    ["white", "white", "green", "blue", "white", "white"],
    ["purple", "white", "blue", "white", "red", "white"],
  ];

  const loadGrid = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) throw new Error("empty");
      const parsed = JSON.parse(raw);
      const grid = Array.isArray(parsed) ? parsed : parsed.grid;
      const valid =
        Array.isArray(grid) &&
        grid.length === STRIP_COUNT &&
        grid.every(
          (col) =>
            Array.isArray(col) &&
            col.length === LEDS_PER_STRIP &&
            col.every((id) => Boolean(COLOR_MAP[id]))
        );
      if (valid) return grid;
    } catch {
      // fall through
    }
    return DEFAULT_GRID.map((col) => [...col]);
  };

  const state = {
    grid: loadGrid(),
    selected: null,
    popoverOpen: false,
    shareOpen: false,
    shareBlob: null,
    shareDataUrl: "",
  };

  const ambientRoom = document.getElementById("ambientRoom");
  const fixtureBackGlow = document.getElementById("fixtureBackGlow");
  const fixtureHousing = document.getElementById("fixtureHousing");
  const ledMatrix = document.getElementById("ledMatrix");
  const shareBtn = document.getElementById("shareBtn");
  const copyBtn = document.getElementById("copyBtn");
  const copyBtnLabel = document.getElementById("copyBtnLabel");
  const ledPopover = document.getElementById("ledPopover");
  const popoverTitle = document.getElementById("popoverTitle");
  const popoverColors = document.getElementById("popoverColors");
  const popoverClose = document.getElementById("popoverClose");
  const shareModal = document.getElementById("shareModal");
  const shareClose = document.getElementById("shareClose");
  const sharePreviewImg = document.getElementById("sharePreviewImg");
  const whatsappShareBtn = document.getElementById("whatsappShareBtn");
  const downloadImgBtn = document.getElementById("downloadImgBtn");
  const toastEl = document.getElementById("toast");

  let toastTimer = null;

  const saveGrid = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ grid: state.grid }));
    } catch {
      // ignore
    }
  };

  const showToast = (message) => {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2000);
  };

  const avgRgb = (ids) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const id of ids) {
      const [cr, cg, cb] = COLOR_MAP[id].rgb;
      r += cr;
      g += cg;
      b += cb;
    }
    const n = ids.length || 1;
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  };

  const updateRoomGlow = () => {
    const overall = avgRgb(state.grid.flat());

    const zones = [
      { x: 30, y: 24, ids: [state.grid[0][0], state.grid[0][1]] },
      { x: 30, y: 50, ids: [state.grid[0][2], state.grid[0][3]] },
      { x: 30, y: 76, ids: [state.grid[0][4], state.grid[0][5]] },
      { x: 50, y: 24, ids: [state.grid[1][0], state.grid[1][1]] },
      { x: 50, y: 50, ids: [state.grid[1][2], state.grid[1][3]] },
      { x: 50, y: 76, ids: [state.grid[1][4], state.grid[1][5]] },
      { x: 70, y: 24, ids: [state.grid[2][0], state.grid[2][1]] },
      { x: 70, y: 50, ids: [state.grid[2][2], state.grid[2][3]] },
      { x: 70, y: 76, ids: [state.grid[2][4], state.grid[2][5]] },
    ];

    const boxRect = fixtureHousing.getBoundingClientRect();
    const hasRect = boxRect.width > 0 && boxRect.height > 0;
    const centerX = hasRect ? ((boxRect.left + boxRect.width / 2) / window.innerWidth) * 100 : 50;
    const centerY = hasRect ? ((boxRect.top + boxRect.height / 2) / window.innerHeight) * 100 : 52;
    const spreadX = hasRect ? ((boxRect.width * 0.44) / window.innerWidth) * 100 : 14;
    const spreadY = hasRect ? ((boxRect.height * 0.36) / window.innerHeight) * 100 : 18;

    const wallGradients = zones.map((z) => {
      const [r, g, b] = avgRgb(z.ids);
      const px = (centerX + ((z.x - 50) / 20) * spreadX).toFixed(1);
      const py = (centerY + ((z.y - 50) / 26) * spreadY).toFixed(1);
      return `radial-gradient(circle at ${px}% ${py}%, rgba(${r}, ${g}, ${b}, 0.28) 0%, rgba(${r}, ${g}, ${b}, 0) 60%)`;
    });

    wallGradients.push(
      `radial-gradient(ellipse 72% 72% at ${centerX.toFixed(1)}% ${centerY.toFixed(1)}%, rgba(${overall[0]}, ${overall[1]}, ${overall[2]}, 0.22) 0%, rgba(0,0,0,0) 74%)`
    );

    ambientRoom.style.background = `${wallGradients.join(", ")}, #000000`;

    const backGradients = zones.map((z) => {
      const [r, g, b] = avgRgb(z.ids);
      const localX = z.x === 30 ? 18 : z.x === 50 ? 50 : 82;
      const localY = z.y === 24 ? 18 : z.y === 50 ? 50 : 82;
      return `radial-gradient(circle at ${localX}% ${localY}%, rgba(${r}, ${g}, ${b}, 0.78) 0%, rgba(${r}, ${g}, ${b}, 0) 64%)`;
    });

    fixtureBackGlow.style.background = backGradients.join(", ");

    fixtureHousing.style.borderColor = `rgba(${overall[0]}, ${overall[1]}, ${overall[2]}, 0.42)`;
    fixtureHousing.style.boxShadow =
      `inset 0 1px 0 rgba(255,255,255,0.16), ` +
      `0 0 60px rgba(${overall[0]}, ${overall[1]}, ${overall[2]}, 0.4), ` +
      `0 24px 64px rgba(0,0,0,0.9)`;
    fixtureHousing.style.setProperty(
      "--box-tint",
      `radial-gradient(circle at 50% 50%, rgba(${overall[0]}, ${overall[1]}, ${overall[2]}, 0.58) 0%, transparent 78%)`
    );
  };

  const renderMatrix = () => {
    ledMatrix.innerHTML = "";

    for (let l = 0; l < LEDS_PER_STRIP; l++) {
      for (let s = 0; s < STRIP_COUNT; s++) {
        const colorId = state.grid[s][l];
        const color = COLOR_MAP[colorId];
        const isSelected =
          state.popoverOpen &&
          state.selected &&
          state.selected.strip === s &&
          state.selected.led === l;

        const cell = document.createElement("div");
        cell.className = "led-cell";

        if (s === 0) {
          const rowNum = document.createElement("span");
          rowNum.className = "led-row-num";
          rowNum.textContent = String(l + 1);
          cell.appendChild(rowNum);
        }

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `led-socket${isSelected ? " is-selected" : ""}`;
        btn.dataset.strip = String(s);
        btn.dataset.led = String(l);
        btn.setAttribute("aria-label", `Strip ${s + 1} LED ${l + 1} ${color.name}`);

        const halo = document.createElement("span");
        halo.className = `led-halo led-${colorId}`;
        halo.setAttribute("aria-hidden", "true");

        const dome = document.createElement("span");
        dome.className = `led-node led-${colorId}`;
        dome.setAttribute("aria-hidden", "true");

        btn.appendChild(halo);
        btn.appendChild(dome);

        btn.addEventListener("click", (event) => {
          event.stopPropagation();
          openPopover(s, l, btn);
        });

        cell.appendChild(btn);
        ledMatrix.appendChild(cell);
      }
    }
  };

  const renderPopoverColors = () => {
    if (!state.selected) return;
    const { strip, led } = state.selected;
    const activeColorId = state.grid[strip][led];
    popoverTitle.textContent = `S${strip + 1} · LED ${led + 1}`;
    popoverColors.innerHTML = "";

    for (const color of COLORS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `popover-swatch-btn${activeColorId === color.id ? " is-active" : ""}`;
      btn.setAttribute("aria-label", color.name);
      btn.innerHTML = `
        <span class="popover-dot" style="background: ${color.swatch};"></span>
        <span class="popover-label">${color.name}</span>
      `;
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        state.grid[strip][led] = color.id;
        saveGrid();
        closePopover();
        renderAll();
      });
      popoverColors.appendChild(btn);
    }
  };

  const positionPopover = (anchorEl) => {
    ledPopover.hidden = false;
    if (window.innerWidth <= 640) {
      ledPopover.style.left = "";
      ledPopover.style.top = "";
      return;
    }
    if (!anchorEl) return;

    const rect = anchorEl.getBoundingClientRect();
    const popWidth = ledPopover.offsetWidth || 248;
    const popHeight = ledPopover.offsetHeight || 112;
    const pad = 12;

    let left = rect.left + rect.width / 2 - popWidth / 2;
    let top = rect.top - popHeight - 10;

    if (left < pad) left = pad;
    if (left + popWidth > window.innerWidth - pad) {
      left = window.innerWidth - popWidth - pad;
    }
    if (top < pad) {
      top = rect.bottom + 10;
    }
    if (top + popHeight > window.innerHeight - pad) {
      top = window.innerHeight - popHeight - pad;
    }

    ledPopover.style.left = `${Math.round(left)}px`;
    ledPopover.style.top = `${Math.round(top)}px`;
  };

  const openPopover = (strip, led, anchorEl) => {
    state.selected = { strip, led };
    state.popoverOpen = true;
    renderMatrix();
    renderPopoverColors();
    const target =
      anchorEl ||
      ledMatrix.querySelector(`.led-socket[data-strip="${strip}"][data-led="${led}"]`);
    positionPopover(target);
  };

  const closePopover = () => {
    state.popoverOpen = false;
    ledPopover.hidden = true;
    renderMatrix();
  };

  const renderAll = () => {
    renderMatrix();
    requestAnimationFrame(updateRoomGlow);
  };

  const buildLayoutText = () => {
    const lines = ["Aquarium Light (3×6)"];
    for (let s = 0; s < STRIP_COUNT; s++) {
      lines.push(
        `S${s + 1}: ${state.grid[s].map((id, i) => `${i + 1}-${COLOR_MAP[id].name}`).join(", ")}`
      );
    }
    return lines.join("\n");
  };

  const drawRoundRect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const renderShareImage = () => {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, H);

    const boxW = 640;
    const boxH = 980;
    const boxX = (W - boxW) / 2;
    const boxY = 175;
    const padX = 118;
    const padY = 112;
    const gapX = (boxW - padX * 2) / (STRIP_COUNT - 1);
    const gapY = (boxH - padY * 2) / (LEDS_PER_STRIP - 1);

    // Ambient dark-room wall glow
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let s = 0; s < STRIP_COUNT; s++) {
      for (let l = 0; l < LEDS_PER_STRIP; l++) {
        const [r, g, b] = COLOR_MAP[state.grid[s][l]].rgb;
        const cx = boxX + padX + s * gapX;
        const cy = boxY + padY + l * gapY;
        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 340);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.24)`);
        grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.08)`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }
    }
    ctx.restore();

    // Title
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 48px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText("Aquarium Light", W / 2, 108);

    // Single unified fixture box
    drawRoundRect(ctx, boxX, boxY, boxW, boxH, 48);
    const boxGrad = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
    boxGrad.addColorStop(0, "rgba(22, 24, 30, 0.94)");
    boxGrad.addColorStop(1, "rgba(8, 9, 12, 0.98)");
    ctx.fillStyle = boxGrad;
    ctx.fill();

    const overall = avgRgb(state.grid.flat());
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(${overall[0]}, ${overall[1]}, ${overall[2]}, 0.52)`;
    ctx.stroke();

    // Subtle column guides & labels
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 2;
    ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
    ctx.font = "600 22px Inter, system-ui, sans-serif";
    for (let s = 0; s < STRIP_COUNT; s++) {
      const cx = boxX + padX + s * gapX;
      ctx.beginPath();
      ctx.moveTo(cx, boxY + 80);
      ctx.lineTo(cx, boxY + boxH - 80);
      ctx.stroke();
      ctx.fillText(String(s + 1), cx, boxY + 52);
    }

    // 18 Glowing LEDs
    for (let s = 0; s < STRIP_COUNT; s++) {
      for (let l = 0; l < LEDS_PER_STRIP; l++) {
        const color = COLOR_MAP[state.grid[s][l]];
        const [r, g, b] = color.rgb;
        const cx = boxX + padX + s * gapX;
        const cy = boxY + padY + l * gapY;

        ctx.beginPath();
        ctx.arc(cx, cy, 48, 0, Math.PI * 2);
        ctx.fillStyle = "#08090d";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(255,255,255,0.1)";
        ctx.stroke();

        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const halo = ctx.createRadialGradient(cx, cy, 12, cx, cy, 98);
        halo.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.92)`);
        halo.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.28)`);
        halo.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, 98, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, cy, 33, 0, Math.PI * 2);
        const dome = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 36);
        dome.addColorStop(0, "#ffffff");
        dome.addColorStop(0.42, color.coreHex);
        dome.addColorStop(1, color.edgeHex);
        ctx.fillStyle = dome;
        ctx.fill();
      }
    }

    // 5-color count footer
    const counts = Object.fromEntries(COLORS.map((c) => [c.id, 0]));
    for (const col of state.grid) {
      for (const id of col) counts[id] += 1;
    }

    const startX = W / 2 - 220;
    const footY = 1246;
    const stepX = 110;
    ctx.textAlign = "left";
    ctx.font = "600 28px Inter, system-ui, sans-serif";

    COLORS.forEach((c, idx) => {
      const fx = startX + idx * stepX;
      ctx.beginPath();
      ctx.arc(fx, footY - 9, 14, 0, Math.PI * 2);
      ctx.fillStyle = c.coreHex;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,255,255,0.4)";
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.fillText(String(counts[c.id]), fx + 24, footY);
    });

    return canvas;
  };

  const openShareModal = () => {
    closePopover();
    const canvas = renderShareImage();
    state.shareDataUrl = canvas.toDataURL("image/png");
    sharePreviewImg.src = state.shareDataUrl;
    state.shareBlob = null;
    canvas.toBlob((blob) => {
      state.shareBlob = blob;
    }, "image/png");
    state.shareOpen = true;
    shareModal.hidden = false;
  };

  const closeShareModal = () => {
    state.shareOpen = false;
    shareModal.hidden = true;
  };

  const triggerDownload = () => {
    if (!state.shareDataUrl) return;
    const link = document.createElement("a");
    link.href = state.shareDataUrl;
    link.download = "aquarium-light.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast("Saved PNG");
  };

  const shareToWhatsApp = async () => {
    const text = buildLayoutText();

    if (state.shareBlob && navigator.canShare && navigator.share) {
      try {
        const file = new File([state.shareBlob], "aquarium-light.png", {
          type: "image/png",
        });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: "Aquarium Light",
            text,
          });
          return;
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    triggerDownload();
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
    showToast("Image saved — attach in WhatsApp");
  };

  shareBtn.addEventListener("click", openShareModal);
  shareClose.addEventListener("click", closeShareModal);
  shareModal.addEventListener("click", (event) => {
    if (event.target === shareModal) closeShareModal();
  });
  whatsappShareBtn.addEventListener("click", shareToWhatsApp);
  downloadImgBtn.addEventListener("click", triggerDownload);

  copyBtn.addEventListener("click", async () => {
    const text = buildLayoutText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
    }
    copyBtnLabel.textContent = "Copied";
    showToast("Copied");
    setTimeout(() => {
      copyBtnLabel.textContent = "Copy";
    }, 1600);
  });

  popoverClose.addEventListener("click", (event) => {
    event.stopPropagation();
    closePopover();
  });

  document.addEventListener("click", (event) => {
    if (
      state.popoverOpen &&
      !ledPopover.contains(event.target) &&
      !event.target.closest(".led-socket")
    ) {
      closePopover();
    }
  });

  window.addEventListener("resize", () => {
    if (state.popoverOpen) closePopover();
    updateRoomGlow();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closePopover();
      closeShareModal();
    }
  });

  renderAll();
})();
