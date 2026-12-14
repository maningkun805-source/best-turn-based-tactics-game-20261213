// input.js — mouse and keyboard, translated into game intents.
// Canvas pixels are scaled to the 1280x800 view; main.js decides what a
// click or key means. Right-click is the universal "step back".

export function attachInput(canvas, handlers) {
  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  };
  canvas.addEventListener('mousemove', (event) => {
    const p = toView(event);
    handlers.onHover(p.x, p.y);
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toView(event);
    handlers.onClick(p.x, p.y, event.button);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) handlers.onKey(event.key);
  });
}
