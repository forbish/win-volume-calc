const assert = require("node:assert/strict");
const playwright = require("playwright");
const base = "http://127.0.0.1:8080";
async function checkWallpaper(browser) {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 932 }, reducedMotion: "reduce" });
  // Exercise the iOS branch in desktop engines. Safari chrome still needs a phone.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "maxTouchPoints", { value: 5 });
    if (location.search === "?standalone") Object.defineProperty(navigator, "standalone", { value: true });
    if (location.search === "?zoom") {
      Object.defineProperty(visualViewport, "scale", { value: 2, writable: true });
      window.writes = 0;
      const scroll = window.scrollTo.bind(window);
      window.scrollTo = (...args) => { window.writes++; scroll(...args); };
    }
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...args) => args[0] === "-webkit-touch-callout" || supports(...args);
  });
  // Desktop engines report zero safe-area insets, even in mobile emulation.
  const insets = { top: 47, right: 12, bottom: 34, left: 16 };
  const css = require("node:fs").readFileSync(require.resolve("../dist/style.css"), "utf8")
    .replace(/env\(safe-area-inset-(\w+)\)/g, (_, edge) => insets[edge] + "px");
  await page.route("**/style.css*", route => route.fulfill({ contentType: "text/css", body: css }));
  await page.goto(base + "/?standalone");
  const bounds = await page.locator("main").boundingBox();
  assert.equal(bounds.y, insets.top);
  assert.equal(bounds.x, insets.left);
  assert.equal(bounds.width, 390 - insets.left - insets.right);
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).paddingBottom), "34px");
  await page.unroute("**/style.css*");
  assert.equal(await page.locator(".ios-wall").count(), 0);
  await page.goto(base + "/?zoom");
  assert.deepEqual(await page.evaluate(() => {
    const resize = () => window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(new Event("pageshow"));
    resize();
    const initial = [writes, scrollY];
    visualViewport.scale = 1;
    visualViewport.dispatchEvent(new Event("resize"));
    resize();
    window.dispatchEvent(new Event("pageshow"));
    const normal = [writes, scrollY];
    visualViewport.scale = 2;
    window.scrollBy(0, -50);
    resize();
    window.dispatchEvent(new Event("pageshow"));
    return [initial, normal, [writes, scrollY]];
  }), [[0, 0], [1, 96], [1, 46]]);
  await page.goto(base);
  const pane = page.locator("main");
  const offset = () => page.evaluate(() => scrollY);
  const positioned = () => page.waitForFunction(() => scrollY === 96, null, { timeout: 4000 });
  for (const theme of ["light", "dark"]) {
    if (await page.locator("html").getAttribute("data-theme") !== theme) await page.click("#theme");
    await page.selectOption("#mode", "shrink");
    await page.setViewportSize({ width: 390, height: 932 });
    await positioned();
    assert.equal(await pane.evaluate(el => el.scrollHeight === el.clientHeight), true);
    assert.equal(await page.evaluate(() => {
      const wall = getComputedStyle(document.body, "::before");
      return parseFloat(wall.height);
    }), 1156);
    await page.setViewportSize({ width: 844, height: 390 });
    await positioned();
    await page.focus("#amount");
    await page.keyboard.press("Tab");
    assert.ok(await page.locator("#unit:focus-visible").count());
    await pane.evaluate(el => el.scrollTop = el.scrollHeight);
    assert.ok(await pane.evaluate(el => el.scrollTop > 0 && el.scrollWidth <= el.clientWidth));
    assert.equal(await offset(), 96);
    await page.focus("#current");
    await page.keyboard.press("Tab");
    const settle = () => page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));

    for (const [width, height] of [[390,844],[844,390],[320,450],[390,844]]) {
      await page.setViewportSize({ width, height });
      await settle();
      assert.deepEqual(await page.evaluate(() => {
        const wall = getComputedStyle(document.body, "::before");
        if (wall.transform !== "none") throw Error("Unexpected wallpaper rotation");
        return [parseFloat(wall.height) - innerHeight, scrollY];
      }), [224, 96]);
      const box = await page.locator("#available:focus-visible").boundingBox();
      assert.ok(box.y >= 4.5 && box.y + box.height <= height - 4.5);
    }
    // The keyboard can shrink only the visual viewport, leaving the layout at 844px.
    await pane.evaluate(el => {
      el.scrollTop = el.scrollHeight;
      Object.defineProperty(visualViewport, "height", { configurable: true, value: 500 });
      visualViewport.dispatchEvent(new Event("resize"));
    });
    await settle();
    const field = await page.locator("#available:focus-visible").boundingBox();
    assert.ok(field.y >= 5 && field.y + field.height + 5 <= 500);
    assert.equal(await offset(), 96);
    await page.evaluate(() => {
      delete visualViewport.height;
      visualViewport.dispatchEvent(new Event("resize"));
    });
    await settle();
    assert.equal(await pane.evaluate(el => el.clientHeight), 844);
    // Simulate a late viewport reset after the first resize frame.
    await page.evaluate(() => {
      dispatchEvent(new Event("resize"));
      requestAnimationFrame(() => window.scrollTo(0, 0));
    });
    await settle();
    assert.equal(await offset(), 96);
    await page.goto("about:blank");
    await page.goBack();
    await positioned();
  }
  await page.route(base + "/embed", route => route.fulfill({ contentType: "text/html", body: '<iframe src="/"></iframe>' }));
  await page.goto(base + "/embed");
  assert.equal(await page.evaluate(() => document.querySelector("iframe").contentDocument.documentElement.classList.contains("ios-wall")), false);
  await page.goto(base);
  await page.route("**/backgrounds/**", route => route.abort());
  await page.reload();
  assert.ok(await page.isVisible("#amount"));
  await positioned();
  await page.route("**/style.css*", route => route.abort());
  await page.reload();
  assert.equal(await page.locator(".ios-wall").count(), 0);
  await page.close();
}

async function check(name) {
  const browser = await playwright[["edge", "chrome"].includes(name) ? "chromium" : name].launch(
    process.env[name.toUpperCase() + "_BIN"]
      ? { executablePath: process.env[name.toUpperCase() + "_BIN"] }
      : ["chrome", "edge"].includes(name)
        ? { channel: name === "edge" ? "msedge" : "chrome" }
        : name === "chromium" && process.env.CHROME_BIN
          ? { executablePath: process.env.CHROME_BIN }
          : {},
  );
  try {
    const page = await browser.newPage({ colorScheme: "light" });
    const issues = [];
    const html = require("node:fs").readFileSync(require.resolve("../dist/index.html"), "utf8");
    const preset = html.match(/href="(https:\/\/cdn\.jsdelivr\.net\/gh\/forbish\/GlassKitPreset@[^"]+)"/)[1];
    let loads = 0;
    page.on("pageerror", (e) => issues.push(e.message));
    page.on("request", (r) => {
      if (r.url() === preset && r.resourceType() === "stylesheet") loads++;
      else if (new URL(r.url()).origin !== base) issues.push(r.url());
    });
    page.on("response", (r) => {
      if (r.url() === preset && (r.status() !== 200 || !/^text\/css(?:;|$)/i.test(r.headers()["content-type"]))) {
        issues.push("Expected a direct CSS response from jsDelivr");
      }
      if (!r.ok() && r.status() !== 304) issues.push(r.status());
    });
    page.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text());
    });
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      }),
    );
    if (process.env.AXE_PATH)
      await page.addInitScript({ path: process.env.AXE_PATH });
    const audit = async state => {
      if (!process.env.AXE_PATH) return;
      const violations = await page.evaluate(async () => {
        const report = await window.axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        });
        return report.violations.map(v => [v.id, v.nodes.map(n => n.target)]);
      });
      if (violations.length) issues.push({state, violations});
    };
    await page.goto(base);
    assert.equal(loads, 1);
    assert.ok(await page.evaluate(url => Array.from(document.styleSheets).some(s => s.href === url && s.cssRules.length > 0), preset));
    assert.equal(await page.title(), "Windows Volume Calculator");
    await page.waitForSelector("#result-panel");
    const checkGlass = async () => {
      const styles = await page.evaluate(async () => {
        if (!CSS.supports("backdrop-filter: blur(20px)") ||
            matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches) return null;
        const panel = getComputedStyle(document.querySelector(".panel"));
        const header = getComputedStyle(document.querySelector("header.glass-card.glass-card--glow"));
        const controls = [...document.querySelectorAll("input, select")];
        await Promise.all(controls.flatMap(el => el.getAnimations().map(animation => animation.finished)));
        const fields = controls.map(el => getComputedStyle(el).borderTopLeftRadius);
        const picker = CSS.supports("appearance: base-select")
          ? getComputedStyle(document.querySelector("#filesystem"), "::picker(select)") : null;
        return {
          header: header.backdropFilter,
          cardRadius: panel.getPropertyValue("--gl-radius-card").trim(),
          corners: [header.borderRadius, panel.borderRadius],
          pill: getComputedStyle(document.querySelector("footer")).borderRadius,
          fields,
          radius: panel.getPropertyValue("--gl-radius-input").trim(),
          blur: panel.backdropFilter,
          highlight: panel.backgroundImage,
          menu: picker?.overflowY,
          unit: getComputedStyle(document.querySelector("#unit")).backgroundColor,
        };
      });
      if (!styles) return;
      assert.match(styles.header, /blur/);
      assert.deepEqual(styles.corners, [styles.cardRadius, styles.cardRadius]);
      assert.equal(styles.pill, "999px");
      assert.deepEqual([...new Set(styles.fields)], [styles.radius]);
      assert.match(styles.blur, /blur/);
      assert.match(styles.highlight, /linear-gradient/);
      if (styles.menu) assert.equal(styles.menu, "auto");
      assert.equal(styles.unit, "rgba(0, 0, 0, 0)");
    };
    await checkGlass();
    await audit("create light");
    assert.equal(await page.locator('link[rel="icon"]').getAttribute("href"), "./favicon.svg");
    const result = async (expected) =>
      assert.equal(await page.textContent("#result"), expected);
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.id), "theme");
    for (const id of ["mode", "filesystem", "allocation", "amount", "unit", "copy"]) {
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.id), id);
      assert.ok(await page.locator("#" + id).evaluate(el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none"));
    }
    await page.keyboard.press("Tab");
    const signature = page.locator("footer a:focus-visible");
    assert.ok(await signature.evaluate(link => {
      const style = getComputedStyle(link);
      return style.outlineStyle !== "none" && style.borderRadius === getComputedStyle(link.parentElement).borderRadius &&
        link.offsetWidth === link.parentElement.clientWidth && link.offsetHeight === link.parentElement.clientHeight;
    }));
    const animation = () => signature.locator("svg").evaluate(icon => getComputedStyle(icon).animationName);
    assert.notEqual(await animation(), "none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await animation(), "none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.evaluate(() => document.activeElement.id), "unit");
    for (const width of [1280, 1024, 768, 600, 390, 375, 320, 600]) {
      await page.setViewportSize({width, height: 900});
      await page.click("#theme");
      await page.waitForLoadState("networkidle");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const output = await page.locator("#result").evaluate(el => ({
        height: el.offsetHeight, line: parseFloat(getComputedStyle(el).lineHeight),
      }));
      assert.ok(output.height <= Math.ceil(output.line), "Result wraps at " + width);
      if (width === 320) {
        await checkGlass();
        await audit("create dark mobile");
      }
    }
    assert.equal(await page.locator("section.panel").count(), 1);
    assert.equal(await page.locator("#drive-preview strong").textContent(), "Local Disk (D:)");
    assert.ok(await page.isVisible("#space-used"));
    const valueBox = await page.locator("#result").boundingBox();
    const copyBox = await page.locator("#copy").boundingBox();
    assert.ok(Math.abs(valueBox.y + valueBox.height / 2 - copyBox.y - copyBox.height / 2) < 2);
    const target = async text => {
      const [amount, unit] = text.split(" ");
      await page.selectOption("#unit", unit);
      await page.fill("#amount", amount);
    };
    const options = await page.locator("#allocation option").allTextContents();
    assert.equal(options.length, 13);
    assert.equal(options[0], "512 Bytes (512 B)");
    assert.equal(options[1], "1 Kilobyte (1 KB)");
    assert.equal(options[3], "4 Kilobytes (4 KB) — Default");
    assert.equal(options.at(-1), "2 Megabytes (2 MB)");
    assert.equal(await page.textContent("#allocation ~ .short-unit"), "Default (4 KB)");
    assert.equal(await page.textContent("#unit ~ .short-unit"), "TB");
    if (await page.evaluate(() => CSS.supports("appearance: base-select"))) {
      for (const height of [320, 480, 640, 800]) {
        await page.setViewportSize({width: 390, height});
        await page.locator("#allocation").evaluate(el => el.scrollIntoView({block:"center"}));
        await page.click("#allocation");
        await page.keyboard.press("End");
        const last = page.locator("#allocation option").last();
        await last.scrollIntoViewIfNeeded();
        const box = await last.boundingBox();
        assert.ok(box.y >= 0 && box.y + box.height <= height);
        await page.keyboard.press("Escape");
      }
      await page.setViewportSize({width:600,height:900});
    }
    await target("16 GB");
    await page.selectOption("#allocation", "2048");
    await result("16,386 MB");
    await page.selectOption("#allocation", "0");
    await result("16,385 MB");
    await target("16 TB");
    await result("16,777,217 MB");
    assert.equal(await page.textContent("#allocation ~ .short-unit"), "Suggested (8 KB)");
    assert.equal(await page.textContent("#result-heading"), "Disk Management");
    await target("200 TB");
    await result("209,715,201 MB");
    assert.equal(await page.textContent("#allocation ~ .short-unit"), "Suggested (64 KB)");
    assert.match(await page.textContent("#preview"), /of 200 TB$/);
    await target("17 TB");
    assert.equal(await page.textContent("#result-heading"), "Estimated partition size");
    await page.selectOption("#filesystem", "refs");
    await target("200 TB");
    await result("209,715,200 MB");
    assert.equal(await page.textContent("#status"), "");
    assert.match(await page.textContent("#preview"), /of 200 TB$/);
    await target("1 PB");
    await result("1,073,741,824 MB");
    assert.match(await page.textContent("#preview"), /of 1.00 PB$/);
    await page.selectOption("#filesystem", "exfat");
    await target("8 TB");
    await result("8,388,624 MB");
    await target("200 TB");
    await result("209,715,264 MB");
    assert.match(await page.textContent("#preview"), /of 200 TB$/);
    await page.selectOption("#filesystem", "ntfs");
    await target("700 MB");
    assert.equal(await page.textContent("#result-heading"), "Disk Management");
    assert.equal(await page.inputValue("#amount"), "700");
    assert.equal(await page.inputValue("#unit"), "MB");
    await target("1 TB");
    await page.selectOption("#filesystem", "refs");
    await result("1,048,576 MB");
    assert.equal(await page.textContent("#preview"), "0.98 TB free of 1.00 TB");
    assert.equal(await page.textContent("#drive-name"), "Local Disk (D:)");
    assert.equal(await page.locator("#drive-preview ~ *").count(), 0);
    await target("16 GB");
    await result("16,384 MB");
    await page.selectOption("#allocation", "64");
    await result("16,384 MB");
    assert.equal(await page.textContent("#preview"), "14.7 GB free of 16.0 GB");
    await page.selectOption("#mode", "shrink");
    assert.ok(await page.isVisible("#allocation"));
    assert.equal(await page.inputValue("#allocation"), "4");
    await page.fill("#current", "17408");
    await page.fill("#available", "1024");
    await result("1,023 MB");
    await page.selectOption("#allocation", "2048");
    await result("1,022 MB");
    assert.equal(await page.textContent("#result-heading"), "Amount to shrink");
    await page.fill("#current", "");
    await page.fill("#available", "");
    assert.equal(await page.inputValue("#filesystem"), "ntfs");
    assert.ok(await page.isDisabled('#filesystem option[value="refs"]'));
    await page.selectOption("#mode", "create");
    assert.equal(await page.inputValue("#allocation"), "0");
    await target("1 TB");
    const barHeight = await page.locator("#space-used").evaluate(el => el.getBoundingClientRect().height);
    assert.ok(Math.abs(barHeight - 21.75) < 0.1);
    const tile = await page.locator("#drive-preview").boundingBox();
    assert.equal(tile.width, 378);
    assert.ok(Math.abs(tile.x + tile.width / 2 - page.viewportSize().width / 2) < 1);
    await page.selectOption("#filesystem", "ntfs");
    await target("7 GB");
    assert.equal(await page.textContent("#preview"), "6.97 GB free of 7.00 GB");
    await target("700 MB");
    await result("701 MB");
    await target("500 GB");
    await result("512,001 MB");
    await page.selectOption("#allocation", "64");
    await result("512,001 MB");
    await page.selectOption("#filesystem", "exfat");
    assert.equal(await page.inputValue("#allocation"), "0");
    await result("512,017 MB");
    await page.selectOption("#allocation", "64");
    await result("512,033 MB");
    await page.selectOption("#filesystem", "ntfs");
    await target("250 GB");
    await page.selectOption("#filesystem", "refs");
    await result("256,000 MB");
    await page.selectOption("#filesystem", "exfat");
    await result("256,009 MB");
    await page.selectOption("#filesystem", "fat32");
    await target("16 GB");
    await result("16,396 MB");
    await target("128 MB");
    await result("132 MB");
    await page.selectOption("#mode", "shrink");
    assert.equal(await page.inputValue("#filesystem"), "ntfs");
    const fat32 = page.locator('#filesystem option[value="fat32"]');
    assert.ok(await fat32.evaluate(option => option.hidden && option.disabled));
    assert.doesNotMatch(await page.textContent("#status"), /FAT32/);
    await page.selectOption("#mode", "create");
    assert.ok(await fat32.evaluate(option => !option.hidden && !option.disabled));
    await page.selectOption("#filesystem", "ntfs");
    await target("250 GB");
    await result("256,001 MB");
    for (const color of ["rgb(25, 25, 25)", "rgb(255, 255, 255)"]) {
      await page.click("#theme");
      const style = await page.locator("#drive-preview").evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderRadius]);
      assert.deepEqual(style, [color, "12px"]);
    }
    await page.mouse.move(0, 0);
    const copyColor = () => page.locator("#copy").evaluate(async el => {
      await Promise.all(el.getAnimations().map(animation => animation.finished));
      return getComputedStyle(el).backgroundColor;
    });
    for (const [theme, normal, hover] of [
      ["dark", "rgba(0, 103, 192, 0.36)", "rgba(0, 114, 206, 0.44)"],
      ["light", "rgba(0, 103, 192, 0.3)", "rgba(0, 114, 206, 0.38)"],
    ]) {
      if (await page.getAttribute("html", "data-theme") !== theme) await page.click("#theme");
      await page.mouse.move(0, 0);
      assert.equal(await copyColor(), normal);
      await page.hover("#copy");
      assert.equal(await copyColor(), hover);
    }
    const previewBeforeCopy = await page.locator("#drive-preview").boundingBox();
    await page.click("#copy");
    assert.equal(await page.textContent("#copy"), "Copied");
    assert.equal(await page.textContent("#status"), "");
    assert.deepEqual(await page.locator("#drive-preview").boundingBox(), previewBeforeCopy);
    await page.waitForFunction(() => document.getElementById("copy").textContent === "Copy", null, {timeout: 3500});
    assert.deepEqual(await page.locator("#drive-preview").boundingBox(), previewBeforeCopy);
    assert.equal(await page.evaluate(() => window.copied), "256001");
    await page.selectOption("#mode", "expand");
    assert.ok(await page.isHidden("#shrink-fields"));
    assert.ok(await page.isVisible("#allocation"));
    await target("961 MB");
    await page.fill("#capacity-bytes", "1006632960");
    await result("1 MB");
    await page.selectOption("#allocation", "2048");
    await result("2 MB");
    await page.selectOption("#allocation", "4");
    await page.fill("#capacity-bytes", "");
    assert.ok(await fat32.evaluate(option => option.hidden && option.disabled));
    assert.ok(await page.isDisabled("#copy"));
    await target("1 TB");
    await page.fill("#capacity-bytes", "800000");
    await result("1,048,576 MB");
    await page.fill("#capacity-bytes", "8000000");
    await result("1,048,569 MB");
    assert.equal(await page.textContent("#preview"), "0.99 TB free of 1.00 TB");
    await page.fill("#capacity-bytes", "800000");
    assert.deepEqual(await page.locator("#capacity-unit option").allTextContents(), ["Bytes (B)", "Megabytes (MB)", "Gigabytes (GB)", "Terabytes (TB)", "Petabytes (PB)"]);
    for (const id of ["unit", "capacity-unit"]) {
      const inset = await page.locator("#" + id).evaluate(select => {
        const field = select.closest(".target-entry").querySelector("input").getBoundingClientRect();
        const box = select.getBoundingClientRect();
        return [box.top - field.top, field.bottom - box.bottom];
      });
      assert.ok(inset.every(gap => gap >= 3), id + " should fit inside its field");
    }
    await page.selectOption("#capacity-unit", "MB");
    await result("248,576 MB");
    await audit("expand");
    await page.selectOption("#capacity-unit", "B");
    await target("250 GB");
    await page.fill("#capacity-bytes", "107,307,073,536");
    await result("153,664 MB");
    assert.ok(await page.isVisible("#space-used"));
    assert.ok(await page.isVisible("#space-used-fill"));
    await page.selectOption("#filesystem", "refs");
    await target("50 GB");
    assert.match(await page.textContent("#status"), /ReFS cannot shrink/);
    await target("100 GB");
    await result("64 MB");
    await page.selectOption("#filesystem", "exfat");
    await result("64 MB");
    assert.equal(await page.textContent("#status"), "");
    await page.selectOption("#filesystem", "ntfs");
    await target("50 GB");
    assert.match(await page.textContent("#status"), /Choose Shrink Volume/);
    assert.ok(await page.isDisabled("#copy"));
    await page.selectOption("#mode", "shrink");
    assert.ok(await page.isHidden("#capacity-bytes"));
    assert.ok(await page.isHidden("#result-panel"));
    assert.equal(await page.textContent("#status"), "Enter the size before shrink in MB.");
    await page.selectOption("#filesystem", "exfat");
    assert.ok(await page.isHidden("#capacity-field"));
    assert.ok(await page.isHidden("#allocation"));
    assert.equal(await page.textContent("#current-label"), "Capacity before shrink");
    assert.equal(await page.textContent("#status"), "Enter the size before shrink in MB.");
    await target("100 GB");
    await page.fill("#current", "102401");
    await page.fill("#available", "100");
    await result("1 MB");
    await page.selectOption("#filesystem", "ntfs");
    await page.fill("#available", "");
    await page.fill("#current", "302508");
    assert.ok(await page.isHidden("#result-panel"));
    assert.match(await page.textContent("#status"), /available shrink space/);
    await page.press("#current", "End");
    await page.keyboard.type("abc");
    assert.equal(await page.inputValue("#current"), "302508");
    await target("1 TB");
    await page.fill("#current", "10000000");
    await page.fill("#available", "9000000");
    await result("8,951,423 MB");
    assert.ok(await page.isVisible("#space-used"));
    assert.equal(await page.textContent("#preview"), "47.4 GB free of 1.00 TB");
    await page.fill("#current", "502308");
    await page.fill("#available", "520000");
    assert.match(await page.textContent("#status"), /520,000 MB.*exceeds.*502,308 MB/);
    assert.equal(await page.getAttribute("#available", "aria-invalid"), "true");
    const errorColor = await page.getAttribute("html", "data-theme") === "dark"
      ? "rgb(255, 153, 173)" : "rgb(163, 54, 75)";
    await page.waitForFunction(color => getComputedStyle(document.querySelector("#available")).borderTopColor === color,
      errorColor, { timeout: 3000 });
    await audit("invalid shrink");
    assert.ok(await page.isHidden("#result-panel"));
    await page.fill("#current", "302508");
    await page.fill("#available", "8127");
    await target("300 GB");
    assert.match(await page.textContent("#status"), /Choose Expand Volume/);
    assert.ok(await page.isDisabled("#copy"));
    await target("288 GB");
    await result("7,595 MB");
    assert.ok(await page.isEnabled("#copy"));
    await target("287 GB");
    assert.ok(await page.isDisabled("#copy"));
    await target("50 GB");
    await page.fill("#current", "102,400");
    await page.fill("#available", "57,397");
    await result("51,199 MB");
    for (const width of [320, 390, 420, 421, 450, 480, 600]) {
      await page.setViewportSize({width, height: 900});
      const [before, available] = await Promise.all([
        page.getByLabel("Total size before shrink MB", {exact:true}).boundingBox(),
        page.getByLabel("Available shrink space MB", {exact:true}).boundingBox(),
      ]);
      if (width > 420) assert.equal(before.y, available.y);
      else assert.equal(before.x, available.x);
      assert.equal(await page.inputValue("#capacity-bytes"), "107307073536");
      assert.ok(await page.locator(".unit-field:visible").evaluateAll(fields => fields.every(field => {
        const input = field.querySelector("input");
        const box = input.getBoundingClientRect();
        const unit = field.querySelector("span").getBoundingClientRect();
        return unit.x >= box.right - parseFloat(getComputedStyle(input).paddingRight) &&
          unit.right < box.right && box.right <= innerWidth &&
          Math.abs(unit.y + unit.height / 2 - box.y - box.height / 2) < 1;
      })));
    }
    assert.ok(await page.isVisible("#space-used"));
    assert.ok(await page.isVisible("#space-used-fill"));
    assert.equal(await page.textContent("#preview"), "6.05 GB free of 50.0 GB");
    assert.ok(await page.isEnabled("#copy"));
    await target("10 GB");
    assert.ok(await page.isHidden("#result-panel"));
    assert.match(await page.textContent("#status"), /available shrink space/);
    assert.ok(await page.isDisabled("#copy"));
    await page.fill("#amount","1e3");
    assert.ok(await page.isDisabled("#copy"));
    // A change of filesystem must not change the prompt for the same missing input.
    const expectPrompt = async message => {
      assert.equal(await page.textContent("#status"), message);
      assert.ok(await page.isHidden("#result-panel"));
      assert.ok(await page.isHidden("#drive-preview"));
      assert.ok(await page.isHidden("#copy"));
      assert.ok(await page.isDisabled("#copy"));
    };
    for (const [mode, choices] of Object.entries({
      create: ["ntfs", "refs", "exfat", "fat32"],
      expand: ["ntfs", "refs", "exfat"],
      shrink: ["ntfs", "exfat"],
    })) {
      await page.selectOption("#mode", mode);
      assert.deepEqual(await page.locator("#filesystem option").evaluateAll(options =>
        options.filter(option => !option.hidden && !option.disabled).map(option => option.value)
      ), choices);
      for (const fs of choices) {
        await page.selectOption("#filesystem", fs);
        await page.fill("#amount", "");
        await expectPrompt("Enter the target volume capacity.");
        if (mode === "create") continue;
        await page.fill(mode === "expand" ? "#capacity-bytes" : "#current", "");
        await target("16 GB");
        if (mode === "expand") {
          await expectPrompt("Enter the current capacity.");
          continue;
        }
        await expectPrompt("Enter the size before shrink in MB.");
        await page.fill("#available", "");
        await page.fill("#current", "20000");
        await expectPrompt("Enter the available shrink space in MB.");
        await page.fill("#available", "0");
        await expectPrompt("No shrink space is available.");
        await page.fill("#available", "4000");
        await result(fs === "ntfs" ? "3,615 MB" : "3,616 MB");
        assert.equal(await page.textContent("#status"), "");
        assert.equal(await page.locator("[aria-invalid]").count(), 0);
      }
    }
    await audit("shrink");
    await page.setViewportSize({width: 320, height: 568});
    await page.evaluate(() => document.documentElement.style.fontSize = "200%");
    for (const mode of ["create", "shrink", "expand"]) {
      await page.selectOption("#mode", mode);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), mode + " text zoom");
    }
    await page.evaluate(() => document.documentElement.style.fontSize = "");
    await page.emulateMedia({forcedColors: "active"});
    if (await page.evaluate(() => matchMedia("(forced-colors: active)").matches)) {
      assert.equal(await page.evaluate(() => getComputedStyle(document.body, "::before").content), "none");
      await page.focus("#amount");
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.id), "unit");
      assert.ok(await page.isVisible("#unit ~ .short-unit"));
    }
    assert.deepEqual(issues, []);
    assert.equal(await page.locator(".ios-wall").count(), 0);
    if (name !== "firefox") await checkWallpaper(browser);
    console.log(name, browser.version(), "passed");
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const name of process.argv.slice(2)) await check(name);
})();
