const demo = document.querySelector("[data-attack-demo]");
if (demo) {
  addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== demo.contentWindow ||
      event.data?.type !== "mvcl-demo-size") return;
    const height = event.data.height;
    if (Number.isInteger(height) && height >= 220 && height <= 1500) demo.style.height = height + "px";
  });
}
