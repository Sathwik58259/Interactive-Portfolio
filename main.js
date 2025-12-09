// Car roaming inside the world area; when stopped over a topic it pops and scrolls to the section.
// Also handles contact form → opens Gmail compose with prefilled fields.

window.addEventListener("DOMContentLoaded", () => {
  const loadingOverlay = document.getElementById("loading-overlay");
  const world = document.getElementById("world");
  const car = document.getElementById("car");
  const speedEl = document.getElementById("hud-speed");
  const xEl = document.getElementById("hud-x");
  const yEl = document.getElementById("hud-y");
  const topics = Array.from(document.querySelectorAll(".track-topic"));
  const contactForm = document.getElementById("contact-form");

  // fade loader
  if (loadingOverlay) {
    setTimeout(() => {
      loadingOverlay.style.opacity = "0";
      loadingOverlay.style.pointerEvents = "none";
      setTimeout(() => loadingOverlay.remove(), 350);
    }, 800);
  }

  if (!world || !car) return;

  // keyboard state
  const keys = { up: false, down: false, left: false, right: false };
  function handleKey(e, pressed) {
    const code = e.key.toLowerCase();
    if (["arrowup", "w"].includes(code)) keys.up = pressed;
    if (["arrowdown", "s"].includes(code)) keys.down = pressed;
    if (["arrowleft", "a"].includes(code)) keys.left = pressed;
    if (["arrowright", "d"].includes(code)) keys.right = pressed;
  }
  window.addEventListener("keydown", (e) => handleKey(e, true));
  window.addEventListener("keyup", (e) => handleKey(e, false));

  // motion state (pixels)
  const state = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    accel: 0.55,    // acceleration per frame (tuneable)
    maxSpeed: 6.2,  // maximum speed magnitude
    friction: 0.86, // friction multiplier when not accelerating
    cooldown: false // prevents repeated triggers
  };

  function placeCarCenter() {
    state.x = Math.round(world.clientWidth / 2);
    state.y = Math.round(world.clientHeight / 2);
    car.style.left = `${state.x}px`;
    car.style.top = `${state.y}px`;
  }
  placeCarCenter();
  window.addEventListener("resize", placeCarCenter);

  // Helper: clamp car inside inner visible track (leaving some inset)
  function clampPosition() {
    const halfW = car.offsetWidth / 2;
    const halfH = car.offsetHeight / 2;
    const inset = 28;
    const minX = inset + halfW;
    const maxX = world.clientWidth - inset - halfW;
    const minY = inset + halfH;
    const maxY = world.clientHeight - inset - halfH;

    if (state.x < minX) { state.x = minX; state.vx = 0; }
    if (state.x > maxX) { state.x = maxX; state.vx = 0; }
    if (state.y < minY) { state.y = minY; state.vy = 0; }
    if (state.y > maxY) { state.y = maxY; state.vy = 0; }
  }

  // Convert absolute world coords from topic element to world-local center
  function topicCenterInWorld(topic) {
    const rect = topic.getBoundingClientRect();
    const worldRect = world.getBoundingClientRect();
    const tx = rect.left - worldRect.left + rect.width / 2;
    const ty = rect.top - worldRect.top + rect.height / 2;
    return { x: tx, y: ty };
  }

  // Check proximity and if stopped near a topic → pop + scroll
  function checkTopicsAndMaybeTrigger() {
    // current speed magnitude
    const speed = Math.hypot(state.vx, state.vy);
    const isSlow = speed < 0.6; // threshold for "stopped-ish"

    topics.forEach((topic) => {
      const center = topicCenterInWorld(topic);
      const dx = center.x - state.x;
      const dy = center.y - state.y;
      const dist = Math.hypot(dx, dy);

      const isClose = dist < 78; // proximity radius (tuneable)

      if (isClose) {
        topic.classList.add("active");
        // When close and slow and not on cooldown, trigger pop + scroll
        if (isSlow && !topic.dataset.cooldown && !state.cooldown) {
          // visual pop
          topic.classList.add("pop");
          topic.dataset.cooldown = "1";
          state.cooldown = true;

          // scroll after tiny delay so pop animation is visible
          const targetSel = topic.dataset.target;
          setTimeout(() => {
            if (targetSel) {
              const section = document.querySelector(targetSel);
              if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }, 150);

          // clear pop class and cooldown after a bit
          setTimeout(() => {
            topic.classList.remove("pop");
            topic.classList.remove("active");
            delete topic.dataset.cooldown;
            state.cooldown = false;
          }, 1400);
        }
      } else {
        topic.classList.remove("active");
      }
    });
  }

  // clicking topics also scrolls
  topics.forEach((topic) => {
    topic.addEventListener("click", () => {
      const targetSel = topic.dataset.target;
      if (targetSel) {
        const section = document.querySelector(targetSel);
        if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // main update loop
  function update() {
    // acceleration
    if (keys.up) state.vy -= state.accel;
    if (keys.down) state.vy += state.accel;
    if (keys.left) state.vx -= state.accel;
    if (keys.right) state.vx += state.accel;

    // clamp maximum speed
    const speed = Math.hypot(state.vx, state.vy);
    if (speed > state.maxSpeed) {
      const factor = state.maxSpeed / speed;
      state.vx *= factor;
      state.vy *= factor;
    }

    // friction when no keys
    if (!keys.up && !keys.down && !keys.left && !keys.right) {
      state.vx *= state.friction;
      state.vy *= state.friction;
      // tiny snap-to-zero to avoid tiny drift forever
      if (Math.abs(state.vx) < 0.02) state.vx = 0;
      if (Math.abs(state.vy) < 0.02) state.vy = 0;
    }

    // apply velocity to position
    state.x += state.vx;
    state.y += state.vy;

    // clamp inside world
    clampPosition();

    // apply to DOM
    car.style.left = `${state.x}px`;
    car.style.top = `${state.y}px`;

    // small tilt based on vx for feel
    const tilt = state.vx * 1.8;
    car.style.transform = `translate(-50%, -50%) rotate(${tilt}deg)`;

    // HUD updates
    const displaySpeed = Math.round(Math.hypot(state.vx, state.vy) * 18);
    if (speedEl) speedEl.textContent = `${displaySpeed} km/h`;
    if (xEl) xEl.textContent = `${Math.round(state.x)}`;
    if (yEl) yEl.textContent = `${Math.round(state.y)}`;

    // check topics proximity & triggers
    checkTopicsAndMaybeTrigger();

    // loop
    requestAnimationFrame(update);
  }

  requestAnimationFrame(update);

  // Contact form handler (opens Gmail compose with prefilled values)
  if (contactForm) {
    contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = (document.getElementById("name")?.value || "").trim();
      const email = (document.getElementById("email")?.value || "").trim();
      const message = (document.getElementById("message")?.value || "").trim();

      if (!email) {
        alert("Please enter your email so I can reply.");
        return;
      }

      const to = "sathwik45888@gmail.com";
      const subject = encodeURIComponent(`Portfolio contact from ${name || "visitor"}`);
      const bodyLines = [
        `Name: ${name || "Not provided"}`,
        `Email: ${email}`,
        "",
        message || ""
      ];
      const body = encodeURIComponent(bodyLines.join("\n\n"));

      const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`;
      window.open(gmailUrl, "_blank");
    });
  }
});
