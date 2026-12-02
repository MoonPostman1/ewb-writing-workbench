(function () {
  "use strict";

  const EWB = window.EWB = window.EWB || {};
  const frames = [
    { label: "16:9 通栏", ratio: "16 / 9", wrapper: "width:100%;border-radius:6px;overflow:hidden;", image: "border-radius:6px;" },
    { label: "3:2 浅灰画廊", ratio: "3 / 2", wrapper: "width:100%;padding:8px;border:1px solid #DCE1E8;background:#F2F4F7;", image: "" },
    { label: "4:3 居中柔阴影", ratio: "4 / 3", wrapper: "width:86%;margin-left:auto;margin-right:auto;border-radius:8px;overflow:hidden;box-shadow:0 5px 18px #D9DEE7;", image: "border-radius:8px;" },
    { label: "21:9 极细描边", ratio: "21 / 9", wrapper: "width:100%;border:1px solid #CED6E2;", image: "" }
  ];
  const base = "box-sizing:border-box;background:#FFFFFF;color:#263249;font-family:PingFang SC,Microsoft YaHei,sans-serif;font-size:16px;line-height:1.85;word-break:break-word;";
  const paragraphStyle = "margin:0 0 14px;color:#263249;font-size:16px;line-height:1.85;";
  const headingStyle = "margin:22px 0 10px;border-left:3px solid #1677FF;padding:0 0 0 10px;color:#152846;font-size:18px;line-height:1.55;";
  const quoteStyle = "margin:12px 0;padding:8px 12px;border-left:2px solid #C6DEFF;background:#F5F9FF;color:#405273;font-size:16px;line-height:1.75;";

  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => entities[char]);

  function isImageData(value) {
    return typeof value === "string" && /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value);
  }

  function inlineParts(line) {
    return String(line).split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`)/g).filter(Boolean).map((part) => {
      if (/^(\*\*|__)/.test(part) && /(?:\*\*|__)$/.test(part) && part.length > 4) {
        return '<strong style="color:#152846;font-weight:700;">' + escapeHtml(part.slice(2, -2)) + "</strong>";
      }
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        return '<span style="font-family:monospace;color:#24426C;background:#F1F5FB;">' + escapeHtml(part.slice(1, -1)) + "</span>";
      }
      return escapeHtml(part);
    }).join("");
  }

  function bodyBlocks(article) {
    const lines = String(article?.body || "").replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    let atStart = true;
    for (let index = 0; index < lines.length; index += 1) {
      const raw = lines[index].trim();
      if (!raw || /^`{3}/.test(raw) || /^([-*_])\1{2,}$/.test(raw)) continue;
      const heading = raw.match(/^#{1,6}\s+(.+)$/);
      const value = heading ? heading[1].trim().replace(/\s+#+$/, "") : raw;
      const plain = value.replace(/^\*\*(.+)\*\*$/, "$1");
      const badge = /^(?:\[|【)?(?:AI\s*时事(?:轨)?|温馨随笔(?:轨)?|分类[：:].+)(?:\]|】)?$/i.test(plain);
      const title = String(article.title || "").replace(/^#+\s*/, "").trim();
      if (atStart && (badge || (title && plain === title) || /^#\s/.test(raw))) continue;
      atStart = false;
      const quote = !heading && value.startsWith("> ");
      const bullet = !heading && value.match(/^[-+*]\s+(.+)$/);
      const content = quote ? value.slice(2) : bullet ? "• " + bullet[1] : value;
      blocks.push({ index, kind: heading ? "heading" : quote ? "quote" : "paragraph", text: content });
    }
    return blocks;
  }

  function figureHtml(photo, index) {
    if (!photo || !frames[index]) return "";
    const stock = EWB.ApiRouter.normalizeStockPhoto(photo.stock);
    const src = isImageData(photo.src) ? photo.src : stock?.src;
    if (!src) return "";
    const frame = frames[index];
    const badge = "图 " + String(index + 1).padStart(2, "0");
    const caption = String(photo.caption || "").trim();
    const alt = escapeHtml(caption || badge);
    return '<section style="box-sizing:border-box;margin:18px 0 20px;">'
      + '<section style="box-sizing:border-box;' + frame.wrapper + '">'
      + '<img src="' + escapeHtml(src) + '" alt="' + alt + '" style="display:block;width:100%;aspect-ratio:'
      + frame.ratio + ';object-fit:cover;object-position:50% 50%;' + frame.image + '"></section>'
      + '<p style="margin:8px 0 0;text-align:center;color:#8C95A6;font-size:12px;line-height:1.6;">'
      + '<span style="display:inline-block;padding:1px 6px;border-radius:3px;font-family:monospace;color:#1677FF;background:#EAF3FF;font-size:12px;">'
      + badge + "</span>" + (caption ? " " + escapeHtml(caption) : "")
      + (stock ? '<span style="display:block;color:#64748B;">'
        + escapeHtml(stock.photographer ? stock.photographer + " · Pexels" : "Pexels") + "</span>" : "")
      + "</p></section>";
  }

  function plannedPositions(blocks) {
    let total = 0;
    const paragraphs = [];
    for (const [index, block] of blocks.entries()) {
      total += EWB.ApiRouter.countWords(block.text);
      if (block.kind !== "heading") paragraphs.push({ index, words: total });
    }
    const spacing = total >= 2100 ? 500 : total / (frames.length + .2);
    let previous = -1;
    return frames.map((_, index) => {
      const target = spacing * (index + 1);
      const next = paragraphs.find((paragraph) => paragraph.index > previous && paragraph.words >= target);
      previous = next?.index ?? paragraphs.at(-1)?.index ?? blocks.length - 1;
      return previous;
    });
  }

  function placeFigures(blocks, photos, { editing, emptySlots }, planned) {
    const headings = blocks.flatMap((block, index) => block.kind === "heading" ? [index] : []);
    const positions = planned ? plannedPositions(blocks) : [];
    return frames.flatMap((_, index) => {
      const figure = figureHtml(photos?.[index], index);
      if (!figure && !(editing && emptySlots)) return [];
      const followingHeading = headings[index + 1];
      const slot = positions[index] ?? (headings.length >= 4
        ? (followingHeading ?? blocks.length) - 1
        : Math.max(0, Math.ceil((index + 1) * blocks.length / 5) - 1));
      const html = editing ? '<section data-image-slot="' + index + '">' + figure + "</section>" : figure;
      return [{ slot, figure: html }];
    });
  }

  function blockHtml(block, editing) {
    const hooks = editing ? ' data-paragraph-index="' + block.index + '" tabindex="0"' : "";
    const html = inlineParts(block.text);
    if (block.kind === "heading") return '<section style="' + headingStyle + '"><strong>' + html + "</strong></section>";
    return "<p" + hooks + ' style="' + (block.kind === "quote" ? quoteStyle : paragraphStyle) + '">' + html + "</p>";
  }

  function compile(article, photos, options = {}) {
    const blocks = bodyBlocks(article);
    if (!blocks.length) return "";
    const figures = article.includeImages === false ? [] : placeFigures(blocks, photos, options, article.imagePlan?.length);
    const html = blocks.map((block, index) => blockHtml(block, options.editing)
      + figures.filter((figure) => figure.slot === index).map((figure) => figure.figure).join("")).join("");
    return '<section style="' + base + '">' + html + "</section>";
  }

  function plainText(article) {
    return bodyBlocks(article).map((block) => block.text.replace(/\*\*([^*]+)\*\*|__([^_]+)__|`([^`]+)`/g,
      (_, strong, bold, code) => strong || bold || code)).join("\n\n");
  }

  function renderEssay(container, article) {
    const title = document.createElement("h2");
    title.textContent = article.title;
    const paragraphs = bodyBlocks(article).map((block) => {
      const paragraph = document.createElement(block.kind === "heading" ? "h3" : "p");
      paragraph.innerHTML = inlineParts(block.text);
      if (block.kind !== "heading") {
        paragraph.dataset.paragraphIndex = String(block.index);
        paragraph.tabIndex = 0;
      }
      return paragraph;
    });
    container.replaceChildren(title, ...paragraphs);
  }

  function pexelsLink(keyword) {
    return "https://www.pexels.com/search/" + encodeURIComponent(String(keyword).trim()) + "/";
  }

  function copyUsingEvent(plain, html) {
    const lastFocus = document.activeElement;
    const field = document.createElement("textarea");
    field.value = plain;
    field.setAttribute("aria-label", "待复制内容");
    field.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;";
    // 模态对话框开启时，将回退控件放进活动的焦点范围。
    (document.querySelector("dialog[open]") || document.body).append(field);
    field.select();
    function handleCopy(event) {
      if (!event.clipboardData) return;
      event.clipboardData.setData("text/plain", plain);
      if (html) event.clipboardData.setData("text/html", html);
      event.preventDefault();
    }
    document.addEventListener("copy", handleCopy);
    try {
      if (!document.execCommand("copy")) throw new Error("浏览器暂未授予剪贴板权限。");
    } finally {
      document.removeEventListener("copy", handleCopy);
      field.remove();
      lastFocus?.focus({ preventScroll: true });
    }
  }

  async function copy(plain, html = "") {
    if (!plain && !html) throw new Error("当前没有可复制的正文。");
    try {
      if (html && navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plain], { type: "text/plain" })
        })]);
        return;
      }
      if (!html && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(plain);
        return;
      }
    } catch (error) {
      // 某些浏览器对 file:// 禁用异步剪贴板，继续尝试本地复制事件。
    }
    copyUsingEvent(plain, html);
  }

  function downloadMarkdown(article) {
    const title = String(article?.title || "随笔").replace(/[\r\n]+/g, " ");
    if (!article?.body) throw new Error("当前没有可导出的正文。");
    const content = bodyBlocks(article).map((block) => (block.kind === "heading" ? "## " : block.kind === "quote" ? "> " : "") + block.text);
    const blob = new Blob(["# " + title + "\n\n" + content.join("\n\n") + "\n"], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = (Array.from(title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")).slice(0, 80).join("").trim() || "随笔") + ".md";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  EWB.WeChatFormat = {
    frames, isImageData, bodyBlocks, figureHtml, compile, plainText, renderEssay,
    pexelsLink, copy, downloadMarkdown
  };
}());
